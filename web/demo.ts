import {
  profile,
  item,
  validate,
  search,
  type Data,
  type Clip,
  type Video,
} from "../shared";
import drive from "./drive.mp4?inline";
export const portable = location.protocol === "file:";
export const demo = portable || /^\/demo\/?$/.test(location.pathname);
export const storageKey = "cosmo.demo.v1";
export const media = new Map([["drive", drive]]);
const team = "Harbor Hawks";
const other = "Summit Wolves";
const reads = [
  [
    team,
    "11",
    "Alex Reed",
    "Point guard",
    "Who draws help on the right drive?",
    "#11 attacks the paint. Keep the on-ball defender square and call the rotation early.",
  ],
  [
    team,
    "24",
    "Sam Brooks",
    "Wing",
    "Where does #24 wait when help comes?",
    "In the deep right corner. Close out under control and take away the catch-and-shoot three.",
  ],
  [
    other,
    "5",
    "Jo Ellis",
    "Center",
    "How does #5 punish a trap?",
    "Slips into the lane. Tag the short roll before recovering to the shooter.",
  ],
  [
    other,
    "3",
    "Kai Lane",
    "Guard",
    "What does #3 look for in transition?",
    "An early hit ahead. Sprint back through the middle and protect the rim first.",
  ],
];
function seed(): Data {
  const clip: Clip = {
    kind: "event",
    id: "kick",
    video: "drive",
    source: "Sample AI · simulation",
    start: 0,
    end: 10,
    type: "Drive and kick",
    player: "11",
    phase: "Offense",
    tag: "Strength",
    confidence: 1,
    observation: "The corner defender helps on #11’s drive, leaving #24 open.",
    advice: "Read the help defender and pass before the recovery.",
    marks: [
      {
        shape: "Moving highlight",
        at: 0,
        until: 4,
        x: 0.497,
        y: 0.833,
        x2: 0.617,
        y2: 0.448,
        label: "Drive",
      },
      {
        shape: "Defense",
        at: 4,
        until: 6,
        x: 0.654,
        y: 0.387,
        x2: 0,
        y2: 0,
        label: "Help",
      },
      {
        shape: "Pass",
        at: 6,
        until: 7.4,
        x: 0.65,
        y: 0.45,
        x2: 0.843,
        y2: 0.16,
        label: "Kick out",
      },
      {
        shape: "Chance",
        at: 7.4,
        until: 9,
        x: 0.873,
        y: 0.163,
        x2: 0,
        y2: 0,
        label: "Open",
      },
    ],
    quiz: {
      pause: 5,
      category: "Help defense",
      question: "Two defenders have converged on #11. Where is the best pass?",
      options: ["Back into traffic", "Right corner to #24", "Left block to #9"],
      answer: 1,
      reason:
        "The defender who left the corner cannot recover before the catch.",
    },
  };
  return {
    ai: false,
    profile: profile.parse({
      team: "Metro",
      opponent: team,
      assignment: "11",
      sport: "Basketball",
      position: "Guard",
    }),
    attempts: [],
    videos: [
      {
        id: "drive",
        name: "Drive & kick · animated drill",
        team,
        game: "Simulation",
        duration: 10,
        width: 960,
        height: 540,
        fps: 24,
        status: "Ready",
        progress: 100,
        own: 0,
      },
    ],
    items: [
      clip,
      ...reads.flatMap<Data["items"][number]>(
        ([team, number, name, position, question, answer]) => {
          const base = { team, position, video: "", source: "Sample" };
          return [
            { ...base, id: "player" + number, kind: "player", name, number },
            { ...base, id: "card" + number, kind: "card", question, answer },
          ];
        },
      ),
    ],
  };
}
export function loadDemo(): Data {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) return JSON.parse(saved);
  } catch {
    /* Storage can be disabled. */
  }
  return seed();
}
export function updateDemo(data: Data, path: string, body: unknown) {
  const d = structuredClone(data);
  const b = body as {
    id?: string;
    video?: string;
    mode: string;
    rating?: string;
    answer?: number;
    question: string;
  };
  const id = b.id || crypto.randomUUID();
  const base = { id, source: "Demo", video: b.video || "" };
  if (path === "profile") d.profile = profile.parse(body);
  else if (path === "local") d.videos.push(body as Video);
  else if (path.startsWith("rename/")) {
    d.videos.find((v) => v.id === path.slice(7))!.name = (
      body as { name: string }
    ).name;
  } else if (path === "item") {
    const value = item.parse(body);
    if (value.kind === "event")
      validate(value, 0, d.videos.find((v) => v.id === base.video)!.duration);
    d.items = d.items.filter((i) => i.id !== id);
    d.items.push({ ...value, ...base });
  } else if (path === "review") {
    const c = d.items.find((i) => i.id === id);
    const correct =
      b.mode === "quiz"
        ? c?.kind === "event" && c.quiz?.answer === b.answer
        : b.rating !== "Again";
    d.attempts.push({
      item: id,
      mode: b.mode,
      rating: b.rating || "",
      correct: Number(correct),
      time: Date.now(),
    });
  } else if (path === "coach") {
    const clips = d.items.filter((i) => i.kind === "event");
    const matches = search(clips, b.question);
    const card = d.items
      .filter((i) => i.kind === "card")
      .find((c) =>
        b.question
          .toLowerCase()
          .split(/\s+/)
          .some(
            (w) =>
              w.length > 2 &&
              (c.question + " " + c.answer).toLowerCase().includes(w),
          ),
      );
    d.items.push({
      ...base,
      kind: "chat",
      question: b.question,
      refs: matches.map((c) => c.id),
      text:
        matches[0]?.advice ||
        card?.answer ||
        "Try asking about the drive, corner, trap or transition.",
    });
  } else if (body === "delete") {
    const [type, key] = path.split("/");
    if (type === "video") d.videos = d.videos.filter((v) => v.id !== key);
    d.items = d.items.filter((i) =>
      type === "video" ? i.video !== key && i.kind !== "chat" : i.id !== key,
    );
    d.attempts = d.attempts.filter((a) => d.items.some((i) => i.id === a.item));
  } else throw Error("Unknown demo action");
  if (path.startsWith("video/") && body === "delete") {
    const key = path.slice(6),
      url = media.get(key);
    if (url?.startsWith("blob:")) {
      URL.revokeObjectURL(url);
      media.delete(key);
    }
  }
  return d;
}
export function persistDemo(d: Data) {
  const items = d.items.filter((i) => !i.video || i.video === "drive");
  localStorage.setItem(
    storageKey,
    JSON.stringify({
      ...d,
      videos: d.videos.filter((v) => v.id === "drive"),
      items,
      attempts: d.attempts.filter((a) => items.some((i) => i.id === a.item)),
    }),
  );
}
