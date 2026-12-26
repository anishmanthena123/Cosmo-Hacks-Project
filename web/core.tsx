import { createContext, useContext, useState, type ReactNode } from "react";
import { Orbit, ArrowRight, ChevronRight, Play, Trash2 } from "lucide-react";
import type { Data, Clip, Profile } from "../shared";
export async function api(path: string, body?: unknown) {
  const form = body instanceof FormData;
  const res = await fetch("/api/" + path, {
    method: body === "delete" ? "DELETE" : body ? "POST" : "GET",
    headers: {
      "X-Cosmo": "1",
      ...(!form ? { "Content-Type": "application/json" } : {}),
    },
    body: form
      ? body
      : body && body !== "delete"
        ? JSON.stringify(body)
        : undefined,
  });
  if (!res.ok) throw Error(await res.text());
  return res.json();
}
export const context = createContext<{
  data: Data;
  clips: Clip[];
  go: (page: string) => void;
  open: (c: Clip) => void;
  save: (path: string, body: unknown) => Promise<boolean>;
  error: (s: string) => void;
}>(null!);
export const useApp = () => useContext(context);
export const stamp = (t: number) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
export function Brand() {
  return (
    <strong className="brand">
      <Orbit /> cosmo<span>IQ</span>
    </strong>
  );
}
export function Field({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <label>
      {title}
      {children}
    </label>
  );
}
export function Select({
  title,
  list,
  value,
  onChange,
}: {
  title: string;
  list: string[];
  value: string;
  onChange: (s: string) => void;
}) {
  return (
    <select
      aria-label={title}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {list.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
}
export function Remove({ id }: { id: string }) {
  const { save } = useApp();
  return (
    <button
      aria-label="Delete"
      onClick={() =>
        confirm("Delete this entry and its study history?") &&
        save("item/" + id, "delete")
      }
    >
      <Trash2 />
    </button>
  );
}
export function Evidence({ list }: { list: Clip[] }) {
  const { open, data } = useApp();
  return (
    <>
      {list.map((c) => (
        <button key={c.id} className="evidence" onClick={() => open(c)}>
          <Play />
          <span>
            {c.type} {c.player && "#" + c.player}
            <small>
              {data.videos.find((v) => v.id === c.video)?.team} ·{" "}
              {stamp(c.start)} – {stamp(c.end)} · {c.source}{" "}
              {Math.round(c.confidence * 100)}%{" "}
              {c.confidence < 0.75 ? "· uncertain" : ""}
            </small>
          </span>
          <ChevronRight />
        </button>
      ))}
    </>
  );
}
export function ProfileFields({
  p,
  set,
}: {
  p: Profile;
  set: (p: Profile) => void;
}) {
  return (
    <div className="grid">
      {Object.entries({
        name: "Full name",
        team: "Your team",
        sport: "Sport",
        position: "Position",
        jersey: "Jersey #",
        opponent: "Next opponent",
        date: "Game date",
      }).map(([k, title]) => {
        const key = k as keyof Profile,
          change = (v: string) => set({ ...p, [key]: v });
        return (
          <Field key={key} title={title}>
            {key === "position" || key === "sport" ? (
              <Select
                title={title}
                value={p[key]}
                list={
                  key === "sport"
                    ? ["Basketball"]
                    : [
                        "Point guard",
                        "Shooting guard",
                        "Small forward",
                        "Power forward",
                        "Center",
                      ]
                }
                onChange={change}
              />
            ) : (
              <input
                required={key !== "date"}
                type={key === "date" ? "date" : "text"}
                pattern={key === "jersey" ? "[0-9]{1,2}" : undefined}
                value={p[key]}
                onChange={(e) => change(e.target.value)}
              />
            )}
          </Field>
        );
      })}
    </div>
  );
}
export function Auth({ reload }: { reload: () => void }) {
  const [mode, M] = useState(0),
    [err, E] = useState(""),
    [p, P] = useState<Profile>({
      name: "",
      team: "",
      jersey: "",
      opponent: "",
      sport: "Basketball",
      position: "Point guard",
      date: "",
      instructions: "",
      assignment: "",
    });
  return (
    <main className="auth">
      <section className="poster">
        <Brand />
        <div className="art" />
        <div className="pitch">
          <b className="eyebrow">BASKETBALL INTELLIGENCE</b>
          <h1>
            Don’t just watch film.
            <br />
            <em>Learn from it.</em>
          </h1>
          <p>
            Turn game footage into scouting reports, interactive quizzes and a
            sharper game plan.
          </p>
        </div>
        <footer>
          01 &nbsp; / &nbsp; FILM ROOM <i /> 02 &nbsp; / &nbsp; STUDY <i /> 03
          &nbsp; / &nbsp; GAME DAY
        </footer>
      </section>
      <section className="entry">
        <Brand />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            E("");
            if (mode === 1) {
              M(2);
              return;
            }
            try {
              await api("auth", {
                ...Object.fromEntries(new FormData(e.currentTarget)),
                setup: mode === 2 ? p : undefined,
              });
              reload();
            } catch (e) {
              E((e as Error).message);
            }
          }}
        >
          <div className="eyebrow">ATHLETE PORTAL</div>
          <h2>{["Welcome back", "Create account", "Athlete profile"][mode]}</h2>
          <p>
            {
              [
                "Sign in to continue your film study.",
                "Set up your personal film room.",
                "Personalize your basketball preparation.",
              ][mode]
            }
          </p>
          <div hidden={mode === 2}>
            <Field title="Email address">
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@team.com"
                required
              />
            </Field>
            <Field title="Password">
              <input
                type="password"
                name="password"
                autoComplete={mode ? "new-password" : "current-password"}
                minLength={8}
                required
                placeholder="At least 8 characters"
              />
            </Field>
          </div>
          {mode === 2 && <ProfileFields p={p} set={P} />}
          {err && <p role="alert">{err}</p>}
          <button className="primary">
            {["Sign in", "Continue", "Enter dashboard"][mode]}
            <ArrowRight />
          </button>
          <center>
            {mode === 2
              ? ""
              : mode
                ? "Already have an account?"
                : "New to Cosmo IQ?"}{" "}
            <button
              type="button"
              className="link"
              onClick={() => {
                M(mode === 2 ? 1 : mode ? 0 : 1);
                E("");
              }}
            >
              {mode === 2 ? "Back" : mode ? "Sign in" : "Create account"}
            </button>
          </center>
        </form>
      </section>
    </main>
  );
}
