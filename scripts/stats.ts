import { closePool } from "../src/server/league/db.ts";
import { stats } from "../src/server/league/service.ts";

// npm run stats -- 30   → the last 30 days (default 28)
const days = Number(process.argv[2] ?? 28);
console.log(JSON.stringify(await stats(new Date(Date.now() - days * 86_400_000)), null, 2));
await closePool();
