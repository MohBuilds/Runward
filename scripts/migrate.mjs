import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

/** Apply unapplied SQL files in order. Safe to run repeatedly and concurrently. */
export async function migrate(connectionString) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  const dir = new URL("../db/migrations/", import.meta.url);
  const applied = [];
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(727274)");
    await client.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
    const done = new Set((await client.query("select name from schema_migrations")).rows.map(r => r.name));
    for (const name of (await readdir(dir)).filter(n => n.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      await client.query(await readFile(new URL(name, dir), "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [name]);
      applied.push(name);
    }
    await client.query("commit");
  } finally {
    await client.end();
  }
  return applied;
}

if (process.argv[1]?.endsWith("migrate.mjs")) {
  const url = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL (see .env.example).");
  const applied = await migrate(url);
  console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Database is up to date.");
}
