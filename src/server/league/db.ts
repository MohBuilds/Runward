import pg from "pg";

export type Db = pg.PoolClient;
let pool: pg.Pool | undefined;

export function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    // Small pool: each serverless instance gets its own, behind the provider's pooler.
    // Generous timeout: a sleeping or distant database can take over ten seconds to accept a connection.
    pool = new pg.Pool({ connectionString, max: 5, idleTimeoutMillis: 120_000, connectionTimeoutMillis: 25_000, keepAlive: true });
    pool.on("error", () => {});
  }
  return pool;
}

export async function closePool() {
  await pool?.end();
  pool = undefined;
}

export async function transaction<T>(work: (db: Db) => Promise<T>, readOnly = false): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query(readOnly ? "begin isolation level repeatable read read only" : "begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
