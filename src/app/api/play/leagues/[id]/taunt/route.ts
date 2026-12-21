import type { NextRequest } from "next/server";
import { write } from "@/server/league/http";
import { AppError, board, rateLimit } from "@/server/league/service";
import { taunt } from "@/server/taunt";

export function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return write(request, async (session, now) => {
    const league = await board(session, (await params).id, now);
    const held = league.places.find(p => p.holder === league.me);
    if (!held) throw new AppError(409, "not_held", "You hold no place right now.");
    await rateLimit(`ai:${session}`, 10, now);
    const me = league.members.find(m => m.id === league.me)!.nickname;
    return { line: await taunt(me, held.label) };
  });
}
