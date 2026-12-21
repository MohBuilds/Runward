import { NextResponse, type NextRequest } from "next/server";
import { getAuth } from "@/server/auth";

/** Completes the Google sign-in redirect: Neon Auth swaps the one-time code for a session cookie here. */
export default function proxy(request: NextRequest) {
  const auth = getAuth();
  return auth ? auth.middleware({ loginUrl: "/account/sign-in", publicRoutes: ["/account"] })(request) : NextResponse.next();
}

export const config = { matcher: ["/account"] };
