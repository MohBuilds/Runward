import { after, type NextRequest } from "next/server";
import { clientKey, readBody, write } from "@/server/league/http";
import { join, rateLimit } from "@/server/league/service";
import { sendAlerts } from "@/server/push";

export function POST(request: NextRequest) {
  return write(request, async (session, now) => {
    await rateLimit(`join:${clientKey(request)}`, 30, now);
    const { alerts, ...result } = await join(session, await readBody(request), now);
    after(() => sendAlerts(alerts));
    return result;
  });
}
