import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import pg from "pg";

export type Database = DatabaseSync | Postgres;
type Row = Record<string, string | number | null>;
type Value = string | number | null;
export class Postgres {
  readonly pool: pg.Pool;
  constructor(url: string) {
    const connection = new URL(url);
    if (
      !["postgres:", "postgresql:"].includes(connection.protocol) ||
      connection.search ||
      connection.hash
    )
      throw Error(
        "Use a PostgreSQL URL without query parameters. TLS verification is enforced by the server.",
      );
    this.pool = new pg.Pool({
      connectionString: url,
      max: 3,
      connectionTimeoutMillis: 10000,
      ssl: {
        rejectUnauthorized: true,
        ...(process.env.DATABASE_CA
          ? { ca: process.env.DATABASE_CA.replaceAll("\\n", "\n") }
          : {}),
      },
      onConnect: async (client) => {
        await client.query("SET search_path TO cosmo");
      },
    });
    this.pool.on("error", () => console.error("Idle database connection lost"));
  }
  prepare(query: string) {
    // Application SQL uses positional ? markers for scalar parameters only.
    let i = 0;
    const text = query.replaceAll("?", () => "$" + ++i);
    const execute = (args: Value[]) => this.pool.query<Row>(text, args);
    return {
      all: async (...args: Value[]) => (await execute(args)).rows,
      get: async (...args: Value[]) => (await execute(args)).rows.at(0),
      run: async (...args: Value[]) => ({
        changes: (await execute(args)).rowCount ?? 0,
      }),
    };
  }
}
export async function connect(root: string): Promise<Database> {
  if (process.env.DATABASE_URL) {
    const db = new Postgres(process.env.DATABASE_URL);
    await db.pool.query("SELECT id FROM cosmo.users LIMIT 0");
    return db;
  }
  if (process.env.RENDER)
    throw Error("Render requires persistent DATABASE_URL");
  const db = new DatabaseSync(root + "/film.sqlite");
  for (const file of ["001", "002"])
    db.exec(readFileSync("migrations/" + file + ".sql", "utf8"));
  const columns = db.prepare("PRAGMA table_info(videos)").all();
  if (!columns.some((c) => c.name === "provider"))
    db.exec("ALTER TABLE videos ADD COLUMN provider TEXT");
  if (!columns.some((c) => c.name === "uploaded"))
    db.exec("ALTER TABLE videos ADD COLUMN uploaded INTEGER");
  return db;
}
export async function updatePassword(db: Database, id: string, digest: string) {
  if (db instanceof Postgres) {
    await db.pool.query(
      "WITH changed AS (UPDATE users SET password=$1 WHERE id=$2 RETURNING id) DELETE FROM sessions WHERE owner IN (SELECT id FROM changed)",
      [digest, id],
    );
    return;
  }
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("UPDATE users SET password=? WHERE id=?").run(digest, id);
    db.prepare("DELETE FROM sessions WHERE owner=?").run(id);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
