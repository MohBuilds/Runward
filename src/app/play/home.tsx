"use client";

import { useHomeWalk } from "./home-walk";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LeagueSummary } from "@/server/league/service";
import { uploadAvatar } from "./avatar";
import { api, requestId, track } from "./client";
import { InviteView } from "./invite-view";
import { Mark } from "./mark";
import { emptyDraft, playsAreas, SetupForm } from "./setup-form";
import { Shell } from "./shell";

const inviteKey = "whorunshere.invite";
const nameKey = "whorunshere.invitee";

/** The token arrives in the URL fragment, which browsers never send to a server. */
function readInvite() {
  const match = location.hash.match(/^#join=([A-Za-z0-9_-]{20,})(?:&name=([^&]*))?$/);
  if (match) {
    sessionStorage.setItem(inviteKey, match[1]);
    // The name the captain typed when sending this link, offered as the nickname.
    try { sessionStorage.setItem(nameKey, decodeURIComponent(match[2] ?? "").slice(0, 24)); } catch {}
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
    const start = setTimeout(() => {
      setInvite(readInvite()); setStarting(location.hash === "#start"); connect();
      const name = sessionStorage.getItem(nameKey);
      if (name) setDraft(old => old.nickname ? old : { ...old, nickname: name });
    });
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
      const fields = { name, nickname, gpsOnly, consent, ...(playsAreas(draft) ? { areas: "lagos" } : { places: places.map(p => ({ ...p, label: p.label.trim() })) }) };
      // Same details keep the same ID, so a retry cannot create a second league.
      const body = JSON.stringify(fields);
      if (sent.current.body !== body) sent.current = { id: requestId(), body };
      result = await api("/leagues", "POST", { ...fields, requestId: sent.current.id });
      if (result.invite) sessionStorage.setItem(`whorunshere.link.${result.id}`, result.invite);
    }
    router.push(`/play/leagues/${result.id}`);
  }

  const problem = error && <p role="alert" className="rw-problem">{error} <button type="button" className="rw-link" onClick={connect}>Retry</button></p>;

  const walk = useHomeWalk(leagues !== null);
  if (walk.screen) return walk.screen;

  return <Shell>
    {invite === undefined ? <p role="status">Opening…</p> : invite ? <>
      <button type="button" className="rw-back" onClick={dropInvite}><span aria-hidden="true"/>Home</button>
      {problem}
      <InviteView token={invite} draft={draft} onChange={setDraft} onSubmit={submit} onDrop={dropInvite}/>
    </> : starting ? <section className="rw-form">
      <button type="button" className="rw-back" onClick={() => { history.replaceState(null, "", location.pathname + location.search); setStarting(false); }}><span aria-hidden="true"/>Home</button>
      <h1 ref={heading} tabIndex={-1}>Start a league</h1>
      {problem}
      <SetupForm joining={false} draft={draft} onChange={setDraft} onSubmit={submit}/>
    </section> : <>
      {problem}
      <div className="season-cover">
        <div className="season-intro">
          <p className="season-label">A walking &amp; running league for friends</p>
          <h1>Walk <em>anywhere.</em></h1>
          <p>Every walk goes on your profile. Pass through a league place and your distance counts there too.</p>
          {walk.button}
          <button type="button" className="rw-link" onClick={() => { track("start_clicked"); location.hash = "start"; }}>Start a league <span aria-hidden="true">→</span></button>
          <small>2–10 players · Free in your browser</small>
          {!!leagues?.length && <p><Link href="/leagues">Go to my leagues →</Link></p>}
        </div>
        <aside className="season-bib" aria-label="Season format">
          <div className="bib-top"><Mark size={32} dot="currentColor"/><strong>Season pass</strong></div>
          <div className="bib-distance"><strong>04</strong><span>weeks</span></div>
          <div className="bib-foot"><span>Three places to hold</span><b>One league</b></div>
        </aside>
      </div>
      <section className="season-guide" aria-labelledby="season-guide-title">
        <h2 id="season-guide-title">How a season unfolds</h2>
        <ol>
          <li><small>Before you head out</small><div><h3>Start your league.</h3><p>In Lagos you play for West, Mainland and Island; elsewhere choose three public spots. Send one invite link to the friends you want to challenge.</p></div></li>
          <li><small>On your next outing</small><div><h3>Take the long loop.</h3><p>Start a GPS outing. Every kilometre inside a spot counts at any pace. Go further there than anyone else this week and you take the lead.</p></div></li>
          <li><small>At the weekly close</small><div><h3>Hold your ground.</h3><p>Each place you hold earns a point. Share your takeover with the group. Whoever has the most points after four weeks wins.</p></div></li>
        </ol>
        <p className="rw-note">Your friends see your distances. Your route stays private.</p>
      </section>
    </>}
  </Shell>;
}
