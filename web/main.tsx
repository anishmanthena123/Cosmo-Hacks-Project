import { update } from "./workspace";
import { load, commit, addFilm, download, restore, clear } from "./storage";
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
  Upload,
  LibraryBig,
  CirclePlay,
  User,
  PanelLeft,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import type { Data, Clip } from "../shared";
import { context, Brand, Evidence, ProfileFields, useApp } from "./core";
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
  const [data, D] = useState<Data>(),
    [link, L] = useState(false),
    [page, G] = useState(location.pathname === "/settings" ? 9 : 0),
    [menu, M] = useState(false),
    [err, E] = useState(""),
    [film, V] = useState(""),
    [focus, F] = useState<Clip>(),
    [version, K] = useState(0);
  const [collapsed, C] = useState(false),
    [reportTeam, RT] = useState(""),
    [back, Back] = useState<{ page: number; y: number }>();
  const busy = useRef(false),
    latest = useRef(data);
  latest.current = data;
  useEffect(() => {
    load()
      .then((d) => {
        D({ ...d, ai: false });
        fetch("/api/health", { credentials: "omit" })
          .then((r) => r.json())
          .then(({ ai }) => {
            if (ai === true)
              D((current) => current && { ...current, ai: true });
          })
          .catch(() => {});
      })
      .catch(() =>
        E(
          "Browser storage unavailable. Allow site data and reload to save film.",
        ),
      );
  }, []);
  if (!data) return <center>{err || "Opening your film library…"}</center>;
  function go(s: string, team = "") {
    if (s === "Scouting Reports") RT(team);
    L(s === "Upload Film" && team === "link");
    Back(undefined);
    if (
      s === "Film Room" &&
      !data?.videos.some((v) => v.id === film) &&
      data?.videos.length
    )
      V(data.videos[0].id);
    G(pages.indexOf(s));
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
      if (!latest.current || busy.current) return false;
      busy.current = true;
      try {
        const { file, ...metadata } =
          path === "local"
            ? (body as { file: File; id: string })
            : { file: null, id: "" };
        const next = await update(latest.current, path, file ? metadata : body);
        if (file) await addFilm(next, metadata.id, file);
        else await commit(next);
        latest.current = { ...next, ai: latest.current.ai };
        D(latest.current);
        E("");
        return true;
      } finally {
        busy.current = false;
      }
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
              initialLink={link}
              key={String(link)}
              select={(id) => {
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
          {page === 12 && (
            <>
              <Preferences settings />
              <StoragePanel />
            </>
          )}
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
  const { data, go, clips, save } = useApp(),
    { score, metrics, recommended, missed } = useProgress(),
    p = data.profile;
  return (
    <>
      <section className="panel">
        {!data.videos.length && (
          <>
            <h3>Start with a game</h3>
            <p>
              Add a recording you can use, tag a play and turn it into a
              scouting report or a freeze-frame quiz. Files and study progress
              stay in this browser. Anyone using this browser profile can view
              them.
            </p>
          </>
        )}
        <div className="row">
          <button onClick={() => go("Upload Film", "link")}>
            Import Video Link
          </button>
          <button
            onClick={async () => {
              if (
                data.videos.some((v) => v.id === "drive") ||
                (await save("sample", {}))
              )
                select("drive");
            }}
          >
            Try Sample Film
          </button>
          <button onClick={() => go("Scouting Reports")}>View reports</button>
          <button onClick={() => go("Flashcards")}>Study flashcards</button>
          <button onClick={() => go("Interactive Video Quizzes")}>
            Video quizzes
          </button>
        </div>
        <small>
          Sample film is an original animated drill with fictional teams.
          Settings includes backups and data removal.
        </small>
      </section>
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
      {settings ? (
        <details>
          <summary>Optional athlete profile</summary>
          <ProfileFields p={p} set={P} />
        </details>
      ) : (
        <ProfileFields p={p} set={P} />
      )}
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
        {data.ai
          ? "Configured"
          : "Offline. Configure AI_URL, AI_MODEL and AI_KEY on the server."}
      </p>
    </form>
  );
}
function StoragePanel() {
  const { data, error } = useApp();
  return (
    <section className="panel">
      <h3>Browser storage</h3>
      <p>
        Backups include your profile, film, reports, notes, game plans and study
        history. Keep the file private. Import replaces this browser’s library.
        Export before clearing site data.
      </p>
      <div className="row">
        <button onClick={() => download(data)}>Export backup</button>
        <label>
          Import backup
          <input
            type="file"
            accept=".cosmo"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (
                !file ||
                !confirm("Replace this browser’s workspace with the backup?")
              )
                return;
              try {
                await restore(file);
                location.reload();
              } catch {
                error(
                  "Could not restore. Check the backup and available storage.",
                );
              }
            }}
          />
        </label>
        <button
          onClick={async () => {
            if (
              confirm(
                "Permanently clear this browser’s film, profile and study history?",
              )
            )
              try {
                await clear();
                location.reload();
              } catch {
                error("Could not clear data. Refresh and retry.");
              }
          }}
        >
          Clear saved data
        </button>
      </div>
    </section>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
