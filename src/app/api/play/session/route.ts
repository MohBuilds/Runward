import type { NextRequest } from "next/server";
import { assertSameOrigin, clientKey, handle, identify, reply, sessionToken, setSession } from "@/server/league/http";
import { createSession, findSession, leagueSummaries, rateLimit } from "@/server/league/service";
import { pushPublicKey } from "@/server/push";

/** Establish (or renew) this device's pseudonymous session and list its leagues. */
export function POST(request: NextRequest) {
  return handle(async () => {
    assertSameOrigin(request);
    const now = new Date();
    let token = sessionToken(request);
    let session = await findSession(token, now);
    if (!session) {
      await rateLimit(`session:${clientKey(request)}`, 60, now);
      token = await createSession(now);
      session = (await findSession(token, now))!;
    }
    const player = (await identify(request, now)) ?? session;
    const response = reply({ leagues: await leagueSummaries(player, now), origin: process.env.APP_ORIGIN || null, push: pushPublicKey() });
    setSession(response, token!);
    return response;
  });
}
