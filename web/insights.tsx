import { useState } from "react";
import { useApp, Select, Field, Evidence, Remove } from "./core";
import { Study, stats, rate } from "./study";
import type { Clip } from "../shared";
export function Report({ list }: { list: Clip[] }) {
  const groups = Map.groupBy(list, (c) => c.type.trim().toLowerCase());
  return (
    <section className="panel report">
      <h3>Scouting report · {list.length} plays</h3>
      <p>
        Counts reflect tagged plays only. Verify AI suggestions and team
        attribution against film.
      </p>
      {list.length > 0 && (
        <div className="counts">
          {["Offense", "Defense", "Strength", "Weakness"].map((label) => (
            <div key={label}>
              <small>{label}</small>
              <strong>
                {
                  list.filter(
                    (c) =>
                      c.phase.toLowerCase().includes(label.toLowerCase()) ||
                      c.tag === label,
                  ).length
                }
              </strong>
            </div>
          ))}
        </div>
      )}
      {[...groups.values()]
        .sort((a, b) => b.length - a.length)
        .map((group) => (
          <article key={group[0].id}>
            <h3>
              {group[0].type} · {group.length} / {list.length}
            </h3>
            {group.map((c) => (
              <div key={c.id}>
                <small>
                  {c.phase} · {c.tag}
                </small>
                <p>{c.observation}</p>
                <Evidence list={[c]} />
                <p>
                  <em>Tactical suggestion</em> · {c.advice}
                </p>
              </div>
            ))}
          </article>
        ))}
      {!list.length && (
        <p>Upload and tag game film to see observations here.</p>
      )}
    </section>
  );
}
export function OpponentForm({ onSet }: { onSet?: (name: string) => void }) {
  const { data, save } = useApp();
  return (
    <form
      className="row"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const opponent = String(new FormData(form).get("opponent")).trim();
        if (
          opponent &&
          (await save("profile", { ...data.profile, opponent, assignment: "" }))
        ) {
          onSet?.(opponent);
          form.reset();
        }
      }}
    >
      <input
        required
        name="opponent"
        maxLength={100}
        placeholder="Opponent name"
        aria-label="Opponent name"
      />
      <button>Set upcoming opponent</button>
    </form>
  );
}
export function Scout({
  players = false,
  initial,
}: {
  initial?: string;
  players?: boolean;
}) {
  const { data, clips, save } = useApp(),
    p = data.profile,
    [team, T] = useState(initial || p.opponent),
    [number, N] = useState(p.assignment);
  const roster = data.items
      .filter((i) => i.kind === "player")
      .filter((i) => i.team === team),
    who = roster.find((i) => i.number === number);
  const film = clips.filter((c) =>
      data.videos.some((v) => v.team === team && !v.own && v.id === c.video),
    ),
    list = players ? film.filter((c) => c.player && c.player === number) : film;
  return (
    <>
      <OpponentForm
        onSet={(s) => {
          T(s);
          N("");
        }}
      />
      <div className="row">
        <Select
          title="Opponent"
          list={[
            ...new Set([
              p.opponent,
              ...data.items.flatMap((i) =>
                i.kind === "player" ? [i.team] : [],
              ),
              ...data.videos.filter((v) => !v.own).map((v) => v.team),
            ]),
          ]}
          value={team}
          onChange={(s) => {
            T(s);
            N("");
          }}
        />
        {players && (
          <Select
            title="Player"
            list={[
              "Choose jersey",
              ...new Set([
                ...roster.map((i) => i.number),
                ...film.map((c) => c.player).filter(Boolean),
              ]),
            ]}
            value={number}
            onChange={N}
          />
        )}
      </div>
      {players && team && (
        <form
          className="panel"
          key={team + number}
          onSubmit={async (e) => {
            e.preventDefault();
            const body = Object.fromEntries(new FormData(e.currentTarget));
            if (
              await save("item", { kind: "player", team, ...body, id: who?.id })
            )
              N(String(body.number));
          }}
        >
          <h3>
            {who ? who.name + " · " + who.position : "Confirm a roster entry"}
          </h3>
          <div className="row">
            <input
              required
              name="number"
              placeholder="Jersey"
              pattern="[0-9]{1,2}"
              defaultValue={number === "Choose jersey" ? "" : number}
            />
            <input
              required
              name="name"
              placeholder="Player name"
              defaultValue={who?.name}
            />
            <input
              required
              name="position"
              placeholder="Position"
              defaultValue={who?.position}
            />
            <button>Save player</button>
          </div>
          {players && who && (
            <button
              type="button"
              onClick={() =>
                save("profile", { ...p, opponent: team, assignment: number })
              }
            >
              {p.assignment === number && p.opponent === team
                ? "Assigned matchup"
                : "Set matchup & opponent"}
            </button>
          )}
        </form>
      )}
      {players && who && (
        <article>
          <h3>Matchup focus · {who.position}</h3>
          {/guard/i.test(who.position)
            ? "Study ball screens and passing angles."
            : "Review post position and help rotations."}
        </article>
      )}
      {!players && !!roster.length && (
        <div className="row">
          {roster.map((r) => (
            <span key={r.id}>
              #{r.number} {r.name} · {r.position}
            </span>
          ))}
        </div>
      )}
      {data.items
        .filter((i) => i.kind === "card")
        .filter((i) => i.source === "Sample")
        .filter(
          (i) =>
            i.team === team &&
            (!players || !who || who.position === i.position),
        )
        .map((i) => (
          <article key={i.id}>
            <h3>
              {i.position} · {i.question}
            </h3>
            {i.answer}
          </article>
        ))}
      <Report list={list} />
      {players && number && number !== "Choose jersey" && (
        <Study key={team + number} player={number} initialTeam={team} />
      )}
      {!players && <ReportSelf />}
    </>
  );
}
function ReportSelf() {
  const { data, clips } = useApp();
  return (
    <details>
      <summary>
        Compare my team · check jersey attribution before reviewing
      </summary>
      <Report
        list={clips.filter(
          (c) =>
            data.videos.some((v) => v.id === c.video && v.own) &&
            (!c.player || c.player === data.profile.jersey),
        )}
      />
    </details>
  );
}
export function useProgress() {
  const { data, clips } = useApp(),
    { attempts: a, profile: p, items } = data;
  const deck = items.filter((i) => i.kind === "event" || i.kind === "card"),
    quiz = a.filter((r) => r.mode === "quiz");
  const mastered = deck.filter((i) => stats(a, i.id, "card").mastered),
    seen = clips.filter((c) =>
      a.some((x) => x.item === c.id && x.mode === "film"),
    );
  const opponent = clips.filter(
    (c) => data.videos.find((v) => v.id === c.video)?.team === p.opponent,
  );
  const missed = clips.filter((c) =>
    ["card", "quiz"].some((m) => stats(a, c.id, m).missed),
  );
  const recommended = [...opponent].sort((a, b) => priority(b) - priority(a));
  function priority(c: Clip) {
    return (
      4 * Number(missed.includes(c)) +
      2 * Number(!!p.assignment && c.player === p.assignment) +
      Number(!seen.includes(c))
    );
  }
  const ratio = (n: number, d: number) => (d ? Math.round((100 * n) / d) : 0);
  const score = deck.length
    ? Math.round(
        (ratio(mastered.length, deck.length) +
          ratio(seen.length, clips.length) +
          ratio(quiz.filter((x) => x.correct).length, quiz.length)) /
          3,
      )
    : null;
  return {
    quiz,
    score,
    missed,
    recommended,
    metrics: {
      "Quiz accuracy": rate(quiz),
      "Cards mastered": mastered.length + " / " + deck.length,
      "Film studied": seen.length + " / " + clips.length,
      "Opponent mastery":
        opponent.filter((c) => stats(a, c.id, "card").mastered).length +
        " / " +
        opponent.length,
    },
  };
}
export function Plan() {
  const { data, clips } = useApp(),
    { recommended, missed } = useProgress(),
    p = data.profile;
  const self = clips.filter(
    (c) =>
      !!p.jersey &&
      c.player === p.jersey &&
      data.videos.some((v) => v.id === c.video && v.own),
  );
  return (
    <section className="panel">
      <div className="eyebrow">
        {p.position && p.position + " · "}
        {p.opponent ? "vs " + p.opponent : "Choose your matchup"}{" "}
        {p.assignment && "· Guard #" + p.assignment}
      </div>
      {!p.opponent && <OpponentForm />}
      <h3>Team instructions first</h3>
      <p>{p.instructions || "Add coach instructions in Settings."}</p>
      <h3>Study objective</h3>
      <p>
        {missed.length
          ? "Retry " + missed.length + " missed reads in Training. "
          : ""}
        {!p.position
          ? "Study your assignment and identify the next pass."
          : p.position.toLowerCase().includes("guard")
            ? "Read pressure and identify the outlet."
            : "Check help positioning and rebounding responsibility."}
      </p>
      {!recommended.length && <p>Tag opponent footage to tailor the plan.</p>}
      {["Offense", "Defense"]
        .filter((side) =>
          recommended.some((c) =>
            c.phase
              .toLowerCase()
              .includes(side === "Defense" ? "offense" : "defense"),
          ),
        )
        .map((side) => (
          <div key={side}>
            <h3>On {side.toLowerCase()}</h3>
            {recommended
              .filter((c) =>
                c.phase
                  .toLowerCase()
                  .includes(side === "Defense" ? "offense" : "defense"),
              )
              .slice(0, 3)
              .map((c) => (
                <article key={c.id}>
                  {c.advice}
                  <Evidence list={[c]} />
                </article>
              ))}
          </div>
        ))}
      {!!self.length && (
        <>
          <h3>Review your #{p.jersey} tags</h3>
          <Evidence list={self.slice(-3)} />
        </>
      )}
    </section>
  );
}
export function Analytics() {
  const { metrics, score, quiz, missed } = useProgress(),
    { clips } = useApp();
  const categories = Map.groupBy(
    quiz,
    (a) => clips.find((c) => c.id === a.item)?.quiz?.category || "Archived",
  );
  return (
    <>
      <section className="panel">
        <h3>Study readiness · {score ?? "—"} / 100</h3>
        <p>
          Equal parts quiz accuracy, cards mastered (two consecutive passes),
          and plays marked studied. Missing components count as zero. This
          measures study progress only.
        </p>
        {Object.entries(metrics).map(([k, v]) => (
          <p key={k}>
            {k} · {v}
          </p>
        ))}
        <h3>Quiz categories · weakest first</h3>
        {[...categories]
          .sort((a, b) => parseFloat(rate(a[1])) - parseFloat(rate(b[1])))
          .map(([k, a]) => (
            <div key={k}>
              {k} · {rate(a)}
              <div className="bar">
                <i style={{ width: rate(a) }} />
              </div>
            </div>
          ))}
        <p>
          Previous 10 · {rate(quiz.slice(-20, -10))} &nbsp; Latest 10 ·{" "}
          {rate(quiz.slice(-10))}
        </p>
        <Evidence list={missed} />
      </section>
      <Activity />
      <Evaluation />
    </>
  );
}
function Evaluation() {
  const { data, save } = useApp(),
    evaluations = data.items.filter((i) => i.kind === "evaluation");
  const labels = {
    minutes: "Prep minutes",
    labels: "Ground truth events",
    detections: "AI detections",
    matches: "Matched events",
    reviewed: "Report claims reviewed",
    accurate: "Correct claims",
    before: "Recall before (0–1)",
    after: "Recall after (0–1)",
    satisfaction: "Satisfaction (1–5)",
  };
  return (
    <details>
      <summary>Athlete evaluation</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save("item", {
            kind: "evaluation",
            ...Object.fromEntries(
              [...new FormData(e.currentTarget)].map(([k, v]) => [k, +v]),
            ),
          });
        }}
      >
        <div className="grid">
          {Object.entries(labels).map(([k, l]) => (
            <Field key={k} title={l}>
              <input name={k} required min="0" step="any" type="number" />
            </Field>
          ))}
        </div>
        <button>Save evaluation</button>
      </form>
      <a
        download="evaluation.json"
        href={
          "data:application/json," +
          encodeURIComponent(
            JSON.stringify({
              evaluations: evaluations.map((i) =>
                Object.fromEntries(
                  Object.keys(labels).map((k) => [k, Reflect.get(i, k)]),
                ),
              ),
              quiz: data.attempts
                .filter((a) => a.mode === "quiz")
                .map((a) => a.correct),
            }),
          )
        }
      >
        Export anonymous results ({evaluations.length})
      </a>
    </details>
  );
}
export function Coach() {
  const { data, clips, save } = useApp(),
    [busy, B] = useState(false);
  return (
    <section className="panel">
      <h3>
        {data.ai ? "Ask about your film" : "Search film notes · AI offline"}
      </h3>
      <p>
        {data.ai
          ? "Asking shares your question, coach instructions and relevant play notes with the configured AI provider."
          : "Local search only. Set AI_URL, AI_MODEL and AI_KEY on the server for AI Coach."}
      </p>
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          B(true);
          if (
            await save("coach", {
              question: new FormData(form).get("question"),
            })
          )
            form.reset();
          B(false);
        }}
      >
        <input
          name="question"
          placeholder="Show every pick-and-roll"
          required
        />
        <button disabled={busy} className="primary">
          {busy ? "Reviewing…" : "Ask coach"}
        </button>
      </form>
      {data.items
        .filter((i) => i.kind === "chat")
        .reverse()
        .map((i) => (
          <article key={i.id}>
            <h3>{i.question}</h3>
            <p>{i.text}</p>
            <Evidence list={clips.filter((c) => i.refs.includes(c.id))} />
            <Remove id={i.id} />
          </article>
        ))}
    </section>
  );
}
export function Activity() {
  const { data } = useApp();
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i - 6);
    const count = data.attempts.filter(
      (a) => new Date(a.time).toDateString() === date.toDateString(),
    ).length;
    return {
      label: date.toLocaleDateString("en", { weekday: "short" }),
      count,
    };
  });
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <section className="panel">
      <div className="split">
        <h3>Study activity</h3>
        <small>Reviews · Last 7 days</small>
      </div>
      <div className="activity">
        {days.map((d) => (
          <div key={d.label}>
            <strong>{d.count}</strong>
            <i style={{ height: (70 * d.count) / max + 2 }} />
            <small>{d.label}</small>
          </div>
        ))}
      </div>
    </section>
  );
}
