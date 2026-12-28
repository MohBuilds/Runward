"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { distanceTo, GPS, inside, metresBetween, zoneDistances, type Fix, type Zone } from "@/server/league/rules";
import { api, isApple, km, requestId } from "./client";
import { stepCounter } from "./steps";
import RealMap, { type MapZone } from "./real-map";

export type Saved = { personalOnly?: boolean; replayed: boolean; walked: number; saved: { place: number; metres: number; label?: string; league?: string }[]; takeovers: { place: string; passed: string[] }[] };
/**
 * `motion` is set once this phone has sent a motion reading, so the step counts can be trusted.
 * `paused` is set while the page was hidden or closed, until the next reading is kept and marked.
 */
type Stored = { started: number; submissionId: string; fixes: Fix[]; motion?: boolean; paused?: boolean };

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
/**
 * iPhone only shares motion, which the step count needs, if asked from a tap. Wait for the answer
 * before opening the walk, so its question and the location question never appear together.
 */
export async function askMotion() {
  try { await (window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission?.(); } catch {}
}
export const canTrack = () => typeof navigator !== "undefined" && "geolocation" in navigator;

export const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s).padStart(2, "0")}`;
};

/** What to do when the phone refuses location: the steps for this phone, and a way to ask again. */
function LocationHelp({ checking, onRetry }: { checking: boolean; onRetry: () => void }) {
  return <div className="walk-blocked">
    <h1 id="outing-title">Turn on location</h1>
    <p role="alert">Your phone is not sharing its location with this site, so nothing can be measured yet.</p>
    {isApple() ? <ol>
      <li>Open <b>Settings › Privacy &amp; Security › Location Services</b> and turn it on.</li>
      <li>In the same list, open <b>Safari Websites</b> (or the browser you use). Choose <b>While Using the App</b> and turn on <b>Precise Location</b>.</li>
      <li>Back here in Safari, tap the page menu in the address bar, then <b>Website Settings › Location › Allow</b>.</li>
    </ol> : <ol>
      <li>Turn on <b>Location</b> in your phone’s quick settings.</li>
      <li>Tap the icon beside the web address, then <b>Permissions › Location › Allow</b>.</li>
    </ol>}
    <button type="button" disabled={checking} onClick={onRetry}>{checking ? "Checking…" : "Try again"}</button>
    <p>Changed it and still blocked? <button type="button" className="rw-link" onClick={() => location.reload()}>Reload this page</button></p>
  </div>;
}

/**
 * A GPS outing, live. Readings stay in this browser until you finish; the server then measures
 * the distance inside each place's area itself. Your position and route are shown only to you.
 */
export function LiveOuting({ gpsOnly, league, zones, mapZones, week, colour, onSaved, onClose }: {
  gpsOnly: boolean; league: string; zones: (Zone & { label: string } | null)[]; mapZones: MapZone[]; week?: { season: number; week: number };
  colour: string; onSaved: (result: Saved, duration: number) => void; onClose: () => void;
}) {
  const [outing, setOuting] = useState<Stored>(() => {
    const saved = savedOuting(league);
    return saved ? { ...saved, paused: saved.fixes.length > 0 } : { started: Date.now(), submissionId: requestId(), fixes: [] };
  });
  const [now, setNow] = useState(() => Date.now());
  const [problem, setProblem] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [checking, setChecking] = useState(false);
  /** Goes up each time GPS has to be asked for again. */
  const [attempt, setAttempt] = useState(0);
  const [pocket, setPocket] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<GeolocationPosition | null>(null);
  const [selected, setSelected] = useState(0);
  const [screenAwake, setScreenAwake] = useState(false);
  const [stepsSeen, setStepsSeen] = useState(0);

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
  // The clock starts with the first reading good enough to measure from.
  useEffect(() => {
    let heard = Date.now(), refused = false;
    const begin = () => navigator.geolocation.watchPosition(pos => {
      if (document.hidden) return;
      heard = Date.now();
      setLast(pos); setBlocked(false); setChecking(false);
      setOuting(saved => {
        if (!saved.fixes.length && pos.coords.accuracy > GPS.maxAccuracy) return saved;
        const o = saved.fixes.length ? saved : { ...saved, started: pos.timestamp };
        const fix: Fix = [Math.round(pos.coords.latitude * 1e5), Math.round(pos.coords.longitude * 1e5), Math.max(0, Math.round((pos.timestamp - o.started) / 1000)), Math.round(pos.coords.accuracy), steps.current];
        const prev = o.fixes.at(-1);
        if (o.paused) fix.push(1);
        if (prev && !o.paused && fix[2] - prev[2] < 15 && metresBetween(prev[0] / 1e5, prev[1] / 1e5, fix[0] / 1e5, fix[1] / 1e5) < 3) return o;
        if (prev && fix[2] < prev[2]) return o;
        if (o.fixes.length >= GPS.maxFixes || fix[2] > GPS.maxSeconds) return o;
        const next = { ...o, paused: false, fixes: [...o.fixes, fix] };
        try { localStorage.setItem(storeKey(league), JSON.stringify(next)); } catch {}
        return next;
      });
    }, error => {
      setChecking(false);
      if (error.code === error.PERMISSION_DENIED) { refused = true; setBlocked(true); setLast(null); }
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 });
    let watch = begin();
    const tick = setInterval(() => {
      setNow(Date.now()); setStepsSeen(steps.current);
      // Phones sometimes drop GPS without saying so: after 45 silent seconds, ask for it again.
      if (refused || document.hidden || Date.now() - heard < 45_000) return;
      heard = Date.now();
      navigator.geolocation.clearWatch(watch);
      watch = begin();
    }, 1000);
    return () => { navigator.geolocation.clearWatch(watch); clearInterval(tick); };
  }, [league, attempt]);

  // A refusal ends the browser's GPS watch for good, so ask again as soon as the setting changes.
  useEffect(() => {
    if (!blocked) return;
    let status: PermissionStatus | undefined;
    let gone = false;
    const changed = () => { if (status?.state !== "denied") setAttempt(n => n + 1); };
    navigator.permissions?.query({ name: "geolocation" }).then(s => {
      if (gone) return;
      status = s;
      s.addEventListener("change", changed);
    }).catch(() => {});
    return () => { gone = true; status?.removeEventListener("change", changed); };
  }, [blocked]);

  // Keep the screen on: most phones stop sending GPS to a page once the screen goes off.
  useEffect(() => {
    let active = true;
    let lock: WakeLockSentinel | null = null;
    async function keepAwake() {
      if (!navigator.wakeLock || document.hidden || (lock && !lock.released)) return;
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
    const onVisible = () => {
      if (document.hidden) { setLast(null); setOuting(o => o.fixes.length ? { ...o, paused: true } : o); return; }
      // GPS often does not come back by itself.
      keepAwake(); setNow(Date.now()); setAttempt(n => n + 1);
    };
    // A phone may refuse to stay awake until it is touched, or give up later: any tap asks again.
    document.addEventListener("click", keepAwake);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearTimeout(start);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("click", keepAwake);
      lock?.release().catch(() => {});
    };
  }, []);
  // A phone that never reported movement has no step counts to send.
  const fixes = useMemo(() => outing.fixes.map(f => (outing.motion ? [f[0], f[1], f[2], f[3], f[4] ?? 0, ...(f[5] ? [1] : [])] : f.slice(0, 4)) as Fix), [outing.fixes, outing.motion]);
  const { metres, ridden, total: walked } = useMemo(() => zoneDistances(fixes, zones), [fixes, zones]);
  const total = metres.reduce((a, b) => a + b, 0);
  const started = outing.fixes.length > 0;
  const seconds = started ? Math.max(0, Math.round((now - outing.started) / 1000)) : 0;
  const here = last && zones.findIndex(z => z && inside(z, last.coords.latitude, last.coords.longitude));
  const nearest = last && zones.map((z, i) => z ? { i, d: distanceTo(z, last.coords.latitude, last.coords.longitude) } : null)
    .filter(Boolean).sort((a, b) => a!.d - b!.d)[0];
  const accuracy = last ? Math.round(last.coords.accuracy) : null;
  const route = useMemo(() => outing.fixes.map(f => [f[0] / 1e5, f[1] / 1e5] as [number, number]), [outing.fixes]);
  const me = useMemo(() => last ? { lat: last.coords.latitude, lon: last.coords.longitude, accuracy: Math.min(last.coords.accuracy, 200) } : null, [last]);

  function retry() { setChecking(true); setAttempt(n => n + 1); }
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
    if (started && !confirm("Discard this outing? Its distance will not count.")) return;
    localStorage.removeItem(storeKey(league));
    onClose();
  }

  const silent = !last || now - last.timestamp > 30000;
  const weak = silent || accuracy! > GPS.maxAccuracy;
  const status = blocked ? "Location is off" : !weak ? "Recording" : !started ? "Finding GPS" : silent ? "Paused" : "Weak GPS";
  // Steps move within seconds, distance only after about 10 m: until then steps are the big number, so a new walk looks alive.
  const stepsNow = outing.motion && started ? Math.max(0, stepsSeen - (outing.fixes[0][4] ?? 0)) : 0;
  const [big, unit] = !walked && stepsNow ? [stepsNow, "steps"] : walked < 1000 ? [walked, "m"] : [km(walked), "km"];
  const live = !started ? "" : !walked ? (stepsNow ? "Counting. Distance shows after about 10 m." : "Start walking. Distance shows after about 10 m.")
    : [stepsNow && `${stepsNow.toLocaleString("en")} steps`, !weak && `GPS within ${accuracy} m`].filter(Boolean).join(" · ");
  // One line saying why distance is not moving, the same on both screens.
  const why = blocked ? "Location is off, so nothing is being measured."
    : accuracy !== null && accuracy > 500 ? "Your phone is only sharing a rough location. Turn on Precise Location for your browser in Settings."
    : !weak ? "" : !started ? "Move into open space. Your walk starts when GPS finds you."
    : silent ? "Not measuring right now. Keep this screen on while GPS comes back." : "GPS is weak here, so distance is paused. Move into open space.";
  // Say so for two minutes after coming back, then get out of the way.
  const missed = outing.fixes.some(f => f[5] && seconds - f[2] < 120) && "Recording paused while your screen was off or you left this page. A short missed stretch is added in a straight line once you walk on.";
  const noSteps = ridden >= 100 && `${km(ridden)} km had no steps with it, so it does not count. Rides in traffic are left out.`;
  if (pocket) return <Pocket onExit={() => setPocket(false)}>
    <span className="walk-status" role="status" data-ready={!weak}>{status} · {clock(seconds)}</span>
    <strong>{big} {unit}</strong>
    {!weak && live && <span>{live}</span>}
    <span>{screenAwake ? "Pocket mode · Don’t lock your phone" : "Your screen may turn off, which pauses the walk"}</span>
    {(why || missed || noSteps) && <p className="walk-why">{why || missed || noSteps}</p>}
    {problem && <p role="alert">{problem}</p>}
  </Pocket>;

  if (blocked && !started) return <section className="rw-outing" aria-labelledby="outing-title">
    <LocationHelp checking={checking} onRetry={retry}/>
    <button type="button" className="rw-link" onClick={discard}>Cancel</button>
  </section>;

  return <section className="rw-outing" aria-labelledby="outing-title">
    <div className="rw-outing-stats">
      <div className="walk-header">
        <strong id="outing-title" role="status" data-ready={!weak}>{status}</strong>
        <time>{clock(seconds)}</time>
      </div>
      <div className="walk-distance">
        <p>{!weak && here !== null && here >= 0 ? zones[here]!.label : "Your walk"}</p>
        <strong>{big} <small>{unit}</small></strong>
        {live && <p className="walk-live">{live}</p>}
        {unit !== "steps" && <p>{league === "home" ? "Total distance" : walkDistance(total) + " in league places"}</p>}
      </div>
      {why ? <p className="walk-why">{why} {blocked && <button type="button" className="rw-link" disabled={checking} onClick={retry}>{checking ? "Checking…" : "Try again"}</button>}</p> : nearest && here === -1 && <p>{nearest.d > 10000 ? "Outside your league places. You can still track your full walk here." : zones[nearest.i]!.label + " is " + walkDistance(Math.round(nearest.d)) + " away. Scoring starts inside the area."}</p>}
      {missed && <p className="rw-target" role="status">{missed}</p>}
      <div className="walk-controls">
        <p>{screenAwake ? "Keeping your screen awake." : "Keep your screen on."} Locking your phone or switching apps pauses the walk.</p>
        {problem && <p role="alert" className="rw-problem">{problem}</p>}
        <button type="button" className="rw-secondary" disabled={busy} onClick={() => { setPocket(true); window.scrollTo(0, 0); }}>Pocket mode</button>
        <button type="button" disabled={busy || !started} onClick={finish}>{busy ? "Saving…" : "Finish"}</button>
      </div>
      <details open={showMap} onToggle={event => setShowMap(event.currentTarget.open)}>
        <summary>{league === "home" ? "Your route" : "Places and route"}</summary>
        <ul className="rw-outing-places">{zones.map((z, i) => z && <li key={i}><span>{z.label}</span><span>{walkDistance(metres[i])}</span></li>)}</ul>
        {showMap && !me && !route.length && !mapZones.length ? <p className="rw-note">Your route appears here once GPS finds you.</p> : showMap && <RealMap zones={mapZones} selected={selected} onSelect={setSelected} label="Map of your outing"
          me={me}
          route={route} traceColour={colour}/>}
      </details>
      {started && !outing.motion && seconds > 10 && <p className="rw-target">{gpsOnly ? "Allow motion access to score in this league." : "Motion access is off. This walk will be marked unverified."}</p>}
      {noSteps && <p className="rw-note">{noSteps}</p>}
      <button type="button" className="rw-link" disabled={busy} onClick={discard}>{started ? "Discard walk" : "Cancel"}</button>
    </div>
  </section>;
}
