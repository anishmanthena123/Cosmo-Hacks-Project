import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import express from "express";
import { PrivateFilms } from "../storage.ts";
import { storageFixture } from "./storage-fixture.ts";

test("private storage survives loss of local files, streams across parts, deletes both versions", async (t) => {
  const dir = mkdtempSync(".data-films-"),
    key = "owner/video",
    data = "abcdefghijklmnop";
  const originalFetch = globalThis.fetch;
  const { request, objects } = storageFixture();
  t.mock.method(globalThis, "fetch", request);
  const films = new PrivateFilms(
    "https://fixture.supabase.co",
    "fixture",
    "films",
    5,
  );
  await films.check();
  writeFileSync(dir + "/in", data);
  await films.save(key + "/original", dir + "/in");
  await films.save(key + "/play", dir + "/in");
  rmSync(dir + "/in");
  await films.restore(key + "/original", dir + "/out");
  assert.equal(readFileSync(dir + "/out", "utf8"), data);
  const app = express();
  app.get("/", (req, res) => films.serve(key + "/play", req, res));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = "http://127.0.0.1:" + address.port;
  const part = await originalFetch(url, { headers: { Range: "bytes=3-12" } });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("content-range"), "bytes 3-12/16");
  assert.equal(await part.text(), data.slice(3, 13));
  assert.equal(
    (await originalFetch(url, { headers: { Range: "bytes=99-" } })).status,
    416,
  );
  await films.remove(key);
  assert.equal(objects.size, 0);
});
test("public film buckets fail closed", async (t) => {
  t.mock.method(globalThis, "fetch", storageFixture(true).request);
  await assert.rejects(
    new PrivateFilms("https://fixture.supabase.co", "fixture", "films").check(),
    /private/,
  );
});
