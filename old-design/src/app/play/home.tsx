"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, requestId } from "./client";
import { Globe } from "./globe";
import { Mark } from "./mark";
import { emptyDraft, SetupForm } from "./setup-form";
import { Shell } from "./shell";

const inviteKey = "whorunshere.invite";
type League = { id: string; name: string };

/** Screens of the old demo, which used to live at "/". */
const legacyScreens = /^#(splash|signin|verify|forgot|sent|allow|ready|home|profile|settings|territory|running|paused|summary|boards|club|friends|create|challenges|alerts|privacy|history|run|empty|nogps|offline)\b/;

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
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const sent = useRef({ id: "", body: "" });
  const heading = useRef<HTMLHeadingElement>(null);

  const connect = useCallback(async () => {
    setError("");
    try {
      const session = await api<{ leagues: League[] }>("/session", "POST", {});
      setLeagues(session.leagues);
      setConnected(true);
    } catch (e) { setError((e as Error).message); }
  }, []);

  useEffect(() => {
    const toLegacy = () => legacyScreens.test(location.hash) && (location.replace(`/legacy${location.hash}`), true);
    if (toLegacy()) return;
    const start = setTimeout(() => { setInvite(readInvite()); connect(); });
    const onHash = () => { if (!toLegacy()) setInvite(readInvite()); };
    addEventListener("hashchange", onHash);
    return () => { clearTimeout(start); removeEventListener("hashchange", onHash); };
  }, [connect]);

  useEffect(() => { if (starting) heading.current?.focus(); }, [starting]);

  function dropInvite() { sessionStorage.removeItem(inviteKey); setInvite(null); }

  async function submit() {
    if (!connected) await api("/session", "POST", {});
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
          <p>Pick three places. Walk or run there. Whoever covers the most this week holds them.</p>
          <button type="button" onClick={() => setStarting(true)}>Start a league</button>
          <p className="rw-note">2 to 4 friends · 4 weeks · walkers count the same as runners</p>
        </div>
        <Globe/>
      </div>
      <section className="rw-how" aria-label="How it works">
        <div><Mark size={40} dot="#3a3f47"/><h2>Nobody holds it</h2><p>Name three places your group already knows: the stadium, the campus, your park.</p></div>
        <div><Mark size={40} dot="#5aa9ff"/><h2>Someone takes it</h2><p>They log the distance they covered there, and the place shows their colour.</p></div>
        <div><Mark size={40}/><h2>You take it back</h2><p>Go further than them before the week closes. Each place you hold is a point.</p></div>
      </section>
      <footer><a href="/legacy">Runward concept demo</a></footer>
    </>}
  </Shell>;
}
