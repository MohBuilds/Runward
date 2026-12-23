import { after, type NextRequest } from "next/server";
import { readBody, write } from "@/server/league/http";
import { addOuting } from "@/server/league/service";
import { sendAlerts } from "@/server/push";

/** Save a GPS outing. A long outing is a big body, so this route allows more than the usual 4 KB. */
export function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return write(request, async (session, now) => {
    const { alerts, ...result } = await addOuting(session, (await params).id, await readBody(request, 256 * 1024), now);
    after(() => sendAlerts(alerts));
    return result;
  });
}
