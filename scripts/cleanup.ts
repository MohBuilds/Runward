import { closePool } from "../src/server/league/db.ts";
import { cleanup } from "../src/server/league/service.ts";

console.log(await cleanup(new Date()));
await closePool();
