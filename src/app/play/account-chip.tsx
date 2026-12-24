"use client";

import { createAuthClient } from "@neon/auth/next";
import Link from "next/link";

const authClient = createAuthClient();

/** The signed-in player, null for a guest, undefined while still checking. */
export function useAccount() {
  const { data, isPending } = authClient.useSession();
  return isPending ? undefined : data?.user ?? null;
}

/** Who you are, in the header: "Sign in" for guests, your initial and first name once signed in. */
export function AccountChip() {
  const { data, isPending } = authClient.useSession();
  const user = data?.user;
  if (isPending) return <Link href="/account" className="rw-me" aria-busy="true">Account</Link>;
  if (!user) return <Link href="/account" className="rw-signin">Sign in</Link>;
  const first = (user.name || user.email).trim().split(/\s+/)[0];
  return <Link href="/account" className="rw-me" aria-label={`Your profile: ${user.name || user.email}`}>
    <span className="rw-avatar" aria-hidden="true">{first.slice(0, 1).toUpperCase()}</span><span className="rw-me-name">{first}</span>
  </Link>;
}
