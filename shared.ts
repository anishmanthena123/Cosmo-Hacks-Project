import { z } from "zod";
const str = z.string().trim().min(1).max(500),
  unit = z.number().min(0).max(1),
  time = z.number().nonnegative();
const optionalText = z.string().trim().max(500).default("");
export const profile = z.object({
  name: optionalText,
  team: optionalText,
  position: optionalText,
  opponent: optionalText,
  jersey: z
    .string()
    .regex(/^\d{0,2}$/, "Use one or two digits.")
    .default(""),
  sport: optionalText,
  date: z.union([z.literal(""), z.iso.date()]).default(""),
  assignment: z.string().default(""),
  instructions: z.string().max(2000).default(""),
});
export const shapes = [
  "Highlight",
  "Moving highlight",
  "Run",
  "Pass",
  "Defense",
  "Space",
  "Screen",
  "Chance",
  "Mistake",
  "Text",
] as const;
const mark = z.object({
  shape: z.enum(shapes),
  x: unit,
  y: unit,
  x2: unit,
  y2: unit,
  label: z.string().max(60),
  at: time,
  until: time,
});
export const play = z.object({
  kind: z.literal("event"),
  start: time,
  end: time,
  type: str,
  observation: str,
  advice: str,
  player: z.string().regex(/^\d{0,2}$/),
  confidence: unit,
  phase: z.enum([
    "Offense",
    "Defense",
    "Transition offense",
    "Transition defense",
  ]),
  tag: z.enum(["Strength", "Weakness", "Neutral"]),
  marks: z.array(mark).max(30),
  quiz: z
    .object({
      pause: time,
      category: str,
      question: str,
      options: z.array(str).min(2).max(5),
      answer: z.number().int().nonnegative(),
      reason: str,
    })
    .nullable(),
});
export const item = z.discriminatedUnion("kind", [
  play,
  z.object({ kind: z.literal("note"), start: time, text: str }),
  z.object({
    kind: z.literal("player"),
    team: str,
    number: z.string().regex(/^\d{1,2}$/),
    name: str,
    position: str,
  }),
  z.object({
    kind: z.literal("card"),
    team: str,
    position: str,
    question: str,
    answer: str,
  }),
  z.object({
    kind: z.literal("evaluation"),
    minutes: time,
    labels: time.int(),
    matches: time.int(),
    detections: time.int(),
    accurate: time.int(),
    reviewed: time.int(),
    before: unit,
    after: unit,
    satisfaction: z.number().int().min(1).max(5),
  }),
]);
export type Profile = z.infer<typeof profile>;
export type Play = z.infer<typeof play>;
export type Clip = Play & { id: string; video: string; source: string };
export type Video = {
  analyzed?: number[];
  provider?: string;
  uploaded?: number | string;
  id: string;
  name: string;
  team: string;
  game: string;
  own: number;
  status: string;
  progress: number;
  duration: number;
  fps: number;
  width: number;
  height: number;
};
export type Attempt = {
  item: string;
  mode: string;
  correct: number;
  time: number;
  rating: string;
};
export type Data = {
  profile: Profile;
  videos: Video[];
  ai: boolean;
  attempts: Attempt[];
  items: ((
    | z.infer<typeof item>
    | { kind: "chat"; question: string; text: string; refs: string[] }
  ) & { id: string; video: string; source: string })[];
};
export function validate(p: Play, lo: number, hi: number) {
  const q = p.quiz;
  if (
    p.start < lo ||
    p.end > hi ||
    p.end <= p.start ||
    p.marks.some((m) => m.at < p.start || m.until > p.end || m.until < m.at) ||
    (q &&
      (q.pause <= p.start ||
        q.pause >= p.end ||
        q.answer >= q.options.length ||
        new Set(q.options.map((o) => o.toLowerCase())).size !==
          q.options.length))
  )
    throw Error("Invalid clip, overlay or quiz");
  return p;
}
export function search(clips: Clip[], query: string) {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/pick[ -](and[ -]|&[ -]?)?roll|pnr/g, "ballscreen")
      .replace(/fast breaks?/g, "transition")
      .replace(/breakdowns?/g, "mistake")
      .replace(/\b(\w{4,})s\b/g, "$1");
  const number = query.match(/(?:#|number\s*|\b)(\d{1,2})\b/i)?.[1];
  const words =
    normalize(query)
      .match(/[a-z]+/g)
      ?.filter(
        (w) =>
          w.length > 2 &&
          !"show every the all their them find play clip team involving example number where what should how can for possession this against from"
            .split(" ")
            .includes(w),
      ) || [];
  return clips
    .filter((c) => !number || c.player === number)
    .map((c) => {
      const s = normalize(
        [c.type, c.phase, c.tag, c.observation, c.advice].join(" "),
      );
      return { c, n: words.filter((w) => s.includes(w)).length };
    })
    .filter((r) => !words.length || r.n)
    .sort((a, b) => b.n - a.n)
    .map((r) => r.c);
}

export function interpolate(m: Play["marks"][number], time: number) {
  if (m.shape !== "Moving highlight" || m.until === m.at) return m;
  const f = Math.max(0, Math.min(1, (time - m.at) / (m.until - m.at)));
  return { ...m, x: m.x + (m.x2 - m.x) * f, y: m.y + (m.y2 - m.y) * f };
}
