import type { NextRequest } from "next/server";
import { readBody, write } from "@/server/league/http";
import { addEntry } from "@/server/league/service";

export function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return write(request, async (session, now) => addEntry(session, (await params).id, await readBody(request), now));
}
