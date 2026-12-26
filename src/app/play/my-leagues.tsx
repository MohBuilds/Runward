"use client";

import { useHomeWalk } from "./home-walk";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { LeagueSummary } from "@/server/league/service";
import { useAccount } from "./account-chip";
import { api, km } from "./client";
import { InstallHint } from "./install-hint";
import { Shell } from "./shell";

const stage = (l: LeagueSummary) => l.phase === "waiting" ? "Waiting for a friend" : l.phase === "finished" ? "Season over" : `Week ${l.week} of 4`;

/** Where a returning player starts: their leagues. The home page stays the introduction. */
export default function MyLeagues() {
  const [leagues, setLeagues] = useState<LeagueSummary[] | null>(null);
  const [error, setError] = useState("");
  const account = useAccount();

  const load = useCallback(() => {
    api<{ leagues: LeagueSummary[]; origin: string | null }>("/session", "POST", {}).then(result => {
      sessionStorage.setItem("whorunshere.origin", result.origin || location.origin);
      setLeagues(result.leagues); setError("");
    }, e => setError((e as Error).message));
  }, []);
  useEffect(() => { const start = setTimeout(load); return () => clearTimeout(start); }, [load]);

  const walk = useHomeWalk(leagues !== null);
  if (walk.screen) return walk.screen;

  return <Shell back={{ href: "/", label: "Home" }}>
    <section className="rw-yours" aria-labelledby="yours-title">
      <p className="season-label">Welcome back</p>
      <h1 id="yours-title">Your <em>leagues</em></h1>
      {error && <p role="alert" className="rw-problem">{error} <button type="button" className="rw-link" onClick={load}>Retry</button></p>}
      {walk.button}
      <p className="rw-note">Walk anywhere. Your league places score automatically.</p>
      {!leagues && !error && <p role="status" className="rw-note">Opening…</p>}
      {leagues && !leagues.length && <p>You are not in a league yet. Start one, or open an invite link a friend sent you.</p>}
      {!!leagues?.length && <ul className="rw-league-cards">{leagues.map(l => <li key={l.id}>
        <Link href={`/play/leagues/${l.id}`} transitionTypes={["nav-forward"]}>
          <small>{stage(l)} · {l.players} {l.players === 1 ? "player" : "players"}</small>
          <strong>{l.name}</strong>
          <span>{l.phase === "waiting" ? "Invite a friend to start week 1" : `You hold ${l.holds} of ${l.places}`}{l.phase !== "finished" && ` · ${km(l.metres)} km ${l.phase === "waiting" ? "head start" : "this week"}`}</span>
          <b aria-hidden="true">→</b>
        </Link>
      </li>)}</ul>}
      {!!leagues?.length && account === null && <p className="rw-guest-note"><strong>These leagues live in this browser only.</strong> <Link href="/account">Sign in</Link> to keep them on every phone and computer.</p>}
      {leagues && <Link className="rw-button" href="/#start">{leagues.length ? "Start another league" : "Start a league"}</Link>}
      <InstallHint/>
    </section>
  </Shell>;
}
