// Moves photos saved in Postgres into the storage bucket. Safe to run again.
// node --env-file=.env.local scripts/photos-to-bucket.ts
import { getPool } from "../src/server/league/db.ts";
import { bucketReady, getPhoto, putPhoto } from "../src/server/photos.ts";

if (!bucketReady()) throw new Error("No storage bucket is configured.");
const db = getPool();
const rows = (await db.query("select session_id, image from avatars where object_key is null")).rows as { session_id: string; image: Buffer }[];
for (const row of rows) {
  const key = await putPhoto(row.image);
  // Read it back before letting go of the database copy.
  if (!(await getPhoto(key)).equals(row.image)) throw new Error("A photo did not read back the same.");
  await db.query("update avatars set object_key = $2, image = null where session_id = $1", [row.session_id, key]);
}
console.log(`Moved ${rows.length} photos.`);
await db.end();
