import {
  demo,
  portable,
  loadDemo,
  persistDemo,
  updateDemo,
  storageKey,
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
  Upload,
  LibraryBig,
  CirclePlay,
  User,
  PanelLeft,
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
} from "./core";
import { Library } from "./library";
import { UploadFilm } from "./import";
import { Room, Filters } from "./film";
import {
  Activity,
  Analytics,
  Coach,
  Plan,
  Scout,
  useProgress,
} from "./insights";
import { Study } from "./study";
const pages = [
  "Overview",
  "Film Room",
  "Scouting Reports",
  "Opponent Profiles",
  "Flashcards",
  "AI Coach",
  "Game Plans",
  "Game Day Mode",
  "Performance Analytics",
  "Profile",
  "Film Library",
  "Interactive Video Quizzes",
  "Settings",
  "Upload Film",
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
  User,
  LibraryBig,
  CirclePlay,
  Settings,
  Upload,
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
  const [collapsed, C] = useState(false),
    [reportTeam, RT] = useState(""),
    [back, Back] = useState<{ page: number; y: number }>();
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
        Back(undefined);
        RT("");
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
  function go(s: string, team = "") {
    if (s === "Scouting Reports") RT(team);
    Back(undefined);
    if (
      s === "Film Room" &&
      !data?.videos.some((v) => v.id === film) &&
      data?.videos.length
    )
      V(data.videos[0].id);
    G(pages.indexOf(s));
    if (!demo)
      history.replaceState(
        null,
        "",
        s === "Profile" ? "/settings" : "/dashboard",
      );
    M(false);
    window.scrollTo(0, 0);
  }
  function select(id: string, c?: Clip) {
    F(c);
    K((v) => v + 1);
    go("Film Room");
    V(id);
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
        open: (c) => {
          select(c.video, c);
          if (page === 2 || page === 3) Back({ page, y: window.scrollY });
        },
        error: E,
      }}
    >
      <aside className={(menu ? "shown " : "") + (collapsed ? "mini" : "")}>
        <Brand />
        <button
          className="primary"
          title="Upload Film"
          aria-label="Upload Film"
          onClick={() => go("Upload Film")}
        >
          <Upload />
          <span>Upload Film</span>
        </button>
        {Object.entries({
          Workspace: [0, 10, 1],
          "Game preparation": [2, 3, 6],
          Training: [4, 11, 7],
          Intelligence: [5, 8],
          Account: [9, 12],
        }).map(([group, ids]) => (
          <div key={group}>
            <small>{group}</small>
            {ids.map((i) => {
              const Icon = icons[i];
              return (
                <button
                  title={pages[i]}
                  aria-label={pages[i]}
                  aria-current={page === i ? "page" : undefined}
                  className={page === i ? "selected" : ""}
                  key={i}
                  onClick={() => go(pages[i])}
                >
                  <Icon />
                  <span>{pages[i]}</span>
                </button>
              );
            })}
          </div>
        ))}
        <button
          title={demo ? (portable ? "Reset demo" : "Exit demo") : "Sign out"}
          aria-label={
            demo ? (portable ? "Reset demo" : "Exit demo") : "Sign out"
          }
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
          <span>
            {demo ? (portable ? "Reset demo" : "Exit demo") : "Sign out"}
          </span>
        </button>
      </aside>
      <main className="work">
        <header>
          <button
            aria-expanded={menu}
            aria-label="Navigation"
            onClick={() => M(!menu)}
          >
            <Menu />
          </button>
          <button
            className="collapse"
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
            onClick={() => C(!collapsed)}
          >
            <PanelLeft />
          </button>
          <span>Basketball &nbsp; / &nbsp; {pages[page]}</span>
          <button title="My profile" onClick={() => go("Profile")}>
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
          <div className="split">
            <div>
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
            </div>
            {[0, 1, 10].includes(page) && (
              <button className="primary" onClick={() => go("Upload Film")}>
                <Upload />
                Upload Film
              </button>
            )}
          </div>
          {page === 0 && <Dashboard select={select} />}
          {page === 13 && (
            <UploadFilm
              select={(id) => {
                reload();
                select(id);
              }}
            />
          )}
          {page === 10 && <Library select={select} />}
          {page === 1 && (
            <>
              {back && (
                <button
                  onClick={() => {
                    G(back.page);
                    Back(undefined);
                    requestAnimationFrame(() => window.scrollTo(0, back.y));
                  }}
                >
                  ← Return to {pages[back.page]}
                </button>
              )}
              {v?.duration ? (
                <Room v={v} focus={focus} key={version} />
              ) : v ? (
                <section role="status" className="panel">
                  {v.name} · {v.status}{" "}
                  {v.status === "Analyzing" && v.progress + "%"}
                  <button onClick={() => go("Film Library")}>
                    View library
                  </button>
                </section>
              ) : (
                <UploadFilm
                  select={(id) => {
                    reload();
                    select(id);
                  }}
                />
              )}
              {v && (
                <button onClick={() => go("Film Library")}>Switch film</button>
              )}
              <details>
                <summary>Search all film</summary>
                <Filters list={clips} />
              </details>
            </>
          )}
          {(page === 2 || page === 3 || back) && (
            <div hidden={!!back}>
              <Scout
                key={back?.page ?? page}
                initial={reportTeam}
                players={(back?.page ?? page) === 3}
              />
            </div>
          )}
          {(page === 4 || page === 11) && (
            <Study key={page} quizzes={page === 11} />
          )}
          {page === 12 && <Preferences settings />}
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
function Dashboard({ select }: { select: (id: string) => void }) {
  const { data, go, clips } = useApp(),
    { score, metrics, recommended, missed } = useProgress(),
    p = data.profile;
  return (
    <>
      {!data.videos.length && !data.items.length ? (
        <Library compact select={select} />
      ) : null}
      {(!!p.opponent || !!data.videos.length) && (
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
              {score === null ? "—" : score + "%"}
              <small>Readiness</small>
            </strong>
          </div>
        </div>
      )}
      {!!data.items.length && (
        <div className="metrics">
          {Object.entries(metrics).map(([k, v]) => (
            <button onClick={() => go("Performance Analytics")} key={k}>
              <small>{k}</small>
              {v}
            </button>
          ))}
        </div>
      )}
      {(!!data.videos.length || !!data.items.length) && (
        <div className="grid">
          <Library compact select={select} />
          <section className="panel">
            <h3>{missed.length ? "Retry missed plays" : "Recommended film"}</h3>
            <Evidence
              list={(missed.length ? missed : recommended).slice(0, 3)}
            />
            {!recommended.length && (
              <p>
                Tag footage against {p.opponent || "an opponent"} to build a
                personalized deck.
              </p>
            )}
            {recommended.some((c) => c.quiz) && (
              <button
                className="primary"
                onClick={() => go("Interactive Video Quizzes")}
              >
                Practice reads
              </button>
            )}{" "}
            <button onClick={() => go("Flashcards")}>
              Study cards <ArrowUpRight />
            </button>
          </section>
        </div>
      )}
      <div className="grid">
        {!!clips.length && (
          <section className="panel">
            <h3>Latest scouting observations</h3>
            <Evidence
              list={clips
                .filter((c) =>
                  data.videos.some((v) => !v.own && v.id === c.video),
                )
                .slice(-3)
                .reverse()}
            />
            <button onClick={() => go("Scouting Reports")}>
              Scouting Reports <ArrowUpRight />
            </button>
          </section>
        )}
        {!!data.attempts.length && <Activity />}
      </div>
    </>
  );
}
function Preferences({ settings = false }: { settings?: boolean }) {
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
        {settings
          ? "Set coaching preferences for your study sessions."
          : "All profile fields are optional."}
      </p>
      {!settings && <ProfileFields p={p} set={P} />}
      {settings && (
        <label>
          Coach instructions
          <textarea
            value={p.instructions}
            onChange={(e) => P({ ...p, instructions: e.target.value })}
          />
        </label>
      )}
      <button className="primary">
        {done ? "Saved" : settings ? "Save settings" : "Save profile"}
      </button>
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
