import type { NextRequest } from "next/server";
import { write } from "@/server/league/http";
import { removeMember } from "@/server/league/service";

export function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string; member: string }> }) {
  return write(request, async (session, now) => {
    const { id, member } = await params;
    return removeMember(session, id, member, now);
  });
}
