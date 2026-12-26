"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { distanceTo, GPS, inside, metresBetween, zoneDistances, type Fix, type Zone } from "@/server/league/rules";
import { api, km, requestId } from "./client";
import { stepCounter } from "./steps";
import RealMap, { type MapZone } from "./real-map";

export type Saved = { personalOnly?: boolean; replayed: boolean; walked: number; saved: { place: number; metres: number; label?: string; league?: string }[]; takeovers: { place: string; passed: string[] }[] };
/** `motion` is set once this phone has sent a motion reading, so the step counts can be trusted. */
type Stored = { started: number; submissionId: string; fixes: Fix[]; motion?: boolean };

export function walkDistance(metres: number) {
  return metres < 1000 ? metres + " m" : km(metres) + " km";
}

function Pocket({ onExit, children }: { onExit: () => void; children: React.ReactNode }) {
  const timer = useRef<number | undefined>(undefined);
  const [holding, setHolding] = useState(false);
  function cancel() {
    window.clearTimeout(timer.current);
    setHolding(false);
  }
  function hold() {
    cancel();
    setHolding(true);
    timer.current = window.setTimeout(onExit, 1100);
  }
  useEffect(() => {
    document.addEventListener("visibilitychange", cancel);
    return () => {
      window.clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, []);
  return <div className="walk-pocket">
    {children}
    <button type="button" data-holding={holding} onPointerDown={event => {
      event.currentTarget.setPointerCapture(event.pointerId);
      hold();
    }} onPointerUp={cancel} onPointerCancel={cancel} onLostPointerCapture={cancel}
      onContextMenu={event => event.preventDefault()} onClick={event => { if (event.detail === 0) onExit(); }}>
      Hold to unlock
    </button>
  </div>;
}

const storeKey = (league: string) => `whorunshere.outing.${league}`;
/** An unfinished outing for this league, kept in this browser so a reload or a crash loses nothing. */
export function savedOuting(league: string): Stored | null {
  try { return JSON.parse(localStorage.getItem(storeKey(league)) ?? "null"); } catch { return null; }
}
export const canTrack = () => typeof navigator !== "undefined" && "geolocation" in navigator;

export const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s).padStart(2, "0")}`;
};

/**
 * A GPS outing, live. Readings stay in this browser until you finish; the server then measures
 * the distance inside each place's area itself. Your position and route are shown only to you.
 */
export function LiveOuting({ gpsOnly, league, zones, mapZones, week, colour, onSaved, onClose }: {
  gpsOnly: boolean; league: string; zones: (Zone & { label: string } | null)[]; mapZones: MapZone[]; week?: { season: number; week: number };
  colour: string; onSaved: (result: Saved, duration: number) => void; onClose: () => void;
}) {
  const [outing, setOuting] = useState<Stored>(() => savedOuting(league) ?? { started: Date.now(), submissionId: requestId(), fixes: [] });
  const [now, setNow] = useState(() => Date.now());
  const [problem, setProblem] = useState("");
  const [gap, setGap] = useState(() => outing.fixes.length > 0);
  const [pocket, setPocket] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<GeolocationPosition | null>(null);
  const [selected, setSelected] = useState(0);
  const [screenAwake, setScreenAwake] = useState(false);

  // Count steps from the motion sensor, so ground covered in a vehicle does not count.
  const steps = useRef(outing.fixes.at(-1)?.[4] ?? 0);
  useEffect(() => {
    const count = stepCounter();
    const before = steps.current;
    let heard = false;
    function move(event: DeviceMotionEvent) {
      const a = event.accelerationIncludingGravity;
      if (a?.x == null || a.y == null || a.z == null) return;
      steps.current = before + count(a.x, a.y, a.z, event.timeStamp);
      if (!heard) { heard = true; setOuting(o => ({ ...o, motion: true })); }
    }
    window.addEventListener("devicemotion", move);
    return () => window.removeEventListener("devicemotion", move);
  }, []);

  // Keep every reading, thinned: a new one when you have moved 3 m or 15 seconds have passed.
  useEffect(() => {
    const watch = navigator.geolocation.watchPosition(pos => {
      if (document.hidden) return;
      setLast(pos); setProblem("");
      setOuting(o => {
        const fix: Fix = [Math.round(pos.coords.latitude * 1e5), Math.round(pos.coords.longitude * 1e5), Math.max(0, Math.round((pos.timestamp - o.started) / 1000)), Math.round(pos.coords.accuracy), steps.current];
        const prev = o.fixes.at(-1);
        if (prev && (fix[2] < prev[2] || (fix[2] - prev[2] < 15 && metresBetween(prev[0] / 1e5, prev[1] / 1e5, fix[0] / 1e5, fix[1] / 1e5) < 3))) return o;
        if (o.fixes.length >= GPS.maxFixes || fix[2] > GPS.maxSeconds) return o;
        const next = { ...o, fixes: [...o.fixes, fix] };
        try { localStorage.setItem(storeKey(league), JSON.stringify(next)); } catch {}
        return next;
      });
    }, error => setProblem(error.code === error.PERMISSION_DENIED
      ? "Location is blocked for this site. Allow location in your browser settings to record this outing."
      : "Looking for a GPS signal. Go outside, away from tall buildings."), { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 });
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { navigator.geolocation.clearWatch(watch); clearInterval(tick); };
  }, [league]);

  // Keep the screen on: most phones stop sending GPS to a page once the screen goes off.
  useEffect(() => {
    let active = true;
    let lock: WakeLockSentinel | null = null;
    async function keepAwake() {
      if (!navigator.wakeLock || document.hidden) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (!active) { await next.release(); return; }
        lock = next;
        setScreenAwake(!next.released);
        next.addEventListener("release", () => {
          if (active && lock === next) setScreenAwake(false);
        }, { once: true });
      } catch { if (active) setScreenAwake(false); }
    }
    const start = setTimeout(keepAwake);
    const onVisible = () => { if (document.hidden) { setLast(null); setGap(true); } else { keepAwake(); setNow(Date.now()); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearTimeout(start);
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, []);
  // A phone that never reported movement has no step counts to send.
  const fixes = useMemo(() => outing.fixes.map(f => (outing.motion ? [f[0], f[1], f[2], f[3], f[4] ?? 0] : f.slice(0, 4)) as Fix), [outing.fixes, outing.motion]);
  const { metres, ridden, total: walked } = useMemo(() => zoneDistances(fixes, zones), [fixes, zones]);
  const total = metres.reduce((a, b) => a + b, 0);
  const seconds = Math.max(0, Math.round((now - outing.started) / 1000));
  const here = last && zones.findIndex(z => z && inside(z, last.coords.latitude, last.coords.longitude));
  const nearest = last && zones.map((z, i) => z ? { i, d: distanceTo(z, last.coords.latitude, last.coords.longitude) } : null)
    .filter(Boolean).sort((a, b) => a!.d - b!.d)[0];
  const accuracy = last ? Math.round(last.coords.accuracy) : null;
  const route = useMemo(() => outing.fixes.map(f => [f[0] / 1e5, f[1] / 1e5] as [number, number]), [outing.fixes]);

  async function finish() {
    if (outing.fixes.length < 2) { setProblem("Walk a little further with this screen open so GPS can measure your distance."); return; }
    setBusy(true); setProblem("");
    try {
      const result = await api<Saved>(league === "home" ? "/walks" : `/leagues/${league}/outings`, "POST", { submissionId: outing.submissionId, ...week, fixes });
      localStorage.removeItem(storeKey(league));
      onSaved(result, seconds);
    } catch (e) { setProblem(`${(e as Error).message} Your outing is kept on this phone; try again.`); setBusy(false); }
  }
  function discard() {
    if (!confirm("Discard this outing? Its distance will not count.")) return;
    localStorage.removeItem(storeKey(league));
    onClose();
  }

  const weak = accuracy === null || accuracy > GPS.maxAccuracy || now - (last?.timestamp ?? 0) > 30000;
  if (pocket) return <Pocket onExit={() => setPocket(false)}>
    <span>{weak ? "Finding GPS" : "Recording"} · {clock(seconds)}</span>
    <strong>{walkDistance(walked)}</strong>
    <span>{screenAwake ? "Pocket mode · Keep phone unlocked" : "Screen may sleep · Keep phone unlocked"}</span>
    {problem && <p role="alert">{problem}</p>}
  </Pocket>;

  return <section className="rw-outing" aria-labelledby="outing-title">
    <div className="rw-outing-stats">
      <div className="walk-header">
        <strong id="outing-title" role="status" data-ready={!weak}>{weak ? "Finding GPS" : "Recording"}</strong>
        <time>{clock(seconds)}</time>
      </div>
      <div className="walk-distance">
        <p>{!weak && here !== null && here >= 0 ? zones[here]!.label : "Your walk"}</p>
        <strong>{walked < 1000 ? walked : km(walked)} <small>{walked < 1000 ? "m" : "km"}</small></strong>
        <p>{league === "home" ? "Total distance" : walkDistance(total) + " in league places"}</p>
      </div>
      {!weak && !walked && <p className="rw-note">Keep walking. GPS needs about 10 m of clear movement to start measuring.</p>}
      {weak ? <p>Move into open space for a clearer signal.</p> : nearest && here === -1 && <p>{nearest.d > 10000 ? "Outside your league places. You can still track your full walk here." : zones[nearest.i]!.label + " is " + walkDistance(Math.round(nearest.d)) + " away. Scoring starts inside the area."}</p>}
      {gap && <p className="rw-target" role="status">GPS may have paused while the screen was hidden. Your earlier distance is included.</p>}
      <div className="walk-controls">
        <p>{screenAwake ? "Keeping your screen awake" : "Keep your phone unlocked"} · Stay on this screen</p>
        {problem && <p role="alert" className="rw-problem">{problem}</p>}
        <button type="button" className="rw-secondary" disabled={busy} onClick={() => { setPocket(true); window.scrollTo(0, 0); }}>Pocket mode</button>
        <button type="button" disabled={busy} onClick={finish}>{busy ? "Saving…" : "Finish"}</button>
      </div>
      <details onToggle={event => setShowMap(event.currentTarget.open)}>
        <summary>{league === "home" ? "Your route" : "Places and route"}</summary>
        <ul className="rw-outing-places">{zones.map((z, i) => z && <li key={i}><span>{z.label}</span><span>{walkDistance(metres[i])}</span></li>)}</ul>
        {showMap && <RealMap zones={mapZones} selected={selected} onSelect={setSelected} label="Map of your outing"
          me={last ? { lat: last.coords.latitude, lon: last.coords.longitude, accuracy: Math.min(last.coords.accuracy, 200) } : null}
          route={route} traceColour={colour}/>}
      </details>
      {!outing.motion && seconds > 10 && <p className="rw-target">{gpsOnly ? "Allow motion access to score in this league." : "Motion access is off. This walk will be marked unverified."}</p>}
      {ridden >= 100 && <p className="rw-note">{km(ridden)} km had no steps with it, so it does not count. Rides in traffic are left out.</p>}
      <button type="button" className="rw-link" disabled={busy} onClick={discard}>Discard walk</button>
    </div>
  </section>;
}
