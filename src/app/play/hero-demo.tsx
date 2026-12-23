"use client";

import { useState } from "react";
import { km, track } from "./client";
import { Mark } from "./mark";
import { seatColours } from "./seats";
import { cardState, nextStep, Ranking, situation, type Row } from "./standings";

const start = { you: 3400, friend: 4200 };
type Moment = "start" | "closer" | "took" | "lost";

/** One place, two friends, built from the real board parts. Nothing here is saved. */
export function HeroDemo() {
  const [metres, setMetres] = useState(start);
  const [moment, setMoment] = useState<Moment>("start");
  const [said, setSaid] = useState("");

  const rows: Row[] = [
    { id: "friend", name: "Your friend", metres: metres.friend, colour: seatColours[1] },
    { id: "you", name: "You", metres: metres.you, colour: seatColours[0] },
  ].sort((a, b) => b.metres - a.metres);
  const holder = metres.you > metres.friend ? "you" : metres.friend > metres.you ? "friend" : null;
  const dot = holder === "you" ? seatColours[0] : holder === "friend" ? seatColours[1] : "var(--unheld)";

  function log(who: "you" | "friend", add: number) {
    if (moment === "start") track("demo_played");
    const next = { ...metres, [who]: metres[who] + add };
    setMetres(next);
    const took = next.you > next.friend && metres.you <= metres.friend;
    const lost = next.friend > next.you && metres.friend <= metres.you;
    setMoment(took ? "took" : lost ? "lost" : "closer");
    setSaid(took ? `You take Freedom Park with ${km(next.you)} km.`
      : lost ? `Your friend ran ${km(add)} km and took it back.`
      : `${km(add)} km logged. ${km(next.friend - next.you)} km to go.`);
  }
  function reset() { setMetres(start); setMoment("start"); setSaid(""); }

  return <section className="rw-place rw-demo" data-state={cardState(rows, "you")} data-moment={moment} aria-labelledby="demo-place">
    <h2 id="demo-place"><Mark key={holder ?? "none"} size={34} dot={dot}/>Freedom Park</h2>
    <p className="rw-status">{holder === "you" ? "You hold this place" : holder === "friend" ? "Your friend holds this place" : "Tied for first"}</p>
    <Ranking rows={rows} me="you"/>
    <p className="rw-target">{moment === "took" ? <strong>You take Freedom Park!</strong> : <>{situation(rows, "you")} <strong>{nextStep(rows, "you")}</strong></>}</p>
    <div className="rw-actions">
      {holder === "you"
        ? <><button type="button" onClick={() => log("friend", 1200)}>Your friend runs 1.2 km</button><button type="button" className="rw-secondary" onClick={reset}>Start over</button></>
        : <><button type="button" onClick={() => log("you", 500)}>Log a 0.5 km walk</button><button type="button" className="rw-secondary" onClick={() => log("you", 1000)}>Log a 1 km run</button></>}
    </div>
    <p role="status" className="rw-notice rw-hidden">{said}</p>
    <p className="rw-note">An example to try. Nothing is saved.</p>
  </section>;
}
