import type { NextRequest } from "next/server";
import { write } from "@/server/league/http";
import { rotateInvite } from "@/server/league/service";

export function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return write(request, async (session, now) => rotateInvite(session, (await params).id, now));
}
