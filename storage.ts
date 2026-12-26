import { stat } from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { Request, Response as HttpResponse } from "express";
import { z } from "zod";

// Each stored object is small enough for a free Supabase bucket.
// A manifest is written last, so partial transfers never become playable.
const manifest = z.object({
  bytes: z.number().int().positive(),
  size: z
    .number()
    .int()
    .min(1)
    .max(32 * 1024 * 1024),
});
export class PrivateFilms {
  constructor(
    private base: string,
    private key: string,
    private bucket: string,
    private size = 16 * 1024 * 1024,
  ) {}
  private async request(path: string, options: RequestInit = {}) {
    const response = await fetch(this.base + "/storage/v1/" + path, {
      redirect: "error",
      signal: AbortSignal.timeout(120000),
      ...options,
      headers: {
        apikey: this.key,
        Authorization: "Bearer " + this.key,
        ...options.headers,
      },
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error("Storage request failed (" + response.status + ")");
    }
    return response;
  }
  async check() {
    const bucket = await (await this.request("bucket/" + this.bucket)).json();
    if (bucket.public !== false) throw Error("Film bucket must be private");
  }
  private async put(path: string, body: BodyInit) {
    const result = await this.request("object/" + this.bucket + "/" + path, {
      method: "POST",
      body,
      headers: {
        "Content-Type": "application/octet-stream",
        "x-upsert": "true",
        "Cache-Control": "no-store",
      },
      duplex: "half",
    } as RequestInit);
    await result.body?.cancel();
  }
  async save(key: string, file: string) {
    const bytes = (await stat(file)).size;
    for (let offset = 0; offset < bytes; offset += this.size) {
      const part = createReadStream(file, {
        start: offset,
        end: Math.min(bytes, offset + this.size) - 1,
      });
      try {
        await this.put(
          key + "-" + offset,
          Readable.toWeb(part) as ReadableStream,
        );
      } finally {
        part.destroy();
      }
    }
    await this.put(key + "-meta", JSON.stringify({ bytes, size: this.size }));
  }
  private get(path: string, headers: Record<string, string> = {}) {
    return this.request("object/authenticated/" + this.bucket + "/" + path, {
      headers,
    });
  }
  private async info(key: string) {
    return manifest.parse(await (await this.get(key + "-meta")).json());
  }
  private async *read(
    key: string,
    meta: z.infer<typeof manifest>,
    start = 0,
    end = meta.bytes - 1,
  ) {
    const { size, bytes } = meta;
    for (
      let offset = Math.floor(start / size) * size;
      offset <= end;
      offset += size
    ) {
      const lo = Math.max(0, start - offset),
        hi = Math.min(size - 1, end - offset, bytes - offset - 1);
      const part = await this.get(key + "-" + offset, {
        Range: "bytes=" + lo + "-" + hi,
      });
      // Some storage gateways ignore Range. Trim a full response when necessary.
      const chunk = Buffer.from(await part.arrayBuffer());
      const data = part.status === 206 ? chunk : chunk.subarray(lo, hi + 1);
      if (data.length !== hi - lo + 1) throw Error("Incomplete film data");
      yield data;
    }
  }
  async restore(key: string, file: string) {
    const meta = await this.info(key);
    await pipeline(
      this.read(key, meta),
      createWriteStream(file, { mode: 0o600 }),
    );
  }
  async serve(key: string, req: Request, res: HttpResponse) {
    const meta = await this.info(key),
      ranges = req.range(meta.bytes);
    if (typeof ranges === "number" || (ranges && ranges.length !== 1)) {
      res.set("Content-Range", "bytes */" + meta.bytes).sendStatus(416);
      return;
    }
    const { start, end } = ranges?.[0] ?? { start: 0, end: meta.bytes - 1 };
    res.set({
      "Content-Type": "video/mp4",
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    });
    if (ranges)
      res
        .status(206)
        .set("Content-Range", "bytes " + start + "-" + end + "/" + meta.bytes);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    await pipeline(this.read(key, meta, start, end), res);
  }
  async remove(prefix: string) {
    const list = await this.request("object/list/" + this.bucket, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefix: prefix + "/", limit: 1000 }),
    });
    const files = z
      .array(
        z.object({ name: z.string().regex(/^(original|play)-(meta|[0-9]+)$/) }),
      )
      .parse(await list.json());
    if (files.length) {
      const deleted = await this.request("object/" + this.bucket, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prefixes: files.map((f) => prefix + "/" + f.name),
        }),
      });
      await deleted.body?.cancel();
    }
  }
}
export function configuredFilms() {
  const {
    SUPABASE_URL: url,
    SUPABASE_SERVICE_ROLE_KEY: key,
    SUPABASE_BUCKET: bucket = "films",
  } = process.env;
  if (!url && !key && !process.env.RENDER && !process.env.DATABASE_URL) return;
  if (
    !url ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) ||
    !key ||
    !/^[a-z0-9-]+$/.test(bucket)
  )
    throw Error(
      "Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and a valid private bucket",
    );
  return new PrivateFilms(url.replace(/\/$/, ""), key, bucket);
}
