import { type Video, type Play } from "../shared";
export async function ask(body: unknown, signal?: AbortSignal) {
  const result = await fetch("/api/ai", {
    method: "POST",
    credentials: "omit",
    headers: { "Content-Type": "application/json", "X-Cosmo": "1" },
    body: JSON.stringify(body),
    signal,
  });
  const json = await result.json().catch(() => null);
  if (!result.ok || !json)
    throw Error(json?.error || "Unable to analyze this selection.");
  return json;
}
// Read decoded frames without interrupting playback or transmitting the video file.
export async function analyze(
  v: Video,
  src: string,
  start: number,
  signal: AbortSignal,
): Promise<Play[]> {
  const el = document.createElement("video"),
    canvas = document.createElement("canvas");
  const scale = Math.min(1, 640 / Math.max(v.width, v.height));
  canvas.width = Math.max(1, Math.round(v.width * scale));
  canvas.height = Math.max(1, Math.round(v.height * scale));
  const ctx = canvas.getContext("2d")!;
  const end = Math.min(v.duration, start + 12);
  if (start >= end) throw Error("Seek to the beginning of a play.");
  const frames: string[] = [];
  const wait = (event: string) =>
    new Promise<void>((resolve, reject) => {
      const done = () => {
        clearTimeout(timer);
        el.removeEventListener(event, ok);
        el.removeEventListener("error", fail);
        signal.removeEventListener("abort", fail);
      };
      const ok = () => {
          done();
          resolve();
        },
        fail = () => {
          done();
          reject(Error("Frame capture stopped."));
        };
      const timer = setTimeout(fail, 12000);
      el.addEventListener(event, ok);
      el.addEventListener("error", fail);
      signal.addEventListener("abort", fail, { once: true });
    });
  try {
    signal.throwIfAborted();
    el.muted = true;
    el.preload = "auto";
    el.src = src;
    await wait("loadeddata");
    for (let n = 0; n < Math.ceil((end - start) * 2); n++) {
      signal.throwIfAborted();
      const time = start + n * 0.5;
      if (time !== el.currentTime) {
        el.currentTime = time;
        await wait("seeked");
      }
      ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL("image/jpeg", 0.68));
    }
    return (await ask({ task: "film", frames, start, end }, signal)).events;
  } finally {
    el.removeAttribute("src");
    el.load();
  }
}
