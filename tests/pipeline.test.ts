import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
test("conversion, real JPEG extraction, provider contract, validation and retry deduplication", async (t) => {
  const dir = mkdtempSync(".data-pipeline-");
  process.env.DATA_DIR = dir;
  process.env.AI_URL = "http://localhost:12345/test-fixture";
  process.env.AI_MODEL = "fixture";
  const { prepare, analyze } = await import("../media.ts");
  const db = new DatabaseSync(":memory:");
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  db.exec(readFileSync("migrations/001.sql", "utf8"));
  db.exec(
    "insert into users values('u','test','test','{}');insert into videos(id,owner) values('v','u')",
  );
  writeFileSync(dir + "/bad", "broken");
  await assert.rejects(() => prepare("bad"));
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=duration=3:size=320x180:rate=25",
    "-f",
    "webm",
    dir + "/v",
  ]);
  const meta = await prepare("v");
  assert.equal(meta.fps, 25);
  let end = 50;
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: string, init: RequestInit) => {
      const frames = JSON.parse(String(init.body)).messages[0].content.slice(1);
      assert.equal(frames.length, 6);
      assert.match(frames[0].image_url.url, /^data:image\/jpeg;base64,\/9j/);
      const events = [
        {
          kind: "event",
          type: "fixture",
          start: 0,
          end,
          player: "",
          confidence: 0.8,
          tag: "Neutral",
          observation: "test only",
          advice: "test only",
          phase: "Defense",
          quiz: null,
          marks: [],
        },
      ];
      return Response.json({
        choices: [{ message: { content: JSON.stringify({ events }) } }],
      });
    },
  );
  const run = () => analyze(db, "v", "u", meta.duration, "test");
  await assert.rejects(run, /Invalid clip/);
  end = 2;
  await run();
  await run();
  assert.equal(db.prepare("select * from items").all().length, 1);
});
