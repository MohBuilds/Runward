import type { NextRequest } from "next/server";
import { write } from "@/server/league/http";
import { eraseMe } from "@/server/league/service";

export function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return write(request, async (session, now) => eraseMe(session, (await params).id, now));
}
