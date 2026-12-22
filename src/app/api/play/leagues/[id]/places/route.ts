import type { NextRequest } from "next/server";
import { readBody, write } from "@/server/league/http";
import { updatePlaces } from "@/server/league/service";

export function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return write(request, async (session, now) => updatePlaces(session, (await params).id, await readBody(request), now));
}
