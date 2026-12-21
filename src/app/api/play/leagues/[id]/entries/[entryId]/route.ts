import type { NextRequest } from "next/server";
import { readBody, write } from "@/server/league/http";
import { changeEntry } from "@/server/league/service";

type Context = { params: Promise<{ id: string; entryId: string }> };
const change = (remove: boolean) => (request: NextRequest, { params }: Context) =>
  write(request, async (session, now) => {
    const { id, entryId } = await params;
    return changeEntry(session, id, entryId, await readBody(request), now, remove);
  });

export const PATCH = change(false);
export const DELETE = change(true);
