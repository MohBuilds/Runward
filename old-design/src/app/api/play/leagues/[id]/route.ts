import type { NextRequest } from "next/server";
import { handle, reply, sessionToken, write } from "@/server/league/http";
import { AppError, board, deleteLeague, findSession } from "@/server/league/service";

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, { params }: Context) {
  return handle(async () => {
    const now = new Date();
    const session = await findSession(sessionToken(request), now);
    if (!session) throw new AppError(404, "unavailable", "This league is not available on this device.");
    return reply(await board(session, (await params).id, now));
  });
}

export function DELETE(request: NextRequest, { params }: Context) {
  return write(request, async (session, now) => deleteLeague(session, (await params).id, now));
}
