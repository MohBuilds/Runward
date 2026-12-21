import type { NextRequest } from "next/server";
import { clientKey, readBody, write } from "@/server/league/http";
import { join, rateLimit } from "@/server/league/service";

export function POST(request: NextRequest) {
  return write(request, async (session, now) => {
    await rateLimit(`join:${clientKey(request)}`, 30, now);
    return join(session, await readBody(request), now);
  });
}
