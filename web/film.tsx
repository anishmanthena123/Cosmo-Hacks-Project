import { analyze } from "./analysis";
import { media } from "./workspace";
import { useState, useRef, useEffect, type RefObject } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Maximize } from "lucide-react";
import {
  interpolate,
  shapes,
  search,
  type Video,
  type Clip,
  type Play,
} from "../shared";
import { useApp, Field, Select, stamp, Remove, Evidence } from "./core";
type Mark = Play["marks"][number];
export function Overlay({ marks, time }: { marks: Mark[]; time: number }) {
  return (
    <svg className="overlay" viewBox="0 0 1000 1000" preserveAspectRatio="none">
      <defs>
        <marker
          id="arrow"
          markerWidth="6"
          markerHeight="6"
          refX="5"
          refY="3"
          orient="auto"
        >
          <path d="M0 0L6 3L0 6Z" fill="#56e9ff" />
        </marker>
      </defs>
      {marks
        .filter((m) => time >= m.at && time <= m.until)
        .map((m) => interpolate(m, time))
        .map((m, i) => (
          <g
            key={i}
            transform={"translate(" + m.x * 1000 + " " + m.y * 1000 + ")"}
            stroke={
              ["Defense", "Mistake"].includes(m.shape) ? "#ff7157" : "#56e9ff"
            }
            strokeWidth="5"
          >
            {["Run", "Pass"].includes(m.shape) ? (
              <line
                x2={(m.x2 - m.x) * 1000}
                y2={(m.y2 - m.y) * 1000}
                markerEnd="url(#arrow)"
                strokeDasharray={m.shape === "Pass" ? "14 8" : ""}
              />
            ) : (
              m.shape !== "Text" && (
                <ellipse
                  rx={m.shape === "Space" ? 90 : 40}
                  ry="70"
                  fill="#43caff30"
                />
              )
            )}
            <text
              y="-15"
              fontSize="36"
              fill="white"
              stroke="black"
              paintOrder="stroke"
            >
              {m.label || m.shape}
            </text>
          </g>
        ))}
    </svg>
  );
}
export function Player({
  v,
  marks,
  video,
  tick,
  draw,
}: {
  v: Video;
  marks: Mark[];
  video: RefObject<HTMLVideoElement | null>;
  tick: (t: number) => void;
  draw?: (x: number, y: number) => void;
}) {
  const [time, T] = useState(0),
    handler = useRef(tick);
  handler.current = tick;
  useEffect(() => {
    let frame = 0;
    function loop() {
      const el = video.current;
      if (el) {
        T(el.currentTime);
        handler.current(el.currentTime);
      }
      frame = requestAnimationFrame(loop);
    }
    loop();
    return () => cancelAnimationFrame(frame);
  }, [video]);
  return (
    <div className="screen">
      <div
        className="picture"
        style={{ "--ratio": v.width / v.height } as React.CSSProperties}
      >
        <video
          ref={video}
          playsInline
          controls
          controlsList="nofullscreen"
          preload="metadata"
          src={media.get(v.id)}
        />
        <Overlay marks={marks} time={time} />
        {draw && (
          <div
            className="draw"
            onClick={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              draw(
                (e.clientX - b.left) / b.width,
                (e.clientY - b.top) / b.height,
              );
            }}
          />
        )}
      </div>
      <button
        className="expand"
        aria-label="Full screen"
        onClick={(e) =>
          document.fullscreenElement
            ? document.exitFullscreen()
            : e.currentTarget.parentElement?.requestFullscreen()
        }
      >
        <Maximize />
      </button>
    </div>
  );
}
export function Filters({ list }: { list: Clip[] }) {
  const { data } = useApp(),
    [q, Q] = useState(""),
    [f, F] = useState<Record<string, string>>({}),
    [confidence, C] = useState(0);
  const choices = (c: Clip) => {
    const v = data.videos.find((v) => v.id === c.video)!;
    return {
      Team: v.team,
      Game: v.game,
      Film: v.name,
      Play: c.type,
      Player: c.player,
    };
  };
  return (
    <>
      <input
        placeholder="Find fast breaks, #23, zone defense…"
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
      <div className="row">
        {["Team", "Game", "Film", "Play", "Player"].map((k) => (
          <Select
            title={k}
            key={k}
            value={f[k] || k}
            onChange={(s) => F({ ...f, [k]: s })}
            list={[
              k,
              ...new Set(
                list.map((c) => Reflect.get(choices(c), k)).filter(Boolean),
              ),
            ]}
          />
        ))}
        <label>
          Min confidence {confidence}%
          <input
            type="range"
            value={confidence}
            onChange={(e) => C(+e.target.value)}
          />
        </label>
      </div>
      <Evidence
        list={search(list, q).filter(
          (c) =>
            Object.entries(f).every(
              ([k, v]) => v === k || Reflect.get(choices(c), k) === v,
            ) && c.confidence * 100 >= confidence,
        )}
      />
    </>
  );
}
export function Room({ v, focus }: { v: Video; focus?: Clip }) {
  const { data, clips, save, error } = useApp(),
    video = useRef<HTMLVideoElement>(null),
    [time, T] = useState(0),
    [draft, D] = useState<Play & { id?: string }>(),
    [hidden, H] = useState<string[]>([]),
    [phase, Phase] = useState("All plays"),
    [filter, F] = useState("All"),
    [note, N] = useState(""),
    [drawing, A] = useState(false),
    [shape, S] = useState<Mark["shape"]>("Highlight"),
    [label, L] = useState(""),
    [point, B] = useState<number[]>();
  const stop = useRef<number | undefined>(focus?.end);
  function tick(t: number) {
    T(t);
    if (
      stop.current !== undefined &&
      t >= stop.current &&
      video.current &&
      !video.current.paused
    ) {
      video.current.pause();
      stop.current = undefined;
    }
  }
  const plays = clips
      .filter((c) => c.video === v.id)
      .sort((a, b) => a.start - b.start),
    active = plays.find((c) => time >= c.start && time < c.end);
  function seek(t: number, run = false) {
    stop.current = plays.find((c) => c.start === t)?.end;
    const el = video.current!;
    el.currentTime = t;
    if (run) void el.play();
    else el.pause();
  }
  useEffect(() => {
    if (focus) video.current!.currentTime = focus.start;
  }, [focus]);
  function edit(p?: Clip) {
    video.current!.pause();
    D(
      p || {
        kind: "event",
        start: time,
        end: Math.min(time + 8, v.duration),
        type: "",
        observation: "",
        advice: "",
        player: "",
        confidence: 1,
        phase: "Offense",
        tag: "Neutral",
        marks: [],
        quiz: null,
      },
    );
    F("All");
    A(false);
    B(undefined);
  }
  return (
    <section className="studio">
      <div className="deck">
        <h3>
          {v.name} · {stamp(time)}
        </h3>
        <p>
          {v.width} × {v.height} · {v.fps.toFixed(1)} fps · {stamp(v.duration)}{" "}
          · {v.status} {v.status === "Analyzing" && v.progress + "%"}
        </p>
        <Analysis v={v} player={video} />
        <Player
          video={video}
          v={v}
          tick={tick}
          marks={(draft?.marks || plays.flatMap((p) => p.marks)).filter(
            (m) =>
              !hidden.includes(m.shape) &&
              (filter === "All" || filter === m.shape),
          )}
          draw={
            drawing && draft
              ? (x, y) => {
                  if (time < draft.start || time > draft.end)
                    return error("Seek within this clip first.");
                  if (
                    ["Moving highlight", "Run", "Pass"].includes(shape) &&
                    !point
                  ) {
                    B([x, y]);
                    return;
                  }
                  D({
                    ...draft,
                    marks: [
                      ...draft.marks,
                      {
                        shape,
                        label,
                        x: point?.[0] ?? x,
                        y: point?.[1] ?? y,
                        x2: x,
                        y2: y,
                        at: time,
                        until: Math.min(time + 1.5, draft.end),
                      },
                    ],
                  });
                  B(undefined);
                  A(false);
                }
              : undefined
          }
        />
        <input
          aria-label="Playhead"
          type="range"
          min={0}
          max={v.duration}
          step={0.01}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
        />
        <div className="track">
          {plays.map((p) => (
            <button
              key={p.id}
              title={p.type}
              style={{
                left: (p.start / v.duration) * 100 + "%",
                background:
                  p.phase.includes("Defense") || p.phase.includes("defense")
                    ? "#fc8560"
                    : "#478fff",
              }}
              onClick={() => seek(p.start)}
            />
          ))}
        </div>
        <div className="row">
          <button
            onClick={() =>
              seek(plays.filter((p) => p.start < time - 0.1).at(-1)?.start || 0)
            }
          >
            <ChevronLeft />
            Previous
          </button>
          {[-1, 1].map((i) => (
            <button key={i} onClick={() => seek(time + i / v.fps)}>
              {i > 0 ? "+" : ""}
              {i} frame
            </button>
          ))}
          <button
            onClick={() =>
              seek(plays.find((p) => p.start > time + 0.1)?.start ?? v.duration)
            }
          >
            Next
            <ChevronRight />
          </button>
          <select
            aria-label="Playback speed"
            defaultValue="1"
            onChange={(e) => (video.current!.playbackRate = +e.target.value)}
          >
            {[0.25, 0.5, 0.75, 1, 1.5, 2].map((x) => (
              <option value={x} key={x}>
                {x}×
              </option>
            ))}
          </select>
          <Select
            title="Overlays"
            value={filter}
            list={["All", "Off", ...shapes]}
            onChange={F}
          />
          <button className="primary" onClick={() => edit()}>
            Tag play
          </button>
        </div>
        <details>
          <summary>Annotation layers</summary>
          <div className="row">
            {shapes.map((shape) => (
              <label key={shape}>
                <input
                  type="checkbox"
                  checked={!hidden.includes(shape)}
                  onChange={() =>
                    H(
                      hidden.includes(shape)
                        ? hidden.filter((s) => s !== shape)
                        : [...hidden, shape],
                    )
                  }
                />
                {shape}
              </label>
            ))}
          </div>
        </details>
      </div>
      <div className="rail">
        <h3>Play breakdown</h3>
        <Select
          title="Filter events"
          list={["All plays", ...new Set(plays.map((p) => p.phase))]}
          value={phase}
          onChange={Phase}
        />
        {plays
          .filter((c) => phase === "All plays" || c.phase === phase)
          .map((c) => (
            <button
              className={active === c ? "selected cue" : "cue"}
              key={c.id}
              onClick={() => seek(c.start)}
            >
              {stamp(c.start)} · {c.type}
            </button>
          ))}
        {!plays.length && <p>Tag a play to add an observation or a quiz.</p>}
        {active && !draft && (
          <article>
            <h3>
              {active.type} · {active.source}
            </h3>
            {active.observation}
            <p>Coach cue · {active.advice}</p>
            <div className="row">
              <button onClick={() => seek(active.start, true)}>Replay</button>
              <button onClick={() => edit(active)}>Edit & annotate</button>
              <button
                onClick={() => save("review", { id: active.id, mode: "film" })}
              >
                {data.attempts.some(
                  (a) => a.mode === "film" && a.item === active.id,
                )
                  ? "Studied ✓"
                  : "Mark studied"}
              </button>
              <button
                onClick={() =>
                  save("item", {
                    kind: "note",
                    video: v.id,
                    start: active.start,
                    text: "Saved clip · " + active.type,
                  })
                }
              >
                Save clip
              </button>
              <Remove id={active.id} />
            </div>
          </article>
        )}
      </div>
      {draft && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await save("item", { ...draft, video: v.id })) {
              D(undefined);
              seek(draft.start);
            }
          }}
        >
          <div className="row">
            {(["start", "end", "confidence"] as const).map((k) => (
              <Field key={k} title={k}>
                <input
                  type="number"
                  required
                  min="0"
                  max={k === "confidence" ? 1 : v.duration}
                  step="any"
                  value={draft[k]}
                  onChange={(e) => D({ ...draft, [k]: +e.target.value })}
                />
              </Field>
            ))}
          </div>
          <div className="grid">
            {(["type", "observation", "advice", "player"] as const).map((k) => (
              <Field
                key={k}
                title={k === "player" ? "Confirmed jersey (optional)" : k}
              >
                <input
                  required={k !== "player"}
                  value={draft[k]}
                  onChange={(e) => D({ ...draft, [k]: e.target.value })}
                />
              </Field>
            ))}
            <Select
              title="Phase"
              list={[
                "Offense",
                "Defense",
                "Transition offense",
                "Transition defense",
              ]}
              value={draft.phase}
              onChange={(s) => D({ ...draft, phase: s as Play["phase"] })}
            />
            <Select
              title="Assessment"
              list={["Neutral", "Strength", "Weakness"]}
              value={draft.tag}
              onChange={(s) => D({ ...draft, tag: s as Play["tag"] })}
            />
          </div>
          <div className="row">
            <Select
              title="Shape"
              list={[...shapes]}
              value={shape}
              onChange={(s) => {
                S(s as Mark["shape"]);
                B(undefined);
              }}
            />
            <input
              value={label}
              onChange={(e) => L(e.target.value)}
              placeholder="Overlay label"
            />
            <button
              type="button"
              onClick={() => {
                A(!drawing);
                B(undefined);
              }}
            >
              {drawing
                ? point
                  ? "Click end on film"
                  : "Click on film"
                : "Draw at current frame"}
            </button>
          </div>
          {draft.marks.map((m, i) => (
            <div className="row" key={i}>
              {m.shape} {stamp(m.at)}
              <input
                aria-label="Annotation text"
                value={m.label}
                onChange={(e) =>
                  D({
                    ...draft,
                    marks: draft.marks.map((a, j) =>
                      i === j ? { ...a, label: e.target.value } : a,
                    ),
                  })
                }
              />
              <Field title="Until (sec)">
                <input
                  type="number"
                  step="any"
                  value={m.until}
                  onChange={(e) =>
                    D({
                      ...draft,
                      marks: draft.marks.map((a, j) =>
                        i === j ? { ...a, until: +e.target.value } : a,
                      ),
                    })
                  }
                />
              </Field>
              <button
                type="button"
                onClick={() =>
                  D({ ...draft, marks: draft.marks.filter((a) => a !== m) })
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              D({
                ...draft,
                quiz: draft.quiz
                  ? null
                  : {
                      category: "Decision",
                      pause: (draft.start + draft.end) / 2,
                      question: "",
                      options: ["", ""],
                      answer: 0,
                      reason: "",
                    },
              })
            }
          >
            {draft.quiz ? "Remove quiz" : "Add video quiz"}
          </button>
          {draft.quiz && (
            <QuizEditor
              q={draft.quiz}
              change={(quiz) => D({ ...draft, quiz })}
            />
          )}
          <div className="row">
            <button className="primary">Save play</button>
            <button type="button" onClick={() => D(undefined)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="notes">
        <div className="row">
          <input
            placeholder="Personal note"
            value={note}
            onChange={(e) => N(e.target.value)}
          />
          <button
            onClick={() => {
              save("item", {
                video: v.id,
                kind: "note",
                start: time,
                text: note || "Bookmark",
              });
              N("");
            }}
          >
            <Bookmark /> Bookmark
          </button>
        </div>
        {data.items.map(
          (n) =>
            n.kind === "note" &&
            n.video === v.id && (
              <div className="row" key={n.id}>
                <button onClick={() => seek(n.start)}>
                  {stamp(n.start)} · {n.text}
                </button>
                <Remove id={n.id} />
              </div>
            ),
        )}
      </div>
    </section>
  );
}
function QuizEditor({
  q,
  change,
}: {
  q: NonNullable<Play["quiz"]>;
  change: (q: NonNullable<Play["quiz"]>) => void;
}) {
  return (
    <article>
      <Select
        title="Category"
        value={q.category}
        list={[
          "Decision",
          "Recognition",
          "Prediction",
          "Formation",
          "Open teammate",
          "Defensive mistake",
          "Tendency",
          "Scoring opportunity",
        ]}
        onChange={(category) => change({ ...q, category })}
      />
      <Field title="Pause at (seconds)">
        <input
          type="number"
          step="any"
          value={q.pause}
          onChange={(e) => change({ ...q, pause: +e.target.value })}
        />
      </Field>
      {(["question", "reason"] as const).map((k) => (
        <Field title={k} key={k}>
          <input
            required
            value={q[k]}
            onChange={(e) => change({ ...q, [k]: e.target.value })}
          />
        </Field>
      ))}
      {q.options.map((o, i) => (
        <Field key={i} title={"Option " + (i + 1)}>
          <input
            required
            value={o}
            onChange={(e) =>
              change({
                ...q,
                options: q.options.map((a, j) =>
                  i === j ? e.target.value : a,
                ),
              })
            }
          />
        </Field>
      ))}
      <Field title="Correct option">
        <Select
          title="Correct option"
          value={String(q.answer + 1)}
          list={q.options.map((_, i) => String(i + 1))}
          onChange={(s) => change({ ...q, answer: +s - 1 })}
        />
      </Field>
    </article>
  );
}

function Analysis({
  v,
  player,
}: {
  v: Video;
  player: RefObject<HTMLVideoElement | null>;
}) {
  const { data, save, error } = useApp(),
    [busy, B] = useState(false),
    [message, M] = useState(""),
    job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  if (v.id === "drive")
    return <small>Animated example · Sample observations and quiz</small>;
  if (!data.ai)
    return (
      <small>
        AI offline · Tag plays manually or configure AI_URL, AI_MODEL and AI_KEY
        on the server.
      </small>
    );
  async function run(whole: boolean) {
    const el = player.current!;
    const starts = whole
      ? Array.from(
          { length: Math.ceil(v.duration / 12) },
          (_, n) => n * 12,
        ).filter((n) => !v.analyzed?.includes(n))
      : [Math.floor(el.currentTime * 2) / 2];
    if (!starts.length) {
      M("All windows analyzed. Select a specific play to retry.");
      return;
    }
    if (
      whole &&
      !confirm(
        "Send sampled frames from this film to the configured AI provider in " +
          starts.length +
          " requests? Provider usage may incur charges.",
      )
    )
      return;
    el.pause();
    const controller = new AbortController();
    job.current = controller;
    B(true);
    let count = 0;
    try {
      for (const [index, start] of starts.entries()) {
        controller.signal.throwIfAborted();
        M(
          "Analyzing " +
            stamp(start) +
            " · " +
            (index + 1) +
            " of " +
            starts.length,
        );
        const events = await analyze(
          v,
          media.get(v.id)!,
          start,
          controller.signal,
        );
        controller.signal.throwIfAborted();
        if (!(await save("analysis", { events, video: v.id, start })))
          throw Error(
            "Could not save analysis. Check available storage and refresh.",
          );
        count += events.length;
      }
      M(
        count
          ? "Analysis saved in this browser."
          : "No plays detected in this selection.",
      );
    } catch (e) {
      M(
        controller.signal.aborted
          ? "Stopped. Completed selections are saved."
          : "",
      );
      if (!controller.signal.aborted) error((e as Error).message);
    } finally {
      B(false);
    }
  }
  return (
    <div className="row">
      <button disabled={busy} onClick={() => run(false)}>
        Analyze next 12 seconds
      </button>
      <button disabled={busy} onClick={() => run(true)}>
        Analyze full film
      </button>
      {busy && <button onClick={() => job.current?.abort()}>Cancel</button>}
      <small role="status">
        {message ||
          "Analysis sends up to 24 frames per 12 seconds to the configured provider."}
      </small>
    </div>
  );
}
