import { z } from "zod";
import { item, profile, validate, type Data } from "../shared";
import { media } from "./workspace";
import { limit } from "./links";
const key = "cosmo.preferences.v2";
let revision = "",
  db: IDBDatabase;
const files = new Map<string, Blob>();
export async function load() {
  db = await new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open("cosmo-workspace", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("library");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  const saved = await new Promise<
    { data: Data; revision: string; files: Map<string, Blob> } | undefined
  >((resolve, reject) => {
    const read = db
      .transaction("library")
      .objectStore("library")
      .get("current");
    read.onsuccess = () => resolve(read.result);
    read.onerror = () => reject(read.error);
  });
  if (saved) {
    revision = saved.revision;
    for (const [id, file] of saved.files) {
      files.set(id, file);
      media.set(id, URL.createObjectURL(file));
    }
  }
  const data = saved?.data ?? {
    profile: profile.parse({}),
    ai: false,
    items: [],
    attempts: [],
    videos: [],
  };
  try {
    const prefs = JSON.parse(localStorage.getItem(key) || "null");
    if (prefs?.revision === revision)
      data.profile = profile.parse(prefs.profile);
  } catch {
    /* IndexedDB also holds the last committed profile. */
  }
  return data;
}
// IndexedDB stores Blob references without encoding the video bytes as JSON.
export async function commit(data: Data, blobs = new Map(files)) {
  const next = crypto.randomUUID();
  const ids = new Set(data.videos.map((v) => v.id));
  for (const id of blobs.keys()) if (!ids.has(id)) blobs.delete(id);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("library", "readwrite"),
      store = tx.objectStore("library"),
      read = store.get("current");
    read.onsuccess = () => {
      if ((read.result?.revision || "") !== revision) {
        reject(
          Error("Another tab changed your library. Refresh before editing."),
        );
        tx.abort();
        return;
      }
      store.put({ revision: next, data, files: blobs }, "current");
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(
        Error("Could not save. Check browser storage space and permissions."),
      );
  });
  revision = next;
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ revision, profile: data.profile }),
    );
  } catch {
    /* Profile still saved in IndexedDB. */
  }
  for (const [id, blob] of files)
    if (blobs.get(id) !== blob) {
      URL.revokeObjectURL(media.get(id)!);
      media.delete(id);
      files.delete(id);
    }
  for (const [id, blob] of blobs)
    if (!files.has(id)) {
      files.set(id, blob);
      media.set(id, URL.createObjectURL(blob));
    }
}
export function addFilm(data: Data, id: string, file: File) {
  return commit(data, new Map(files).set(id, file));
}
export function download(data: Data) {
  const manifest = new TextEncoder().encode(
    JSON.stringify({
      version: 1,
      data,
      files: Array.from(files, ([id, f]) => ({
        id,
        size: f.size,
        type: f.type,
      })),
    }),
  );
  const header = new DataView(new ArrayBuffer(4));
  header.setUint32(0, manifest.length);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([header, manifest, ...files.values()], {
      type: "application/octet-stream",
    }),
  );
  a.download = "Cosmo-IQ.cosmo";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const id = z.string().min(1).max(100);
const backup = z.object({
  version: z.literal(1),
  data: z.object({
    profile,
    ai: z.boolean(),
    videos: z.array(
      z.object({
        id,
        name: z.string(),
        team: z.string(),
        game: z.string(),
        own: z.number(),
        analyzed: z.array(z.number().nonnegative()).optional(),
        provider: z.string().optional(),
        uploaded: z.number().optional(),
        duration: z.number().positive().max(7200),
        fps: z.number().positive(),
        width: z.number().positive(),
        height: z.number().positive(),
        status: z.string(),
        progress: z.number(),
      }),
    ),
    items: z.array(
      z.intersection(
        z.object({ id, source: z.string(), video: z.string() }),
        z.union([
          item,
          z.object({
            kind: z.literal("chat"),
            question: z.string(),
            text: z.string(),
            refs: z.array(id),
          }),
        ]),
      ),
    ),
    attempts: z.array(
      z.object({
        item: id,
        mode: z.string(),
        correct: z.number(),
        rating: z.string(),
        time: z.number(),
      }),
    ),
  }),
  files: z.array(
    z.object({
      id,
      size: z.number().int().positive().max(limit),
      type: z.string(),
    }),
  ),
});
export async function restore(file: File) {
  const invalid = Error("Invalid or incomplete Cosmo backup.");
  const length = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(
    0,
  );
  if (length > 32 * 1024 * 1024) throw invalid;
  let offset = 4 + length;
  const { data, files: parts } = backup.parse(
    JSON.parse(await file.slice(4, offset).text()),
  );
  const blobs = new Map<string, Blob>();
  for (const part of parts) {
    if (part.id === "drive" || blobs.has(part.id)) throw invalid;
    const type = ["video/mp4", "video/webm", "video/quicktime"].includes(
      part.type,
    )
      ? part.type
      : "application/octet-stream";
    blobs.set(part.id, file.slice(offset, offset + part.size, type));
    offset += part.size;
  }
  const videos = new Map(data.videos.map((v) => [v.id, v]));
  if (
    offset !== file.size ||
    videos.size !== data.videos.length ||
    videos.size !== blobs.size + Number(videos.has("drive")) ||
    [...blobs.keys()].some((k) => !videos.has(k))
  )
    throw invalid;
  if (new Set(data.items.map((i) => i.id)).size !== data.items.length)
    throw invalid;
  for (const i of data.items) {
    const v = videos.get(i.video);
    if ((i.video || i.kind === "event" || i.kind === "note") && !v)
      throw invalid;
    if (i.kind === "event") validate(i, 0, v!.duration);
  }
  await commit(data, blobs);
}
export async function clear() {
  await commit({
    ai: false,
    items: [],
    attempts: [],
    profile: profile.parse({}),
    videos: [],
  });
  localStorage.removeItem(key);
  localStorage.removeItem("cosmo.demo.v1");
}
