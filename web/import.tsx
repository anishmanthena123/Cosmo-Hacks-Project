import { useEffect, useRef, useState } from "react";
import { Upload, Link2, FileVideo } from "lucide-react";
import { useApp, Select, stamp } from "./core";
import { demo, media } from "./demo";
import { identify, retrieve, limit } from "./links";

export function UploadFilm({ select }: { select: (id: string) => void }) {
  const { data, save } = useApp(),
    [side, S] = useState("Opponent"),
    [team, T] = useState(data.profile.opponent),
    [link, L] = useState(false),
    [raw, R] = useState(""),
    [embed, B] = useState(""),
    [message, M] = useState(""),
    [busy, P] = useState(""),
    [file, F] = useState<File>(),
    [src, U] = useState(""),
    [duration, D] = useState(0),
    abort = useRef<AbortController | null>(null),
    video = useRef<HTMLVideoElement>(null);
  let info: ReturnType<typeof identify> | undefined,
    invalid = "";
  try {
    if (raw) info = identify(raw);
  } catch (e) {
    invalid = (e as Error).message;
  }
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    U(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function choose(f?: File) {
    M("");
    B("");
    D(0);
    U("");
    F(undefined);
    if (!f) return;
    if (!f.size || f.size > limit || !/\.(mov|mp4|webm)$/i.test(f.name))
      return M("Choose a nonempty MP4, MOV or WebM up to 1 GB.");
    F(f);
  }
  async function preview() {
    if (!info) return;
    if (info.embed) return B(info.embed);
    if (!info.url) return;
    const controller = new AbortController();
    abort.current = controller;
    P("Connecting…");
    M("");
    const timer = setTimeout(() => controller.abort("timeout"), 120000);
    try {
      choose(
        await retrieve(info.url, controller.signal, (n) =>
          P(n < 0 ? "Reading film…" : "Reading " + n + "%"),
        ),
      );
    } catch (e) {
      M(
        controller.signal.aborted
          ? controller.signal.reason === "timeout"
            ? "Request timed out. Retry or upload a file."
            : "Cancelled"
          : e instanceof TypeError
            ? "This source blocks browser imports or redirects. Upload an authorized file instead."
            : (e as Error).message,
      );
    } finally {
      clearTimeout(timer);
      P("");
    }
  }
  return (
    <form
      className="panel importer"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!file || busy || !duration || !video.current) return;
        const form = new FormData(e.currentTarget),
          own = Number(side === "My team"),
          provider = link ? info?.provider || "Direct" : "File";
        form.set("film", file);
        form.set("own", String(own));
        form.set("provider", provider);
        if (demo) {
          const id = crypto.randomUUID();
          media.set(id, URL.createObjectURL(file));
          if (
            await save("local", {
              id,
              name: file.name,
              team: team || "Practice",
              game: String(form.get("game")),
              own,
              provider,
              uploaded: Date.now(),
              duration,
              width: video.current.videoWidth,
              height: video.current.videoHeight,
              fps: 30,
              status: "Ready",
              progress: 100,
            })
          )
            select(id);
          return;
        }
        const x = new XMLHttpRequest(),
          controller = new AbortController();
        abort.current = controller;
        controller.signal.onabort = () => x.abort();
        x.open("POST", "/api/upload");
        x.setRequestHeader("X-Cosmo", "1");
        P("Uploading…");
        M("");
        x.upload.onload = () => P("Saving film…");
        x.upload.onprogress = (e) =>
          P(
            e.loaded === e.total
              ? "Saving film…"
              : "Uploading " + Math.floor((e.loaded / e.total) * 100) + "%",
          );
        x.onloadend = () => {
          P("");
          if (controller.signal.aborted) return M("Transfer cancelled.");
          if (
            x.status === 200 &&
            x.getResponseHeader("Content-Type")?.includes("application/json")
          )
            select(JSON.parse(x.responseText));
          else
            M(
              x.responseText.slice(0, 160) ||
                "Transfer failed. Retry or choose a smaller clip.",
            );
        };
        x.send(form);
      }}
    >
      <div className="row tabs">
        {["Video file", "Video link"].map((s, i) => (
          <button
            type="button"
            disabled={!!busy}
            key={s}
            aria-pressed={link === !!i}
            onClick={() => {
              if (link !== !!i) {
                L(!!i);
                choose();
              }
            }}
          >
            {i ? <Link2 /> : <FileVideo />}
            {s}
          </button>
        ))}
      </div>
      {link ? (
        <>
          <label>
            Authorized video URL
            <input
              type="url"
              disabled={!!busy}
              value={raw}
              placeholder="https://…"
              onChange={(e) => {
                choose();
                R(e.target.value);
              }}
            />
          </label>
          {invalid && <p role="alert">{invalid}</p>}
          {info && (
            <>
              <h3>{info.provider}</h3>
              {info.url ? (
                <p>
                  Only import footage you have permission to process. The host
                  must allow direct browser access.
                </p>
              ) : (
                <p>
                  Provider playback only. AI analysis needs an authorized video
                  file. Choose Video file to upload your copy.
                </p>
              )}
              {info.external ? (
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={info.external}
                >
                  Open on {info.provider} ↗
                </a>
              ) : (
                <button type="button" disabled={!!busy} onClick={preview}>
                  Preview link
                </button>
              )}
              {embed && (
                <iframe title="Provider preview" src={embed} allowFullScreen />
              )}
            </>
          )}
        </>
      ) : (
        <label
          className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!busy) choose(e.dataTransfer.files[0]);
          }}
        >
          <Upload />
          {file ? "Replace video" : "Drop film here or browse"}
          <small>MP4, MOV or WebM · up to 1 GB</small>
          <input
            type="file"
            aria-label="Local video"
            disabled={!!busy}
            accept=".mp4,.mov,.webm"
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      )}
      {file && src && (
        <>
          <video
            ref={video}
            controls
            playsInline
            src={src}
            onLoadedMetadata={(e) => {
              const t = e.currentTarget.duration;
              if (t > 0 && t <= 7200 && e.currentTarget.videoWidth) {
                D(t);
                e.currentTarget.currentTime = Math.min(0.1, t / 2);
              } else M("Choose a video up to two hours long.");
            }}
            onError={() => {
              D(0);
              M("Browser cannot play this codec. Try H.264 MP4 or WebM.");
            }}
          />
          <strong>{file.name}</strong>
          <small>
            {stamp(duration)} · {(file.size / 1048576).toFixed(2)} MB
          </small>
        </>
      )}
      {(!link || file) && (
        <>
          <div className="row">
            <Select
              title="Side"
              list={["Opponent", "My team"]}
              value={side}
              onChange={(s) => {
                S(s);
                T(s === "Opponent" ? data.profile.opponent : data.profile.team);
              }}
            />
            <input
              required={!demo}
              aria-label="Team"
              name="team"
              maxLength={100}
              placeholder="Team name"
              value={team}
              onChange={(e) => T(e.target.value)}
            />
            <input
              name="game"
              aria-label="Game"
              maxLength={100}
              placeholder="Game / date"
            />
          </div>
          <p>
            {demo
              ? "Film and edits stay in this tab until refresh. No upload or AI analysis."
              : data.ai
                ? "Only submit authorized footage. Sampled frames go to the configured AI provider."
                : "Only submit authorized footage. AI offline · tag plays manually."}
          </p>
          {!busy && (
            <button className="primary" disabled={!duration}>
              {demo ? "Open in Film Room" : "Upload film"}
            </button>
          )}
        </>
      )}
      {busy && (
        <div className="row" role="status">
          {busy}
          {busy !== "Saving film…" && (
            <button type="button" onClick={() => abort.current?.abort()}>
              Cancel
            </button>
          )}
        </div>
      )}
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
