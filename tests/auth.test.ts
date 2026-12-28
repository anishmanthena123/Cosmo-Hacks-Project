import test from "node:test";
import assert from "node:assert/strict";
import { scryptSync, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import express from "express";
import { authRoutes } from "../auth.ts";
import { profile } from "../shared.ts";

test("migration, existing logins, registration verification and reset with captured delivery", async (t) => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/001.sql", "utf8"));
  const id = randomUUID(),
    password = randomUUID(),
    email = "returning@example.org";
  const saved = JSON.stringify({ ...profile.parse({}), team: "Existing team" });
  db.prepare("INSERT INTO users VALUES(?,?,?,?)").run(
    id,
    email,
    scryptSync(password, id, 64).toString("hex"),
    saved,
  );
  for (let i = 0; i < 2; i++)
    db.exec(readFileSync("migrations/002.sql", "utf8"));
  const inbox: string[] = [];
  const app = express();
  app.use(express.json());
  app.use(
    "/api",
    authRoutes(
      db,
      async (_to, _purpose, code) => {
        inbox.push(code);
      },
      true,
    ),
  );
  const server = app.listen(0, "127.0.0.1");
  t.after(() => {
    server.close();
    db.close();
  });
  await once(server, "listening");
  const addr = server.address();
  assert(addr && typeof addr !== "string");
  const post = (route: string, body: unknown) =>
    fetch("http://127.0.0.1:" + addr.port + "/api/" + route, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Cosmo": "1" },
      body: JSON.stringify(body),
    });
  const login = await post("auth", { email, password });
  assert.equal(login.status, 200);
  assert.match(login.headers.get("set-cookie")!, /HttpOnly/);
  const registration = {
    action: "register",
    email: "new@example.org",
    password,
  };
  const pending = await post("auth", registration);
  assert.deepEqual(await pending.json(), { verify: true });
  assert.equal(pending.headers.get("set-cookie"), null);
  assert.equal(
    (await post("auth", { email: registration.email, password })).status,
    401,
  );
  assert.equal(
    (await post("auth", { ...registration, code: inbox[0] })).status,
    200,
  );
  assert.equal(
    (await post("auth", { ...registration, code: inbox[0] })).status,
    400,
  );
  assert.equal(
    (await post("forgot", { email: "unknown@example.org" })).status,
    200,
  );
  assert.equal(inbox.length, 1);
  assert.equal((await post("forgot", { email })).status, 200);
  const next = randomUUID(),
    reset = { email, password: next, code: inbox[1] };
  assert.equal((await post("reset", { ...reset, code: inbox[0] })).status, 400);
  assert.equal((await post("reset", reset)).status, 200);
  assert.equal(
    db.prepare("SELECT token FROM sessions WHERE owner=?").get(id),
    undefined,
  );
  assert.equal((await post("reset", reset)).status, 400);
  assert.equal((await post("auth", { email, password })).status, 401);
  assert.equal((await post("auth", { email, password: next })).status, 200);
  assert.equal(
    db.prepare("SELECT profile FROM users WHERE id=?").get(id)?.profile,
    saved,
  );
  await post("forgot", { email });
  db.exec("UPDATE email_challenges SET expires=0");
  assert.equal((await post("reset", { ...reset, code: inbox[2] })).status, 400);
});
test("Vercel sends API paths to the persistent backend and only UI paths to HTML", async () => {
  process.env.API_ORIGIN = "https://api.example.org";
  const { default: config } = await import("../vercel.ts");
  assert.deepEqual(config.rewrites, [
    {
      source: "/api/:path*",
      destination: "https://api.example.org/api/:path*",
    },
    { source: "/demo", destination: "/index.html" },
    { source: "/dashboard", destination: "/index.html" },
    { source: "/settings", destination: "/index.html" },
  ]);
});
