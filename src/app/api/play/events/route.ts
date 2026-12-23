import type { NextRequest } from "next/server";
import { readBody, write } from "@/server/league/http";
import { trackFromClient } from "@/server/league/service";

/** Browser-side moments the server cannot see, such as a tap on Share. Names come from a fixed list. */
export function POST(request: NextRequest) {
  return write(request, async (session, now) => trackFromClient(session, await readBody(request), now));
}
