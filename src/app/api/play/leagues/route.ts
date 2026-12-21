import type { NextRequest } from "next/server";
import { readBody, write } from "@/server/league/http";
import { createLeague, rateLimit } from "@/server/league/service";

export function POST(request: NextRequest) {
  return write(request, async (session, now) => {
    await rateLimit(`create:${session}`, 5, now);
    return createLeague(session, await readBody(request), now);
  });
}
