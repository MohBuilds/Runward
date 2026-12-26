import type { NextRequest } from "next/server";
import { AppError, profile } from "@/server/league/service";
import { assertSameOrigin, handle, identify, readBody, reply } from "@/server/league/http";

/** Your numbers across all your leagues, for the account page. */
export function POST(request: NextRequest) {
  return handle(async () => {
    assertSameOrigin(request);
    const now = new Date();
    const player = await identify(request, now);
    if (!player) throw new AppError(401, "no_session", "Your session ended. Reload the page.");
    const { timeZone } = await readBody(request);
    let zone = "UTC";
    if (typeof timeZone === "string" && /^[a-z_]+(?:\/[a-z0-9_+-]+)*$/i.test(timeZone)) {
      try { zone = new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions().timeZone; }
      catch { /* Older browsers may send an unknown zone. */ }
    }
    return reply(await profile(player, now, zone));
  });
}
