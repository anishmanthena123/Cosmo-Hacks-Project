import { useState } from "react";
import {
  Pencil,
  Trash2,
  LayoutGrid,
  List,
  Film,
  ArrowUpRight,
} from "lucide-react";
import { useApp, stamp } from "./core";
import { Thumb } from "./thumb";
export function Library({
  select,
  compact = false,
}: {
  select: (id: string) => void;
  compact?: boolean;
}) {
  const { data, clips, save, go } = useApp(),
    [q, Q] = useState(""),
    [filter, F] = useState("All statuses"),
    [grid, G] = useState(true);
  const rows = data.videos
    .filter(
      (v) =>
        (v.name + " " + v.team + " " + v.game + " " + v.provider)
          .toLowerCase()
          .includes(q.toLowerCase()) &&
        (filter === "All statuses" || filter === v.status),
    )
    .slice(0, compact ? 3 : undefined);
  return (
    <section className={compact ? "panel" : "catalog"}>
      {compact ? (
        <div className="split">
          <h3>Recent film</h3>
          <button className="link" onClick={() => go("Film Library")}>
            View all <ArrowUpRight />
          </button>
        </div>
      ) : (
        <div className="row">
          <input
            type="search"
            aria-label="Search library"
            placeholder="Find a film, team or source"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          <select
            aria-label="Analysis status"
            value={filter}
            onChange={(e) => F(e.target.value)}
          >
            {[
              ...new Set(["All statuses", ...data.videos.map((v) => v.status)]),
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            aria-label="Grid view"
            aria-pressed={grid}
            onClick={() => G(true)}
          >
            <LayoutGrid />
          </button>
          <button
            aria-label="List view"
            aria-pressed={!grid}
            onClick={() => G(false)}
          >
            <List />
          </button>
        </div>
      )}
      {!rows.length &&
        (data.videos.length ? (
          <p>No matching film. Try another team or status.</p>
        ) : (
          <div className="empty">
            <Film />
            <h3>Start with your first game</h3>
            <p>
              Bring a recording into the Film Room to mark key moments and build
              a study deck.
            </p>
            <button onClick={() => go("Upload Film")}>Choose footage</button>
          </div>
        ))}
      <div className={!compact && grid ? "shelf" : "listing"}>
        {rows.map((v) => {
          const failed = /failed|invalid/i.test(v.status);
          return (
            <div className="asset" key={v.id}>
              <button className="film" onClick={() => select(v.id)}>
                <Thumb id={v.id} ready={!!v.duration} />
                <span>
                  <strong>{v.name}</strong>
                  <small>
                    {v.team} · {stamp(v.duration || 0)} ·{" "}
                    {clips.filter((c) => c.video === v.id).length} events
                  </small>
                  <small>
                    {v.provider || (v.id === "drive" ? "Sample" : "File")}{" "}
                    {v.uploaded &&
                      " · " +
                        new Date(Number(v.uploaded)).toLocaleDateString()}{" "}
                    {v.game && " · " + v.game}
                  </small>
                  <b className={failed ? "bad" : "state"}>
                    {v.status} {v.status === "Analyzing" && v.progress + "%"}
                  </b>
                </span>
              </button>
              {!compact && (
                <div className="row">
                  {(failed || (v.status === "Manual review" && data.ai)) && (
                    <button onClick={() => save("video/" + v.id, {})}>
                      Retry
                    </button>
                  )}
                  {!v.own && (
                    <button onClick={() => go("Scouting Reports", v.team)}>
                      Report ↗
                    </button>
                  )}
                  <button
                    aria-label="Rename film"
                    onClick={() => {
                      const name = prompt("Film title", v.name)?.trim();
                      if (name && name !== v.name)
                        save("rename/" + v.id, { name });
                    }}
                  >
                    <Pencil />
                  </button>
                  <button
                    aria-label="Delete film"
                    onClick={() =>
                      confirm(
                        "Delete this film, its plays, history and related chat?",
                      ) && save("video/" + v.id, "delete")
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
