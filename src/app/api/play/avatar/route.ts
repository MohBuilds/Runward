import type { NextRequest } from "next/server";
import { identify, handle, readBody, write } from "@/server/league/http";
import { ownAvatar, removeAvatar, setAvatar } from "@/server/league/service";

/** Your own photo. */
export function GET(request: NextRequest) {
  return handle(async () => {
    const player = await identify(request, new Date());
    const image = player ? await ownAvatar(player) : null;
    return image ? new Response(new Uint8Array(image), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-cache" } }) as never
      : new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } }) as never;
  });
}

export function PUT(request: NextRequest) {
  return write(request, async (session, now) => setAvatar(session, (await readBody(request, 200_000)).image, now));
}

export function DELETE(request: NextRequest) {
  return write(request, async session => removeAvatar(session));
}
