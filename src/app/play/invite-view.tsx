"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { invitePreview } from "@/server/league/service";
import { api, ApiError, km } from "./client";
import { Mark } from "./mark";
import { areaByKey } from "./areas";
import { maxPlayers, seatColour } from "./seats";
import { SetupForm, type Draft } from "./setup-form";
import RealMap from "./real-map";

type Preview = Awaited<ReturnType<typeof invitePreview>>;

const initials = (name: string) => name.slice(0, 2).toUpperCase();
const day = (iso: string) => new Date(iso).toLocaleString([], { weekday: "long", hour: "numeric", minute: "2-digit" });

/** What a friend sees when they open an invite link: who asked, which league, and the three places at stake. */
export function InviteView({ token, draft, onChange, onSubmit, onDrop }: {
  token: string; draft: Draft; onChange: (draft: Draft) => void; onSubmit: () => Promise<void>; onDrop: () => void;
}) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [selected, setSelected] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    api<Preview>("/join/preview", "POST", { token }).then(p => { if (live) { setPreview(p); setError(null); } }, e => { if (live) setError(e as ApiError); });
    return () => { live = false; };
  }, [token, attempt]);

  const startOwn = <button type="button" className="rw-link" onClick={onDrop}>Start your own league instead</button>;

  if (error) return <section className="rw-form rw-invitation">
    <Mark size={56} dot="var(--unheld)"/>
    <h1>{error.code === "invite_closed" ? "This invite has run out" : "We couldn’t open this invite"}</h1>
    <p className="rw-lede">{error.message}</p>
    {error.code !== "invite_closed" && <button type="button" onClick={() => setAttempt(n => n + 1)}>Try again</button>}
    <p>{startOwn}</p>
  </section>;

  if (!preview) return <section className="rw-form rw-invitation" aria-busy="true"><p role="status">Opening your invitation…</p></section>;

  if (preview.member) return <section className="rw-form rw-invitation">
    <Mark size={56}/>
    <h1>You’re already in {preview.name}</h1>
    <p className="rw-lede">This browser already has a seat in this league.</p>
    <Link className="rw-button" href={`/play/leagues/${preview.member}`}>Open the board</Link>
  </section>;

  const captainSeat = preview.players.find(p => p.nickname === preview.captain)?.seat ?? 1;
  const spots = maxPlayers - preview.players.length;
  const pins = preview.places.map(p => ({
    idx: p.idx, label: p.label, lat: p.lat, lon: p.lon, radius: p.radius, polygon: areaByKey(p.area)?.polygon, colour: seatColour(p.seat), initials: p.holder ? initials(p.holder) : "?",
    status: p.holder ? `${p.holder} holds it with ${km(p.metres)} km` : "nobody holds it yet",
  }));

  return <div className="rw-invitation rw-invite-grid">
    <div>
      <p className="rw-invited-by"><Mark size={28} dot={seatColour(captainSeat)}/>{preview.captain ? `${preview.captain} invited you` : "You’re invited"}</p>
      <h1>Join {preview.name}</h1>
      <p className="rw-lede">{preview.open
        ? preview.week
          ? `Week ${preview.week} of 4 is under way. Join before ${day(preview.joinBy!)} to play this season.`
          : preview.places.some(p => p.holder) ? `${preview.captain ?? "Your captain"} already has a head start. Three places, four weeks: the first week starts the moment you join.` : "Three places, four weeks. The first week starts the moment you join."
        : preview.reason}</p>
      {preview.gpsOnly && <p className="rw-note">GPS only: distance counts when you walk or run with the app open.</p>}

      <ul className="rw-players" aria-label="Players">
        {preview.players.map(p => <li key={p.seat}><i style={{ background: seatColour(p.seat) }}/>{p.nickname}</li>)}
        {preview.open && spots > 0 && <li className="rw-seat-free">{spots === 1 ? "1 seat left" : `${spots} seats left`}</li>}
      </ul>

      <h2>The places at stake</h2>
      <ol className="rw-stakes">{preview.places.map(p => <li key={p.idx} data-selected={p.idx === selected || undefined}>
        <button type="button" aria-pressed={p.idx === selected} onClick={() => setSelected(p.idx)}>
          <Mark size={30} dot={seatColour(p.seat)}/>
          <span><strong>{p.label}</strong><small>{p.holder ? `${p.holder} holds it · ${km(p.metres)} km ${preview.week ? "this week" : "head start"}` : preview.week ? "Nobody holds it yet" : "Up for grabs"}</small></span>
        </button>
      </li>)}</ol>

      {preview.open ? <section className="rw-joinform" aria-labelledby="join-title">
        <h2 id="join-title">Take your seat</h2>
        <SetupForm joining draft={draft} onChange={onChange} onSubmit={onSubmit} submitLabel={`Join ${preview.name}`}/>
      </section> : <p>{startOwn}</p>}
      {preview.open && <p>{startOwn}</p>}
    </div>
    <div className="rw-invite-map">
      <RealMap zones={pins} selected={selected} onSelect={setSelected}/>
      <p className="rw-note">Walk or run inside the shaded areas with GPS on. Every kilometre counts the same.</p>
    </div>
  </div>;
}
