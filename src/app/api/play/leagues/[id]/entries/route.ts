import { after, type NextRequest } from "next/server";
import { readBody, write } from "@/server/league/http";
import { addEntry } from "@/server/league/service";
import { sendAlerts } from "@/server/push";

export function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return write(request, async (session, now) => {
    const { alerts, ...result } = await addEntry(session, (await params).id, await readBody(request), now);
    after(() => sendAlerts(alerts));
    return result;
  });
}
