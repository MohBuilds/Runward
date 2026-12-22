import type { NextRequest } from "next/server";
import { assertSameOrigin, clientKey, handle, identify, readBody, reply } from "@/server/league/http";
import { invitePreview, rateLimit } from "@/server/league/service";

/** POST, so the invite token travels in the body and never in a URL or a log line. */
export function POST(request: NextRequest) {
  return handle(async () => {
    assertSameOrigin(request);
    const now = new Date();
    await rateLimit(`preview:${clientKey(request)}`, 60, now);
    const { token } = await readBody(request);
    return reply(await invitePreview(token, await identify(request, now), now));
  });
}
