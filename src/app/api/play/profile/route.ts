import type { NextRequest } from "next/server";
import { AppError, profile } from "@/server/league/service";
import { assertSameOrigin, handle, identify, reply } from "@/server/league/http";

/** Your numbers across all your leagues, for the account page. */
export function POST(request: NextRequest) {
  return handle(async () => {
    assertSameOrigin(request);
    const now = new Date();
    const player = await identify(request, now);
    if (!player) throw new AppError(401, "no_session", "Your session ended. Reload the page.");
    return reply(await profile(player, now));
  });
}
