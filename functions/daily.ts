import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { parseTriggerDelivery } from "@neon/functions/triggers";
import { getPool } from "../src/server/league/db.ts";
import { cleanup, stats } from "../src/server/league/service.ts";

export default async function daily(request: Request) {
  // Turns away stray visitors. It checks the delivery's shape, not a signature, so this job
  // must stay safe to run at any time: it only removes expired data and rewrites today's counts.
  if (!(await parseTriggerDelivery(request)).ok) return new Response("Not found", { status: 404 });
  const now = new Date();
  const removed = await cleanup(now);
  // Counts only, so the report holds no names.
  const { rows } = await getPool().query(`select (select count(*) from leagues)::int as leagues,
    (select count(*) from members where session_id is not null)::int as players,
    (select count(*) from entries where deleted_at is null and created_at > now() - interval '7 days')::int as entries_last_7_days`);
  const key = `reports/${now.toISOString().slice(0, 10)}.json`;
  await new S3Client({ forcePathStyle: true }).send(new PutObjectCommand({ Bucket: "uploads", Key: key, ContentType: "application/json", Body: JSON.stringify({ at: now, removed, ...rows[0], last_28_days: await stats(new Date(now.getTime() - 28 * 86_400_000)) }) }));
  return Response.json({ ok: true, report: key, removed });
}
