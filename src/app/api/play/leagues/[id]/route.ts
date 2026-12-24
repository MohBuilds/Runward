import type { NextRequest } from "next/server";
import { handle, identify, readBody, reply, write } from "@/server/league/http";
import { AppError, board, deleteLeague, renameLeague } from "@/server/league/service";

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, { params }: Context) {
  return handle(async () => {
    const now = new Date();
    const session = await identify(request, now);
    if (!session) throw new AppError(404, "unavailable", "This league is not available on this device.");
    return reply(await board(session, (await params).id, now));
  });
}

export function DELETE(request: NextRequest, { params }: Context) {
  return write(request, async (session, now) => deleteLeague(session, (await params).id, now));
}

export function PATCH(request: NextRequest, { params }: Context) {
  return write(request, async (session, now) => renameLeague(session, (await params).id, await readBody(request), now));
}
