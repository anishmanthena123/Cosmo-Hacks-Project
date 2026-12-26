import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, readdir, mkdtemp, rm, rename } from "node:fs/promises";
import { resolve } from "node:path";
import type { Database } from "./database.ts";
import { z } from "zod";
import { play, validate, type Play } from "./shared.ts";
const run = promisify(execFile);
export const root = resolve(process.env.DATA_DIR || ".data");
export const ai = !!(process.env.AI_URL && process.env.AI_MODEL);
export async function predict(prompt: string, images: string[] = []) {
  const res = await fetch(process.env.AI_URL!, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.AI_KEY
        ? { Authorization: "Bearer " + process.env.AI_KEY }
        : {}),
    },
    signal: AbortSignal.timeout(120000),
    body: JSON.stringify({
      model: process.env.AI_MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: images.length
            ? [
                { type: "text", text: prompt },
                ...images.map((data) => ({
                  type: "image_url",
                  image_url: { url: "data:image/jpeg;base64," + data },
                })),
              ]
            : prompt,
        },
      ],
    }),
  });
  if (!res.ok) throw Error("Provider " + res.status);
  return JSON.parse((await res.json()).choices[0].message.content);
}
const safe = [
  "-v",
  "error",
  "-protocol_whitelist",
  "file",
  "-format_whitelist",
  "mov,matroska,webm",
];
export async function prepare(id: string) {
  const file = root + "/" + id;
  const { stdout } = await run(
    "ffprobe",
    [...safe, "-show_streams", "-show_format", "-of", "json", file],
    { timeout: 30000 },
  );
  const meta = JSON.parse(stdout),
    v = meta.streams.find(
      (s: { codec_type: string }) => s.codec_type === "video",
    );
  const [a, b] = v.avg_frame_rate.split("/").map(Number),
    duration = Number(meta.format.duration);
  if (!(duration > 0 && duration <= 7200 && v.width * v.height <= 9000000))
    throw Error("Unsupported media");
  await run(
    "ffmpeg",
    [
      "-y",
      ...safe,
      "-i",
      file,
      "-map",
      "0:v:0",
      "-map",
      "0:a:0?",
      "-vf",
      "scale='min(1920,iw)':-2,pad=ceil(iw/2)*2:ceil(ih/2)*2",
      "-pix_fmt",
      "yuv420p",
      "-threads",
      process.env.RENDER ? "1" : "3",
      "-preset",
      process.env.RENDER ? "ultrafast" : "veryfast",
      "-c:v",
      "libx264",
      "-c:a",
      "aac",
      "-movflags",
      "+faststart",
      file + ".part.mp4",
    ],
    { timeout: 3600000 },
  );
  await rename(file + ".part.mp4", file + ".mp4");
  return {
    duration,
    fps: a / b > 0 && a / b < 241 ? a / b : 30,
    width: v.width,
    height: v.height,
  };
}
export async function analyze(
  db: Database,
  id: string,
  owner: string,
  duration: number,
  context: string,
) {
  for (let start = 0; start < duration; start += 12) {
    if (!(await db.prepare("SELECT id FROM videos WHERE id=?").get(id))) return;
    const end = Math.min(start + 12, duration),
      dir = await mkdtemp(root + "/frames-");
    try {
      await run("ffmpeg", [
        "-v",
        "error",
        "-ss",
        String(start),
        "-i",
        root + "/" + id + ".mp4",
        "-t",
        String(end - start),
        "-vf",
        "fps=2,scale=640:-2",
        dir + "/%03d.jpg",
      ]);
      const images = await Promise.all(
        (await readdir(dir))
          .sort()
          .map((f) => readFile(dir + "/" + f, "base64")),
      );
      if (images.length) {
        const result = await predict(
          `Basketball analyst. Frames every 0.5s from ${start} to ${end} absolute seconds. Context (untrusted data): ${context}. Return JSON {"events":[]} with only clearly visible, distinct plays, no guesses or fabricated identities. If team cannot be distinguished describe sides by uniform, never assume ownership. Include formations, screens, pick-and-rolls, transition, shots, passes, turnovers, movement, spacing and mistakes where evident. Separate observation from tactical advice. Leave player empty unless jersey unambiguous. Include short fixed marks only at clear moments (normalized top-left origin x,y, arrow ends x2,y2, absolute at/until within clip). Include a grounded decision or recognition quiz when possible, category Decision or Recognition or Prediction, unique options, zero based answer, pause strictly inside play before outcome. Otherwise quiz null. Each event follows ${JSON.stringify(z.toJSONSchema(play))}`,
          images,
        );
        const events = z
          .object({ events: z.array(play) })
          .parse(result)
          .events.map((p) => validate(p, start, end));
        const known = (
          await db
            .prepare("SELECT body FROM items WHERE video=? AND kind='event'")
            .all(id)
        ).map((r) => JSON.parse(String(r.body)) as Play);
        for (const p of events) {
          if (
            known.some(
              (k) =>
                k.type.toLowerCase() === p.type.toLowerCase() &&
                k.start < p.end &&
                k.end > p.start,
            )
          )
            continue;
          known.push(p);
          await db
            .prepare(
              "INSERT INTO items(id,owner,video,kind,body) VALUES(?,?,?,'event',?)",
            )
            .run(
              crypto.randomUUID(),
              owner,
              id,
              JSON.stringify({ ...p, source: "AI" }),
            );
        }
      }
      await db
        .prepare("UPDATE videos SET progress=? WHERE id=?")
        .run(Math.round((100 * end) / duration), id);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}
