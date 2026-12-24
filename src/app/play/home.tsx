"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LeagueSummary } from "@/server/league/service";
import { useAccount } from "./account-chip";
import { uploadAvatar } from "./avatar";
import { api, km, requestId, track } from "./client";
import { InviteView } from "./invite-view";
import { Mark } from "./mark";
import { emptyDraft, SetupForm } from "./setup-form";
import { Shell } from "./shell";

const inviteKey = "whorunshere.invite";

/** The token arrives in the URL fragment, which browsers never send to a server. */
function readInvite() {
  const match = location.hash.match(/^#join=([A-Za-z0-9_-]{20,})$/);
  if (match) {
    sessionStorage.setItem(inviteKey, match[1]);
    history.replaceState(null, "", location.pathname);
  }
  return sessionStorage.getItem(inviteKey);
}

export default function Home() {
  const router = useRouter();
  const [leagues, setLeagues] = useState<LeagueSummary[] | null>(null);
  // undefined until the address has been read, so an invite never flashes the newcomer page.
  const [invite, setInvite] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const account = useAccount();
  const sent = useRef({ id: "", body: "" });
  const heading = useRef<HTMLHeadingElement>(null);

  const pending = useRef<Promise<void> | null>(null);
  // One session request at a time: two at once would give this browser two guest identities.
  const session = useCallback(() => pending.current ??= api<{ leagues: LeagueSummary[]; origin: string | null }>("/session", "POST", {})
    .then(result => {
      sessionStorage.setItem("whorunshere.origin", result.origin || location.origin);
      setLeagues(result.leagues);
    })
    .catch(e => { pending.current = null; throw e; }), []);
  const connect = useCallback(async () => {
    setError("");
    try { await session(); }
    catch (e) { setError((e as Error).message); }
  }, [session]);

  useEffect(() => {
    const start = setTimeout(() => { setInvite(readInvite()); setStarting(location.hash === "#start"); connect(); });
    const onHash = () => { setInvite(readInvite()); setStarting(location.hash === "#start"); };
    addEventListener("hashchange", onHash);
    return () => { clearTimeout(start); removeEventListener("hashchange", onHash); };
  }, [connect]);

  useEffect(() => { if (starting) heading.current?.focus(); }, [starting]);

  function dropInvite() { sessionStorage.removeItem(inviteKey); setInvite(null); }

  async function submit() {
    await session();
    let result: { id: string; invite?: string | null };
    const { name, nickname, places, gpsOnly, consent, photo } = draft;
    // A photo that fails to save must not stop anyone joining; it can be added later in Settings.
    if (photo && consent) await uploadAvatar(photo).catch(() => {});
    if (invite) {
      result = await api("/join", "POST", { token: invite, nickname, consent });
      sessionStorage.removeItem(inviteKey);
    } else {
      const fields = { name, nickname, places: places.map(p => ({ ...p, label: p.label.trim() })), gpsOnly, consent };
      // Same details keep the same ID, so a retry cannot create a second league.
      const body = JSON.stringify(fields);
      if (sent.current.body !== body) sent.current = { id: requestId(), body };
      result = await api("/leagues", "POST", { ...fields, requestId: sent.current.id });
      if (result.invite) sessionStorage.setItem(`whorunshere.link.${result.id}`, result.invite);
    }
    router.push(`/play/leagues/${result.id}`);
  }

  const problem = error && <p role="alert" className="rw-problem">{error} <button type="button" className="rw-link" onClick={connect}>Retry</button></p>;

  return <Shell>
    {invite === undefined ? <p role="status">Opening…</p> : invite ? <>
      {problem}
      <InviteView token={invite} draft={draft} onChange={setDraft} onSubmit={submit} onDrop={dropInvite}/>
    </> : starting ? <section className="rw-form">
      <button type="button" className="rw-link" onClick={() => { history.replaceState(null, "", location.pathname + location.search); setStarting(false); }}>← Home</button>
      <h1 ref={heading} tabIndex={-1}>Start a league</h1>
      {problem}
      <SetupForm joining={false} draft={draft} onChange={setDraft} onSubmit={submit}/>
    </section> : <>
      {problem}
      {leagues === null && !error ? <p role="status" className="rw-note">Opening…</p> : leagues?.length ? <YourLeagues leagues={leagues} guest={account === null}/> : <>
      <div className="season-cover">
        <div className="season-intro">
          <p className="season-label">A walking &amp; running league for friends</p>
          <h1>Who runs<br/><em>your park?</em></h1>
          <p>Challenge your friends to claim three local spots. Walk or run the furthest at a place this week to hold it.</p>
          <button type="button" onClick={() => { track("start_clicked"); location.hash = "start"; }}>Start a league <span aria-hidden="true">→</span></button>
          <small>2–4 players · Free in your browser</small>
        </div>
        <aside className="season-bib" aria-label="Season format">
          <div className="bib-top"><Mark size={32} dot="currentColor"/><strong>Season pass</strong></div>
          <div className="bib-distance"><strong>04</strong><span>weeks</span></div>
          <div className="bib-foot"><span>Three local places</span><b>One league</b></div>
        </aside>
      </div>
      <section className="season-guide" aria-labelledby="season-guide-title">
        <h2 id="season-guide-title">How a season unfolds</h2>
        <ol>
          <li><small>Before you head out</small><div><h3>Pick your places.</h3><p>Choose three public spots you already visit. Send one invite link to the friends you want to challenge.</p></div></li>
          <li><small>On your next outing</small><div><h3>Take the long loop.</h3><p>Start a GPS outing. Every kilometre inside a spot counts at any pace. Go further there than anyone else this week and you take the lead.</p></div></li>
          <li><small>At the weekly close</small><div><h3>Hold the park.</h3><p>Each place you hold earns a point. Share your takeover with the group. Whoever has the most points after four weeks wins.</p></div></li>
        </ol>
        <p className="rw-note">Your friends see your distances. Your route stays private.</p>
      </section>
      </>}
    </>}
  </Shell>;
}

const stage = (l: LeagueSummary) => l.phase === "waiting" ? "Waiting for a friend" : l.phase === "finished" ? "Season over" : `Week ${l.week} of 4`;

/** A returning player starts from their leagues, not the pitch. */
function YourLeagues({ leagues, guest }: { leagues: LeagueSummary[]; guest: boolean }) {
  return <section className="rw-yours" aria-labelledby="yours-title">
    <p className="season-label">Welcome back</p>
    <h1 id="yours-title">Your <em>leagues</em></h1>
    <ul className="rw-league-cards">{leagues.map(l => <li key={l.id}>
      <Link href={`/play/leagues/${l.id}`}>
        <small>{stage(l)} · {l.players} {l.players === 1 ? "player" : "players"}</small>
        <strong>{l.name}</strong>
        <span>{l.phase === "waiting" ? "Invite a friend to start week 1" : `You hold ${l.holds} of ${l.places}`}{l.phase !== "finished" && ` · ${km(l.metres)} km ${l.phase === "waiting" ? "head start" : "this week"}`}</span>
        <b aria-hidden="true">→</b>
      </Link>
    </li>)}</ul>
    {guest && <p className="rw-guest-note"><strong>These leagues live in this browser only.</strong> <Link href="/account">Sign in</Link> to keep them on every phone and computer.</p>}
    <button type="button" className="rw-secondary" onClick={() => { track("start_clicked"); location.hash = "start"; }}>Start another league</button>
  </section>;
}
