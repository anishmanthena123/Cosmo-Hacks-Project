import { Thumb } from "./thumb";
import { createContext, useContext, type ReactNode } from "react";
import { Orbit, ChevronRight, Trash2 } from "lucide-react";
import type { Data, Clip, Profile } from "../shared";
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
