"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "./client";
import { Mark } from "./mark";
import { askMotion, clock, LiveOuting, savedOuting, walkDistance, type Saved } from "./outing";

export function useHomeWalk(ready: boolean) {
  const [active, setActive] = useState(false);
  const [resume, setResume] = useState(false);
  const [recap, setRecap] = useState<{ result: Saved; duration: number } | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setResume(!!savedOuting("home")));
    return () => clearTimeout(timer);
  }, []);

  async function start() {
    if (!navigator.geolocation) {
      window.alert("Open this site over HTTPS in a browser with location access.");
      return;
    }
    await askMotion();
    // A resumed walk was already counted when it began.
    if (!savedOuting("home")) track("home_walk_started");
    setActive(true);
    window.scrollTo(0, 0);
  }

  const button = <button type="button" className="home-start" disabled={!ready} onClick={start}>
    {resume ? "Resume walk" : ready ? "Start" : "Connecting…"}
  </button>;
  const screen = active ? <main className="rw walk-mode">
    <LiveOuting league="home" gpsOnly={false} zones={[]} mapZones={[]} colour="#ff7137"
      onClose={() => { setActive(false); setResume(false); }}
      onSaved={(result, duration) => {
        setActive(false);
        setResume(false);
        setRecap({ result, duration });
        window.scrollTo(0, 0);
      }}/>
  </main> : recap ? <main className="rw walk-mode">
    <div className="walk-recap">
      <Mark size={54}/>
      <p>Walk complete · {clock(recap.duration)}</p>
      <h1>{recap.result.takeovers.length ? "You took " + recap.result.takeovers[0].place + "!" : recap.result.walked ? "You got moving." : "Walk complete"}</h1>
      <strong>{walkDistance(recap.result.walked)}</strong>
      <p>Saved to your profile</p>
      {!!recap.result.saved.length && <ul>{recap.result.saved.map((entry, i) => <li key={i}>
        <span>{entry.label} · {entry.league}</span><b>+{walkDistance(entry.metres)}</b>
      </li>)}</ul>}
      <Link className="rw-button" href="/account">See my progress</Link>
      <button type="button" className="rw-link" onClick={() => setRecap(null)}>Done</button>
    </div>
  </main> : null;
  return { button, screen };
}
