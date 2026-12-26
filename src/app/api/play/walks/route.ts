import { after, type NextRequest } from "next/server";
import { readBody, write } from "@/server/league/http";
import { saveHomeWalk } from "@/server/league/service";
import { sendAlerts } from "@/server/push";

export function POST(request: NextRequest) {
  return write(request, async (session, now) => {
    const { alerts, ...result } = await saveHomeWalk(session, await readBody(request, 384 * 1024), now);
    after(() => sendAlerts(alerts));
    return result;
  });
}
