"use client";

import Link from "next/link";
import { useAccount } from "./account-chip";

/** Guests only: their league lives in this browser until they sign in, so say so where it matters. */
export function SaveLeague({ league }: { league: string }) {
  const account = useAccount();
  if (account !== null) return null;
  return <p className="rw-guest-note">
    <strong>Saved in this browser only.</strong> Clear its data or switch phone and this league is gone.{" "}
    <Link href={`/account?next=${encodeURIComponent(`/play/leagues/${league}`)}`}>Sign in to keep it</Link>
  </p>;
}
