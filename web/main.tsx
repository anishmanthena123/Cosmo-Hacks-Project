import {
  demo,
  portable,
  loadDemo,
  persistDemo,
  updateDemo,
  storageKey,
  media,
} from "./demo";
import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Clapperboard,
  ClipboardList,
  Users,
  Layers,
  Orbit,
  Map,
  Timer,
  ChartColumn,
  Settings,
  Menu,
  ArrowUpRight,
  LogOut,
  Trash2,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import type { Data, Clip } from "../shared";
import {
  Auth,
  api,
  context,
  Brand,
  Evidence,
  ProfileFields,
  useApp,
  stamp,
} from "./core";
import { Room, UploadFilm, Filters } from "./film";
import { Analytics, Coach, Plan, Scout, useProgress } from "./insights";
import { Study } from "./study";
const pages = [
  "Dashboard",
  "Film Room",
  "Scouting Reports",
  "Player Profiles",
  "Study Center",
  "AI Coach",
  "Game Plans",
  "Game Day Mode",
  "Performance Analytics",
  "Profile Settings",
];
const icons = [
  LayoutDashboard,
  Clapperboard,
  ClipboardList,
  Users,
  Layers,
  Orbit,
  Map,
  Timer,
  ChartColumn,
  Settings,
];
function App() {
  const [data, D] = useState<Data | null | undefined>(() =>
      demo ? loadDemo() : undefined,
    ),
    [page, G] = useState(location.pathname === "/settings" ? 9 : 0),
    [menu, M] = useState(false),
    [err, E] = useState(""),
    [film, V] = useState(""),
    [focus, F] = useState<Clip>(),
    [version, K] = useState(0);
  const seq = useRef(0);
  async function reload() {
    if (demo) return;
    if (import.meta.env.STATIC_DEMO) {
      D(null);
      return;
    }
    const n = ++seq.current;
    try {
      const d = await api("data");
      if (n === seq.current) {
        D(d);
        E("");
        if (location.pathname === "/")
          history.replaceState(null, "", "/dashboard");
      }
    } catch (e) {
      if (n === seq.current) {
        E((e as Error).message === "Unauthorized" ? "" : (e as Error).message);
        history.replaceState(null, "", "/");
        G(0);
        M(false);
        V("");
        F(undefined);
        D(null);
      }
    }
  }
  useEffect(() => {
    reload();
  }, []);
  useEffect(() => {
    if (
      data?.videos.some((v) =>
        ["Analyzing", "Queued", "Converting"].includes(v.status),
      )
    ) {
      const t = setTimeout(reload, 1800);
      return () => clearTimeout(t);
    }
  }, [data]);
  if (data === undefined) return <center>Loading your film library…</center>;
  if (!data)
    return (
      <Auth
        initialError={err}
        reload={async () => {
          G(0);
          await reload();
          if (location.pathname === "/")
            throw Error("Session unavailable. Allow cookies and try again.");
        }}
      />
    );
  function go(s: string) {
    G(pages.indexOf(s));
    if (!demo)
      history.replaceState(
        null,
        "",
        s === "Profile Settings" ? "/settings" : "/dashboard",
      );
    M(false);
    window.scrollTo(0, 0);
  }
  function select(id: string, c?: Clip) {
    V(id);
    F(c);
    K((v) => v + 1);
    go("Film Room");
  }
  async function save(path: string, body: unknown) {
    try {
      if (demo && data) {
        const next = updateDemo(data, path, body);
        D(next);
        try {
          persistDemo(next);
          E("");
        } catch {
          E("Storage unavailable. Changes will last only until refresh.");
        }
        return true;
      }
      await api(path, body);
      await reload();
      return true;
    } catch (e) {
      E((e as Error).message);
      return false;
    }
  }
  const clips = data.items.filter((i) => i.kind === "event"),
    v = data.videos.find((x) => x.id === film),
    p = data.profile;
  return (
    <context.Provider
      value={{
        data,
        clips,
        save,
        go,
        open: (c) => select(c.video, c),
        error: E,
      }}
    >
      <aside className={menu ? "shown" : ""}>
        <Brand />
        <small>WORKSPACE</small>
        {pages.map((s, i) => {
          const Icon = icons[i];
          return (
            <button
              className={page === i ? "selected" : ""}
              key={s}
              onClick={() => go(s)}
            >
              <Icon />
              {s}
            </button>
          );
        })}
        <button
          className="logout"
          onClick={() => {
            if (demo) {
              if (!portable) location.assign("/");
              else if (confirm("Reset all demo progress?")) {
                localStorage.removeItem(storageKey);
                location.reload();
              }
              return;
            }
            G(0);
            save("logout", {});
          }}
        >
          <LogOut />
          {demo ? (portable ? "Reset demo" : "Exit demo") : "Sign out"}
        </button>
      </aside>
      <main className="work">
        <header>
          <button aria-label="Navigation" onClick={() => M(!menu)}>
            <Menu />
          </button>
          <span>Basketball &nbsp; / &nbsp; {pages[page]}</span>
          <button onClick={() => go("Profile Settings")}>
            <b>{p.name[0] || "C"}</b>
            {p.name || "My profile"}
            {p.jersey && " · #" + p.jersey}
          </button>
        </header>
        {err && (
          <button role="alert" onClick={() => E("")}>
            {err} ×
          </button>
        )}
        <div className="content">
          {demo && (
            <div className="row">
              <b className="eyebrow">
                Demo · Sample AI analysis & fictional data
              </b>
              <small>Local progress · This browser only</small>
              <button
                onClick={() => {
                  if (confirm("Reset all demo progress?")) {
                    localStorage.removeItem(storageKey);
                    location.reload();
                  }
                }}
              >
                Reset demo
              </button>
            </div>
          )}
          <div className="eyebrow">
            {[p.team, p.position].filter(Boolean).join(" / ") ||
              "Athlete workspace"}
          </div>
          <h2>
            {page === 0
              ? p.name
                ? "Welcome back, " + p.name.split(" ")[0]
                : "Your dashboard"
              : pages[page]}
          </h2>
          {page === 0 && <Dashboard select={select} />}
          {page === 1 && (
            <>
              {v?.duration ? <Room v={v} focus={focus} key={version} /> : null}
              <div className="grid">
                <Library select={select} />
                {demo ? (
                  <LocalFilm select={select} />
                ) : (
                  <UploadFilm
                    select={(id) => {
                      reload();
                      select(id);
                    }}
                  />
                )}
              </div>
              <section className="panel">
                <h3>Search all film</h3>
                <Filters list={clips} />
              </section>
            </>
          )}
          {(page === 2 || page === 3) && (
            <Scout key={page} players={page === 3} />
          )}
          {page === 4 && <Study />}
          {page === 5 && <Coach />}
          {page === 6 && <Plan />}
          {page === 7 && (
            <>
              {p.opponent && <Study day />}
              <Plan />
            </>
          )}
          {page === 8 && <Analytics />}
          {page === 9 && <Preferences />}
        </div>
      </main>
    </context.Provider>
  );
}
function LocalFilm({ select }: { select: (id: string) => void }) {
  const { save, error, data } = useApp();
  return (
    <section className="panel">
      <h3>Open local footage</h3>
      <p>
        Choose a clip you have permission to use. Tag plays and add quizzes
        here. Local film and its edits clear on refresh. Nothing is uploaded.
      </p>
      <input
        aria-label="Local video"
        type="file"
        accept="video/*"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          e.target.value = "";
          const url = URL.createObjectURL(file),
            el = document.createElement("video"),
            id = crypto.randomUUID();
          const fail = () => {
            URL.revokeObjectURL(url);
            error("Choose a playable MP4 or WebM clip.");
          };
          el.onerror = fail;
          el.onloadedmetadata = async () => {
            if (!Number.isFinite(el.duration) || !el.videoWidth) return fail();
            media.set(id, url);
            if (
              await save("local", {
                id,
                name: file.name,
                team: data.profile.opponent || "Practice",
                game: "Local only",
                duration: el.duration,
                width: el.videoWidth,
                height: el.videoHeight,
                fps: 30,
                status: "Ready",
                progress: 100,
                own: 0,
              })
            )
              select(id);
          };
          el.preload = "metadata";
          el.src = url;
        }}
      />
    </section>
  );
}
function Library({ select }: { select: (id: string) => void }) {
  const { data, save, go } = useApp();
  return (
    <section className="panel">
      <h3>Film library</h3>
      {!data.videos.length && (
        <>
          <p>Your library is empty. Start with a game recording.</p>
          <button onClick={() => go("Film Room")}>Open Film Room</button>
        </>
      )}
      {data.videos.map((v) => (
        <div className="row" key={v.id}>
          <button className="film" onClick={() => select(v.id)}>
            <Clapperboard />
            <span>
              {v.name}
              <small>
                {v.team} · {v.game} {v.duration ? stamp(v.duration) : ""} ·{" "}
                {v.status} {v.status === "Analyzing" ? v.progress + "%" : ""}
              </small>
            </span>
          </button>
          {(v.status.includes("failed") ||
            v.status.includes("Invalid") ||
            (v.status === "Manual review" && data.ai)) && (
            <button onClick={() => save("video/" + v.id, {})}>Retry</button>
          )}
          <button
            aria-label="Delete film"
            onClick={() =>
              confirm(
                "Delete footage, associated plays, reviews and coach chat history?",
              ) && save("video/" + v.id, "delete")
            }
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </section>
  );
}
function Dashboard({ select }: { select: (id: string) => void }) {
  const { data, go, clips } = useApp(),
    { score, metrics, recommended, missed } = useProgress(),
    p = data.profile;
  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">
            NEXT MATCHUP &nbsp; / &nbsp; {p.date || "DATE TBD"}
          </div>
          <h2>{p.opponent ? "vs " + p.opponent : "Prepare for game day"}</h2>
          <button className="primary" onClick={() => go("Game Day Mode")}>
            <Timer />
            Game Day Mode
            <ArrowUpRight />
          </button>
        </div>
        <div
          className="ring"
          style={{
            background:
              "conic-gradient(#4f93ff " + (score || 0) + "%, #ffffff25 0)",
          }}
        >
          <strong>
            {score ?? "—"}
            <small>Readiness</small>
          </strong>
        </div>
      </div>
      <div className="metrics">
        {Object.entries(metrics).map(([k, v]) => (
          <button onClick={() => go("Performance Analytics")} key={k}>
            <small>{k}</small>
            {v}
          </button>
        ))}
      </div>
      <div className="grid">
        <Library select={select} />
        <section className="panel">
          <h3>{missed.length ? "Retry missed plays" : "Recommended film"}</h3>
          <Evidence list={(missed.length ? missed : recommended).slice(0, 3)} />
          {!recommended.length && (
            <p>
              Tag footage against {p.opponent || "an opponent"} to build a
              personalized deck.
            </p>
          )}
          <button onClick={() => go("Study Center")}>
            Study Center <ArrowUpRight />
          </button>
        </section>
      </div>
      <section className="panel">
        <h3>Latest scouting observations</h3>
        <Evidence
          list={clips
            .filter((c) => data.videos.some((v) => !v.own && v.id === c.video))
            .slice(-3)
            .reverse()}
        />
        <button onClick={() => go("Scouting Reports")}>
          Scouting Reports <ArrowUpRight />
        </button>
      </section>
    </>
  );
}
function Preferences() {
  const { data, save } = useApp(),
    [p, P] = useState(data.profile),
    [done, D] = useState(false);
  return (
    <form
      className="panel"
      onChange={() => D(false)}
      onSubmit={async (e) => {
        e.preventDefault();
        D(await save("profile", p));
      }}
    >
      <p>
        All profile fields are optional. Basketball tools are available with or
        without a profile.
      </p>
      <ProfileFields p={p} set={P} />
      <label>
        Coach instructions
        <textarea
          value={p.instructions}
          onChange={(e) => P({ ...p, instructions: e.target.value })}
        />
      </label>
      <button className="primary">{done ? "Saved" : "Save profile"}</button>
      <p>
        Multimodal provider ·{" "}
        {demo
          ? "Sample answers only"
          : data.ai
            ? "Configured"
            : "Offline. Set AI_URL and AI_MODEL on the server."}
      </p>
    </form>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
