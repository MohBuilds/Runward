"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, requestId, track } from "./client";
import { InviteView } from "./invite-view";
import { Mark } from "./mark";
import { emptyDraft, SetupForm } from "./setup-form";
import { Shell } from "./shell";
import { StillMap } from "./still-map";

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
    const { name, nickname, places, gpsOnly, consent } = draft;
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
          <h1>Who runs your park<span>?</span></h1>
          <p>Pick three places with friends. Walk or run there with GPS on. Whoever covers the most distance at a place this week holds it.</p>
          <button type="button" onClick={() => { track("start_clicked"); setStarting(true); }}>Start a league</button>
          <p className="rw-note">2–4 friends · 4 weeks · Free in your browser</p>
        </div>
        <StillMap/>
      </div>
      <section className="rw-how" aria-label="How it works">
        <div><Mark size={40} dot="var(--unheld)"/><h2>Pick three places</h2><p>Parks, campuses, estates or a street loop you already use. Pin them on the map and invite your friends with one link.</p></div>
        <div><Mark size={40} dot="#2f86ea"/><h2>Walk or run there</h2><p>Start a GPS outing and move. Only distance inside a place’s area counts, and every kilometre counts the same at any pace.</p></div>
        <div><Mark size={40}/><h2>Hold it for a point</h2><p>Go further than the leader to take a place. Hold it when the week closes for a point. Most points after four weeks wins.</p></div>
      </section>
      <section className="rw-proof" aria-labelledby="proof-title">
        <div>
          <h2 id="proof-title">Take a place, tell the group</h2>
          <p>Every takeover makes a picture for your WhatsApp group or status. Your friends get an alert, and a reminder the day before each week closes.</p>
          <p className="rw-note">Nobody sees where you are. Your friends see distances, never your route.</p>
        </div>
        <div className="rw-card" role="img" aria-label="Example takeover picture: You hold Freedom Park. Walk or run further to take it back.">
          <Mark size={64} dot="#f45d1e"/>
          <strong className="rw-card-who">You hold</strong>
          <strong className="rw-card-place">Freedom Park</strong>
          <span>Walk or run further to take it back.</span>
          <small>Who Runs Here</small>
        </div>
      </section>
    </>}
  </Shell>;
}
