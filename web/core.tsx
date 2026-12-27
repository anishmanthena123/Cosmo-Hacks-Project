import { Thumb } from "./thumb";
import { createContext, useContext, useState, type ReactNode } from "react";
import {
  Eye,
  EyeOff,
  Orbit,
  ArrowRight,
  ChevronRight,
  Play,
  Trash2,
} from "lucide-react";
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
  if (
    res.status === 404 ||
    (res.ok && !res.headers.get("content-type")?.includes("application/json"))
  )
    throw Error(
      "Account services are offline. Try Demo to explore without signing in.",
    );
  if (res.status === 401 && path === "data") throw Error("Unauthorized");
  if (!res.ok) {
    const msg = await res.text();
    throw Error(
      msg.trimStart().startsWith("<")
        ? "The server could not process your request. Please try again."
        : msg.slice(0, 250) || "Request failed. Please try again.",
    );
  }
  return res.json();
}
export const context = createContext<{
  data: Data;
  clips: Clip[];
  go: (page: string, team?: string) => void;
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
        <option key={x}>{x || "Select…"}</option>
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
          <Thumb id={c.video} at={c.start} />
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
          change = (v: string) =>
            set({
              ...p,
              [key]: v,
              ...(key === "opponent" ? { assignment: "" } : {}),
            });
        return (
          <Field key={key} title={title}>
            {key === "position" ? (
              <Select
                title={title}
                value={p[key]}
                list={[
                  "",
                  "Guard",
                  "Wing",
                  "Point guard",
                  "Shooting guard",
                  "Small forward",
                  "Power forward",
                  "Center",
                ]}
                onChange={change}
              />
            ) : (
              <input
                maxLength={500}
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
type Mode = "login" | "register" | "verify" | "forgot" | "reset";
const headings = {
  login: "Welcome back",
  register: "Create account",
  forgot: "Forgot password?",
  reset: "Reset password",
  verify: "Verify your email",
};
export function Auth({
  reload,
  initialError,
}: {
  reload: () => Promise<void>;
  initialError: string;
}) {
  const [mode, setMode] = useState<Mode>("login"),
    [err, setError] = useState(""),
    [message, notify] = useState(""),
    [busy, setBusy] = useState(false),
    [show, toggle] = useState(false);
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [code, setCode] = useState("");
  function change(next: Mode, info = "") {
    setMode(next);
    setError("");
    notify(info);
    toggle(false);
    setCode("");
    if (next !== "verify") setPassword("");
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || import.meta.env.STATIC_DEMO) return;
    setBusy(true);
    setError("");
    notify("");
    try {
      if (mode === "forgot") {
        await api("forgot", { email });
        change(
          "reset",
          "If an account exists, a code will arrive by email. It expires in 15 minutes.",
        );
      } else if (mode === "reset") {
        await api("reset", { email, password, code });
        change("login", "Password updated. Sign in with your new password.");
      } else {
        const result = await api("auth", {
          action: mode === "login" ? "login" : "register",
          email,
          password,
          code: mode === "verify" ? code : undefined,
        });
        if (result.verify)
          change(
            "verify",
            "Check your inbox for a 16-character code. If you already have an account, sign in.",
          );
        else await reload();
      }
    } catch (e) {
      setError(
        e instanceof TypeError
          ? "Unable to reach the server. Check your connection."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  const needsCode = mode === "verify" || mode === "reset";
  return (
    <main className="auth">
      <section className="poster">
        <Brand />

        <div className="pitch">
          <b className="eyebrow">BASKETBALL INTELLIGENCE</b>
          <h1>
            Don’t just watch film.
            <br />
            <em>Learn from it.</em>
          </h1>
          <p>
            Review tagged plays on your own footage. Follow timestamps from
            scouting reports, then practice the next read with video quizzes.
          </p>
        </div>
        {!import.meta.env.STATIC_DEMO && (
          <button
            className="start"
            onClick={() => {
              change("register");
              document.querySelector(".entry")?.scrollIntoView();
            }}
          >
            Get Started <ArrowRight />
          </button>
        )}
        <div className="product">
          <div className="split">
            <b>Study Center</b>
            <small>Sample flashcard</small>
          </div>
          <article>
            <small>Harbor Hawks · Wing</small>
            <h3>Where does #24 wait when help comes?</h3>
            <details>
              <summary>Reveal answer</summary>In the deep right corner. Close
              out under control and take away the three.
            </details>
          </article>
        </div>
        <footer>
          01 &nbsp; / &nbsp; FILM ROOM <i /> 02 &nbsp; / &nbsp; STUDY <i /> 03
          &nbsp; / &nbsp; GAME DAY
        </footer>
      </section>
      <section className="entry">
        <Brand />
        <form onSubmit={submit} aria-busy={busy}>
          <div className="eyebrow">ATHLETE PORTAL</div>
          <h2>{headings[mode]}</h2>
          {mode === "login" && (
            <>
              <button
                className="primary"
                type="button"
                onClick={() => location.assign("/demo")}
              >
                <Play />
                Try Demo
              </button>
              <small>No account needed · Sample data</small>
            </>
          )}
          {import.meta.env.STATIC_DEMO ? (
            <p role="status">
              This preview is demo only. Sign-in requires a connected account
              service.
            </p>
          ) : (
            <>
              <p role="status">
                {message ||
                  {
                    login: "Sign in to continue your film study.",
                    register: "Start your personal film room.",
                    forgot: "Enter your email to request a reset code.",
                    reset: "Enter your reset code and new password.",
                    verify: "Enter the code from your email.",
                  }[mode]}
              </p>
              <Field title="Email address">
                <input
                  autoComplete="email"
                  type="email"
                  name="email"
                  required
                  maxLength={254}
                  placeholder="you@team.com"
                  readOnly={needsCode}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              {needsCode && (
                <Field title="Email code">
                  <input
                    name="code"
                    required
                    autoComplete="one-time-code"
                    maxLength={16}
                    minLength={16}
                    value={code}
                    onChange={(e) => setCode(e.target.value.trim())}
                  />
                </Field>
              )}
              {mode !== "forgot" && mode !== "verify" && (
                <div className="password">
                  <label htmlFor="password">
                    {mode === "reset" ? "New password" : "Password"}
                  </label>
                  <input
                    id="password"
                    name="password"
                    type={show ? "text" : "password"}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    required
                    minLength={8}
                    maxLength={200}
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={show ? "Hide password" : "Show password"}
                    onClick={() => toggle(!show)}
                  >
                    {show ? <EyeOff /> : <Eye />}
                  </button>
                </div>
              )}
              {mode === "login" && (
                <button
                  type="button"
                  disabled={busy}
                  className="link forgot"
                  onClick={() => change("forgot")}
                >
                  Forgot password?
                </button>
              )}
              {(err || initialError) && (
                <p role="alert">{err || initialError}</p>
              )}
              <button className="primary" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : {
                      login: "Sign in",
                      register: "Create account",
                      verify: "Verify email",
                      forgot: "Send reset code",
                      reset: "Update password",
                    }[mode]}
                <ArrowRight />
              </button>
              <center>
                {mode === "login"
                  ? "New to Cosmo IQ?"
                  : mode === "register"
                    ? "Already have an account?"
                    : ""}{" "}
                <button
                  type="button"
                  disabled={busy}
                  className="link"
                  onClick={() =>
                    change(mode === "login" ? "register" : "login")
                  }
                >
                  {mode === "login" ? "Create account" : "Sign in"}
                </button>
                {needsCode && (
                  <button
                    type="button"
                    className="link"
                    disabled={busy}
                    onClick={() =>
                      change(mode === "verify" ? "register" : "forgot")
                    }
                  >
                    Request another code
                  </button>
                )}
              </center>
            </>
          )}
        </form>
      </section>
    </main>
  );
}
