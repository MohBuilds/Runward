import type { NextRequest } from "next/server";
import { identify, handle } from "@/server/league/http";
import { memberAvatar } from "@/server/league/service";

/** A league mate's photo. The address carries the photo's version, so it can be cached for a day. */
export function GET(request: NextRequest, { params }: { params: Promise<{ member: string }> }) {
  return handle(async () => {
    const player = await identify(request, new Date());
    const image = player ? await memberAvatar(player, (await params).member) : null;
    return image ? new Response(new Uint8Array(image), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" } }) as never
      : new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } }) as never;
  });
}
