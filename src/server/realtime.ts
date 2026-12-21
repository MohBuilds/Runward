import { createRealtime, rawSql } from "@neon/realtime/server";

/** Every write in a league bumps last_action_at, so this one row is the change signal. */
export async function sealLeague(leagueId: string) {
  const secret = process.env.NEON_REALTIME_SECRET, url = process.env.NEON_REALTIME_URL, database = process.env.DATABASE_URL;
  if (!secret || !url || !database) return null;
  const realtime = createRealtime({ secret, db: new URL(database).pathname.slice(1) });
  const sealed = await realtime.seal({ query: rawSql("select id, last_action_at from leagues where id = $1", [leagueId]) });
  return { url, sealed };
}
