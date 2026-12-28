export const limit = 1024 ** 3;
export function identify(raw: string) {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw Error("Paste a complete HTTPS video link.");
  }
  const host = url.hostname.replace(/^www\./, "");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !host.includes(".") ||
    /\.(local|internal|localhost|\d+)$/.test(host)
  )
    throw Error("Use a public HTTPS link without credentials or custom ports.");
  if (
    [
      "youtube.com",
      "m.youtube.com",
      "youtu.be",
      "youtube-nocookie.com",
    ].includes(host)
  ) {
    const id =
      host === "youtu.be"
        ? url.pathname.slice(1)
        : url.searchParams.get("v") ||
          url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    if (!id || !/^[-\w]{11}$/.test(id))
      throw Error("Use a YouTube video or Shorts link.");
    return {
      provider: "YouTube",
      embed: "https://www.youtube-nocookie.com/embed/" + id,
    };
  }
  if (host === "drive.google.com") {
    const id =
      url.pathname.match(/^\/file\/d\/([-\w]+)/)?.[1] ||
      url.searchParams.get("id");
    if (!id || !/^[-\w]+$/.test(id))
      throw Error("Use a Google Drive file sharing link.");
    return {
      provider: "Google Drive",
      embed: "https://drive.google.com/file/d/" + id + "/preview",
    };
  }
  if (host === "hudl.com" || host.endsWith(".hudl.com"))
    return { provider: "Hudl", external: url.href };
  if (host === "dropbox.com") {
    if (!/^\/(s\/|scl\/fi\/)/.test(url.pathname))
      throw Error("Choose a Dropbox file, not a folder.");
    url.searchParams.delete("dl");
    url.searchParams.set("raw", "1");
    return { provider: "Dropbox", external: url.href };
  }
  return {
    provider:
      host === "dl.dropboxusercontent.com"
        ? "Dropbox"
        : host === "drive.usercontent.google.com"
          ? "Google Drive"
          : "Direct",
    url: url.href,
  };
}
export async function retrieve(
  url: string,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const response = await fetch(url, {
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal,
  });
  const type = response.headers.get("content-type")?.split(";")[0] || "";
  const size = Number(response.headers.get("content-length"));
  const ext = new Map([
    ["video/mp4", "mp4"],
    ["video/quicktime", "mov"],
    ["video/webm", "webm"],
  ]).get(type);
  if (!response.ok || !response.body || !ext || size > limit) {
    await response.body?.cancel();
    throw Error(
      size > limit
        ? "File exceeds 1 GB."
        : "Expected an accessible MP4, MOV or WebM. Upload an authorized file instead.",
    );
  }
  const reader = response.body.getReader(),
    parts: BlobPart[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      throw Error("File exceeds 1 GB.");
    }
    parts.push(value);
    progress(size ? Math.min(100, Math.round((total / size) * 100)) : -1);
  }
  const name = new URL(url).pathname.split("/").pop() || "Game film";
  return new File(
    parts,
    name.replace(/\.(mov|mp4|webm)$/i, "").slice(0, 140) + "." + ext,
    { type },
  );
}
