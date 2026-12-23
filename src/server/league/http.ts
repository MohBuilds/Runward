import { NextResponse, type NextRequest } from "next/server";
import { signedInUser } from "../auth.ts";
import { accountSession, AppError, findSession, rateLimit, SESSION_DAYS } from "./service.ts";

const COOKIE = "wrh_session";

export const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

export function setSession(response: NextResponse, token: string) {
  // Secure in every production build. Only `next dev` allows plain HTTP, for same-Wi-Fi testing.
  response.cookies.set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_DAYS * 86400 });
}

export const sessionToken = (request: NextRequest) => request.cookies.get(COOKIE)?.value;

export const clientKey = (request: NextRequest) =>
  request.headers.get("x-nf-client-connection-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

export function assertSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const hosts = [request.headers.get("host"), process.env.APP_ORIGIN && new URL(process.env.APP_ORIGIN).host];
  if (!origin || !URL.canParse(origin) || !hosts.includes(new URL(origin).host)) throw new AppError(403, "origin", "Request blocked.");
}

export async function readBody(request: NextRequest, limit = 4096): Promise<Record<string, unknown>> {
  const raw = await request.text();
  if (raw.length > limit) throw new AppError(413, "too_large", "Request too large.");
  try {
    const body: unknown = JSON.parse(raw || "{}");
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {}
  throw new AppError(400, "invalid", "Request could not be read.");
}

/** Who is playing: the signed-in account if there is one, otherwise this browser's guest session. */
export async function identify(request: NextRequest, now: Date) {
  const user = await signedInUser();
  return user ? accountSession(user.id, sessionToken(request), now) : findSession(sessionToken(request), now);
}

/** Shared error handling. Unexpected errors are logged without any request data. */
export async function handle(work: () => Promise<NextResponse>) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof AppError) return reply({ code: error.code, message: error.message }, error.status);
    if ((error as { code?: string }).code === "23505") return reply({ code: "conflict", message: "Someone else got there first. Refresh and try again." }, 409);
    console.error("play api error", (error as { code?: string }).code ?? "", (error as Error).message?.slice(0, 200));
    return reply({ code: "service", message: "The league service is unavailable. Your draft is kept; try again." }, 503);
  }
}

/** Every write: same origin, a live session, and a per-session rate limit. */
export function write(request: NextRequest, work: (session: string, now: Date) => Promise<unknown>) {
  return handle(async () => {
    assertSameOrigin(request);
    const now = new Date();
    const session = await identify(request, now);
    if (!session) throw new AppError(401, "no_session", "Your session ended. Reload the page.");
    await rateLimit(`write:${session}`, 120, now);
    return reply(await work(session, now));
  });
}
