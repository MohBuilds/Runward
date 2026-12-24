import { after, type NextRequest } from "next/server";
import { addOuting, AppError, pairRecorder, rateLimit, recorderCode, recorderSeat, recorderStart, unpairRecorder } from "@/server/league/service";
import { clientKey, handle, readBody, reply, write } from "@/server/league/http";
import { sendAlerts } from "@/server/push";

/** The league board asks for a pairing code for this seat. Browser only: same origin and a session. */
export function PUT(request: NextRequest) {
  return write(request, async (session, now) => {
    const { league } = await readBody(request);
    return recorderCode(session, typeof league === "string" ? league : "", now);
  });
}

/**
 * The phone recorder. It has no cookies: it pairs with a code, then sends its token.
 * Actions: pair, start (the week to save into), finish (the GPS readings), disconnect.
 */
export function POST(request: NextRequest) {
  return handle(async () => {
    const now = new Date();
    const body = await readBody(request, 256 * 1024);
    if (body.action === "pair") {
      await rateLimit(`recorder-pair:${clientKey(request)}`, 30, now);
      return reply(await pairRecorder(body.code, now));
    }
    const token = request.headers.get("authorization")?.match(/^Bearer ([\w-]{43})$/)?.[1];
    if (body.action === "disconnect") return reply(await unpairRecorder(token));
    const { session, league } = await recorderSeat(token, now);
    await rateLimit(`write:${session}`, 120, now);
    if (body.action === "start") return reply(await recorderStart(session, league, now));
    if (body.action !== "finish") throw new AppError(400, "invalid", "Unknown recorder action.");
    const { alerts, ...result } = await addOuting(session, league, body, now);
    after(() => sendAlerts(alerts));
    return reply(result);
  });
}
