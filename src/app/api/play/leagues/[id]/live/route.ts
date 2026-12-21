import type { NextRequest } from "next/server";
import { handle, identify, reply } from "@/server/league/http";
import { AppError, board } from "@/server/league/service";
import { sealLeague } from "@/server/realtime";

export function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const now = new Date(), { id } = await params;
    const session = await identify(request, now);
    if (!session) throw new AppError(404, "unavailable", "This league is not available on this device.");
    // board() throws unless this player is a member, so only members get a subscription.
    await board(session, id, now);
    return reply(await sealLeague(id) ?? { url: null });
  });
}
