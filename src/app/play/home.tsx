"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, requestId } from "./client";
import { HeroGlobe } from "./hero-globe";
import { Mark } from "./mark";
import { emptyDraft, SetupForm } from "./setup-form";
import { Shell } from "./shell";

const inviteKey = "whorunshere.invite";
type League = { id: string; name: string };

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
  const [leagues, setLeagues] = useState<League[]>([]);
  // undefined until the address has been read, so an invite never flashes the newcomer page.
  const [invite, setInvite] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const sent = useRef({ id: "", body: "" });
  const heading = useRef<HTMLHeadingElement>(null);

  const pending = useRef<Promise<void> | null>(null);
  // One session request at a time: two at once would give this browser two guest identities.
  const session = useCallback(() => pending.current ??= api<{ leagues: League[] }>("/session", "POST", {})
    .then(result => { setLeagues(result.leagues); })
    .catch(e => { pending.current = null; throw e; }), []);
  const connect = useCallback(async () => {
    setError("");
    try { await session(); }
    catch (e) { setError((e as Error).message); }
  }, [session]);

  useEffect(() => {
    const start = setTimeout(() => { setInvite(readInvite()); connect(); });
    const onHash = () => setInvite(readInvite());
    addEventListener("hashchange", onHash);
    return () => { clearTimeout(start); removeEventListener("hashchange", onHash); };
  }, [connect]);

  useEffect(() => { if (starting) heading.current?.focus(); }, [starting]);

  function dropInvite() { sessionStorage.removeItem(inviteKey); setInvite(null); }

  async function submit() {
    await session();
    let result: { id: string; invite?: string | null };
    const { name, nickname, places, consent } = draft;
    if (invite) {
      result = await api("/join", "POST", { token: invite, nickname, consent });
      sessionStorage.removeItem(inviteKey);
    } else {
      const fields = { name, nickname, places, consent };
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
    {invite === undefined ? <p role="status">Opening…</p> : invite ? <section className="rw-form">
      <h1>Join the league</h1>
      <p>A friend wants to take you on. Three places, four weeks, and every kilometre you walk or run counts the same.</p>
      {problem}
      <SetupForm joining draft={draft} onChange={setDraft} onSubmit={submit}/>
      <button type="button" className="rw-link" onClick={dropInvite}>Not joining? Start your own league</button>
    </section> : starting ? <section className="rw-form">
      <button type="button" className="rw-link" onClick={() => setStarting(false)}>← Back</button>
      <h1 ref={heading} tabIndex={-1}>Start a league</h1>
      {problem}
      <SetupForm joining={false} draft={draft} onChange={setDraft} onSubmit={submit}/>
    </section> : <>
      {leagues.length > 0 && <nav className="rw-open" aria-label="Your leagues">
        {leagues.map(l => <Link key={l.id} className="rw-button" href={`/play/leagues/${l.id}`}>Open {l.name}</Link>)}
      </nav>}
      {problem}
      <div className="rw-hero">
        <div>
          <h1>Who runs<br/>here<span>?</span></h1>
          <p>Turn your usual walks and runs into a league with friends. Pick three local places and see who holds each one by the end of the week.</p>
          <button type="button" onClick={() => setStarting(true)}>Start a league</button>
          <p className="rw-note">2–4 players · 4 weeks · Every kilometre counts equally</p>
        </div>
        <HeroGlobe/>
      </div>
      <section className="rw-how" aria-label="How it works">
        <div><Mark size={40} dot="var(--unheld)"/><h2>Pick your places</h2><p>Choose three public places you already visit. Invite a friend and your first week begins.</p></div>
        <div><Mark size={40} dot="#2f86ea"/><h2>Take the lead</h2><p>Log the distance you walk or run at a place. Cover the most there this week to take the lead.</p></div>
        <div><Mark size={40}/><h2>Hold it for a point</h2><p>Finish the week ahead at a place to earn one point. Ties earn none. The most points after four weeks wins.</p></div>
      </section>
      <section className="rw-close">
        <h2>Who would you play with?</h2>
        <p>Start in your browser and invite your group with one link.</p>
        <button type="button" onClick={() => { setStarting(true); scrollTo(0, 0); }}>Start a league</button>
      </section>
    </>}
  </Shell>;
}
