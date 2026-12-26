import test from "node:test";
import assert from "node:assert/strict";
import { play, validate, search } from "../shared.ts";
const event = {
  kind: "event",
  start: 1,
  end: 4,
  confidence: 0.9,
  type: "Pick and roll",
  player: "23",
  observation: "Test",
  advice: "Test",
  phase: "Defense",
  tag: "Neutral",
  marks: [],
  quiz: {
    pause: 2,
    answer: 1,
    question: "Test?",
    options: ["a", "b"],
    category: "Recognition",
    reason: "Test",
  },
};
test("bounds and model schema", () => {
  const p = play.parse(event);
  assert.equal(validate(p, 0, 4), p);
  assert.throws(() => validate(p, 2, 4));
  assert.throws(() => play.parse({ ...event, confidence: 3 }));
  assert.throws(() =>
    validate({ ...p, quiz: { ...event.quiz, answer: 2 } }, 0, 4),
  );
  assert.throws(() =>
    validate({ ...p, quiz: { ...event.quiz, pause: 4 } }, 0, 4),
  );
});
test("search aliases and jerseys", () => {
  const clips = [{ ...play.parse(event), id: "a", video: "b", source: "test" }];
  assert.equal(search(clips, "Show every pick-and-roll").length, 1);
  assert.equal(search(clips, "number 21").length, 0);
  assert.equal(search(clips, "#23").length, 1);
});
import { interpolate } from "../shared.ts";
test("normalized moving highlights follow two manual endpoints", () => {
  const mark = {
    shape: "Moving highlight" as const,
    x: 0,
    y: 1,
    x2: 1,
    y2: 0,
    at: 3,
    until: 7,
    label: "",
  };
  assert.equal(interpolate(mark, 4).x, 0.25);
  assert.equal(interpolate(mark, 4).y, 0.75);
});
