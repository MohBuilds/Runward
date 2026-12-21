import { createNeonAuth } from "@neon/auth/next/server";
import { cookies } from "next/headers";

let auth: ReturnType<typeof createNeonAuth> | undefined;

/** Null when sign-in is not configured, so the game still runs for guests (and builds in CI). */
export function getAuth() {
  const baseUrl = process.env.NEON_AUTH_BASE_URL, secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!baseUrl || !secret) return null;
  return auth ??= createNeonAuth({ baseUrl, cookies: { secret } });
}

export async function signedInUser() {
  const auth = getAuth();
  // Guests have no auth cookie, so there is no reason to ask the auth server about them.
  if (!auth || !(await cookies()).getAll().some(c => c.name.includes("neon-auth"))) return null;
  const { data, error } = await auth.getSession();
  // Never quietly treat a signed-in player as a guest because the auth server was slow.
  if (error) throw new Error(`auth unavailable: ${error.message}`);
  return data?.user ?? null;
}
