import { demo } from "./demo";
import { useRef, useState, useEffect } from "react";
import { useApp, Select, Evidence, Field, Remove, stamp } from "./core";
import type { Clip, Attempt } from "../shared";
import { Player } from "./film";
export function rate(a: Attempt[]) {
  return a.length
    ? Math.round((100 * a.filter((x) => x.correct).length) / a.length) + "%"
    : "—";
}
export function stats(a: Attempt[], id: string, mode: string) {
  const history = a.filter((x) => x.item === id && x.mode === mode),
    last = history.at(-1);
  let streak = 0;
  for (const x of history.reverse()) {
    if (!x.correct) break;
    streak++;
  }
  const due = last
    ? last.time +
      (last.rating === "Again"
        ? 60000
        : last.rating === "Hard"
          ? 86400000
          : 86400000 * Math.min(30, 2 ** streak))
    : 0;
  return { due, mastered: streak >= 2, missed: last?.correct === 0 };
}
export function Study({
  player,
  day = false,
  initialTeam,
  quizzes = false,
}: {
  player?: string;
  day?: boolean;
  initialTeam?: string;
  quizzes?: boolean;
}) {
  const { clips, data, save } = useApp(),
    { profile: p, attempts: a, items, videos } = data;
  const [mode, M] = useState(
      day ? "Game day" : quizzes ? "Video quizzes" : "Flashcards",
    ),
    [team, S] = useState(
      initialTeam || (day || player ? p.opponent : "All teams"),
    ),
    [position, P] = useState("All positions"),
    [current, C] = useState(""),
    [seen, U] = useState<string[]>([]),
    [end, E] = useState(0),
    [now, N] = useState(Date.now());
  const [edit, H] = useState<{
    id?: string;
    question: string;
    answer: string;
    team: string;
    position: string;
    kind: "card";
  }>();
  useEffect(() => {
    if (end) {
      const timer = setInterval(() => N(Date.now()), 1000);
      return () => clearInterval(timer);
    }
  }, [end]);
  const cards = items
    .filter((i) => i.kind === "card")
    .filter(
      (i) =>
        (!player ||
          (demo &&
            items.some(
              (r) =>
                r.kind === "player" &&
                r.team === i.team &&
                r.number === player &&
                r.position === i.position,
            ))) &&
        (team === "All teams" || team === i.team) &&
        (position === "All positions" || i.position === position),
    );
  const pool = clips.filter(
    (c) =>
      (team === "All teams" ||
        team === videos.find((v) => v.id === c.video)?.team) &&
      (!player || player === c.player),
  );
  const tasks = [
    ...pool.flatMap((c) => [
      ...(mode !== "Video quizzes" ? [{ c, quiz: false }] : []),
      ...(c.quiz && (day || mode === "Video quizzes")
        ? [{ c, quiz: true }]
        : []),
    ]),
    ...(day || mode === "Flashcards"
      ? cards.map((c) => ({ c, quiz: false }))
      : []),
  ]
    .map((t) => ({
      ...t,
      key: t.c.id + Number(t.quiz),
      ...stats(a, t.c.id, t.quiz ? "quiz" : "card"),
      match:
        t.c.kind === "event" && t.c.player === p.assignment && !!p.assignment,
    }))
    .sort(
      (a, b) =>
        Number(b.missed) - Number(a.missed) ||
        Number(b.match) - Number(a.match) ||
        a.due - b.due,
    );
  const task =
      tasks.find((t) => t.key === current) ||
      tasks.find((t) => !seen.includes(t.key)),
    c = task?.c;
  function reset() {
    U([]);
    C("");
  }
  if (day && !end)
    return (
      <section className="panel">
        <h3>Choose your warmup</h3>
        <p>
          {tasks.length} exercises available against {p.opponent}. Review
          mistakes and your matchup first.
        </p>
        <div className="row">
          {[3, 5, 10, 15].map((x) => (
            <button
              className="primary"
              key={x}
              onClick={() => {
                N(Date.now());
                E(Date.now() + x * 60000);
              }}
            >
              {x} min
            </button>
          ))}
        </div>
      </section>
    );
  return (
    <section className="panel">
      {day ? (
        <div className="eyebrow">
          {stamp(Math.max(0, (end - now) / 1000))} LEFT ·{" "}
          {p.instructions || "Review the opponent’s reads"}
        </div>
      ) : (
        <div className="row">
          <Select
            title="Study mode"
            list={["Flashcards", "Video cards", "Video quizzes"]}
            value={mode}
            onChange={(s) => {
              M(s);
              reset();
            }}
          />
          <Select
            title="Deck"
            list={[
              ...new Set([
                "All teams",
                ...(p.opponent ? [p.opponent] : []),
                ...videos.map((v) => v.team),
                ...items.flatMap((i) => (i.kind === "card" ? [i.team] : [])),
              ]),
            ]}
            value={team}
            onChange={(s) => {
              S(s);
              reset();
            }}
          />
          <Select
            title="Manual card position"
            list={[
              ...new Set([
                "All positions",
                ...(p.position ? [p.position] : []),
                ...items.flatMap((i) =>
                  i.kind === "card" ? [i.position] : [],
                ),
              ]),
            ]}
            value={position}
            onChange={(s) => {
              P(s);
              reset();
            }}
          />
          <button
            onClick={() =>
              H({
                kind: "card",
                team: p.opponent,
                position: p.position,
                answer: "",
                question: "",
              })
            }
          >
            New card
          </button>
        </div>
      )}
      {edit && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await save("item", edit)) H(undefined);
          }}
        >
          {(["team", "position", "question", "answer"] as const).map((k) => (
            <Field key={k} title={k}>
              <input
                value={edit[k]}
                required
                onChange={(e) => H({ ...edit, [k]: e.target.value })}
              />
            </Field>
          ))}
          <button>Save card</button>
        </form>
      )}
      <progress value={seen.length} max={tasks.length || 1} />
      <p>
        {seen.length} / {tasks.length} reviewed ·{" "}
        {tasks.filter((t) => t.due <= Date.now()).length} due
      </p>
      {!tasks.length ? (
        <p>
          Tag a play in Film Room or choose another deck. Video quizzes require
          a question on the play.
        </p>
      ) : !task || !c || (day && now >= end) ? (
        <>
          <h3>Session complete</h3>
          <p>
            {tasks.filter((t) => seen.includes(t.key) && t.mastered).length}{" "}
            mastered ·{" "}
            {tasks.filter((t) => seen.includes(t.key) && t.missed).length} to
            revisit
          </p>
          <button
            onClick={() => {
              reset();
              E(0);
            }}
          >
            Start again
          </button>
        </>
      ) : (
        <>
          <small>
            {c.kind === "event"
              ? videos.find((v) => v.id === c.video)?.team
              : c.team}{" "}
            ·{" "}
            {task.missed
              ? "Review mistake"
              : task.mastered
                ? "Mastered"
                : task.due > Date.now()
                  ? "Early practice"
                  : "Due now"}
          </small>
          <Exercise
            key={task.key + mode}
            clip={c.kind === "event" ? c : undefined}
            question={
              c.kind === "card"
                ? c.question
                : "Identify the " +
                  c.phase.toLowerCase() +
                  " play at " +
                  stamp(c.start) +
                  (c.player ? " involving #" + c.player : "") +
                  "."
            }
            answer={
              c.kind === "card"
                ? c.answer
                : c.type + " — " + c.observation + " " + c.advice
            }
            videoCard={mode === "Video cards" || day}
            quiz={task.quiz}
            record={async (answer, rating) => {
              C(task.key);
              return save("review", {
                id: c.id,
                mode: task.quiz ? "quiz" : "card",
                answer,
                rating,
              });
            }}
            next={() => {
              U([...seen, task.key]);
              C("");
            }}
          />
          {c.kind === "card" && (
            <div className="row">
              <button onClick={() => H(c)}>Edit</button>
              <Remove id={c.id} />
            </div>
          )}
        </>
      )}
    </section>
  );
}
function Exercise({
  clip,
  quiz,
  question,
  answer,
  videoCard,
  record,
  next,
}: {
  clip?: Clip;
  quiz: boolean;
  question: string;
  answer: string;
  videoCard: boolean;
  record: (a?: number, r?: string) => Promise<boolean>;
  next: () => void;
}) {
  const { data } = useApp(),
    v = data.videos.find((x) => x.id === clip?.video),
    q = quiz ? clip?.quiz : null;
  const video = useRef<HTMLVideoElement>(null),
    [step, S] = useState(0),
    [choice, C] = useState(-1),
    [busy, B] = useState(false);
  function replay() {
    const el = video.current!;
    el.currentTime = clip!.start;
    void el.play().catch(() => {});
  }
  useEffect(() => {
    if (video.current && clip) {
      video.current.currentTime = clip.start;
      if (step === 2 && !q) void video.current.play().catch(() => {});
    }
  }, [clip?.id, step === 2 && !videoCard && !q]);
  // Resume after the updated answer state reaches the player's frame callback.
  useEffect(() => {
    if (step === 2 && quiz) void video.current?.play().catch(() => {});
  }, [step, quiz]);
  function tick(t: number) {
    const el = video.current;
    if (!el || !clip) return;
    if (q && step < 2 && t >= q.pause) {
      el.pause();
      if (Math.abs(t - q.pause) > 0.03) el.currentTime = q.pause;
      if (step === 0) S(1);
    } else if (t >= clip.end && !el.paused) el.pause();
  }
  return (
    <article className="exercise">
      {clip && v && (videoCard || q || step === 2) && (
        <>
          <Player
            v={v}
            video={video}
            tick={tick}
            marks={step === 2 ? clip.marks : []}
          />
          <button
            onClick={() => {
              if (step !== 2) S(0);
              replay();
            }}
          >
            Play clip
          </button>
        </>
      )}
      {q ? (
        <>
          <p>
            {q.category} ·{" "}
            {step === 0 ? "Play until the freeze frame" : "Read the floor"}
          </p>
          {step > 0 && (
            <>
              <h3>{q.question}</h3>
              {q.options.map((o, i) => (
                <button
                  disabled={step === 2 || busy}
                  className={
                    "option " +
                    (step === 2 && i === q.answer
                      ? "right"
                      : choice === i
                        ? "wrong"
                        : "")
                  }
                  key={i}
                  onClick={async () => {
                    B(true);
                    if (await record(i)) {
                      C(i);
                      S(2);
                    }
                    B(false);
                  }}
                >
                  {o}
                </button>
              ))}
            </>
          )}
          {step === 2 && (
            <>
              <h3>{choice === q.answer ? "Correct" : "Review this read"}</h3>
              {q.reason}
              <p>{answer}</p>
              <button className="primary" onClick={next}>
                Next exercise
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <h3>{question}</h3>
          {step !== 2 ? (
            <button
              className="primary"
              onClick={() => {
                S(2);
                if (videoCard && clip) replay();
              }}
            >
              Flip card
            </button>
          ) : (
            <>
              <p>{answer}</p>
              {clip && <Evidence list={[clip]} />}
              <div className="row">
                {["Again", "Hard", "Easy"].map((r) => (
                  <button
                    key={r}
                    disabled={busy}
                    onClick={async () => {
                      B(true);
                      if (await record(undefined, r)) next();
                      B(false);
                    }}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </article>
  );
}
