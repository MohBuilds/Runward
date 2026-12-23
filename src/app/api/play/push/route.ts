import type { NextRequest } from "next/server";
import { readBody, write } from "@/server/league/http";
import { dropPushSubscription, savePushSubscription } from "@/server/league/service";

/** Turn alerts on for this browser. */
export function POST(request: NextRequest) {
  return write(request, async (session, now) => savePushSubscription(session, await readBody(request), now));
}

/** Turn them off. */
export function DELETE(request: NextRequest) {
  return write(request, async session => dropPushSubscription(session, await readBody(request)));
}
