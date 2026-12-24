"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { distanceTo, GPS, inside, metresBetween, zoneDistances, type Fix, type Zone } from "@/server/league/rules";
import { api, km, requestId } from "./client";
import { stepCounter } from "./steps";
import RealMap, { type MapZone } from "./real-map";

type Saved = { replayed: boolean; walked: number; saved: { place: number; metres: number }[]; takeovers: { place: string; passed: string[] }[] };
/** `motion` is set once this phone has sent a motion reading, so the step counts can be trusted. */
type Stored = { started: number; submissionId: string; fixes: Fix[]; motion?: boolean };

const storeKey = (league: string) => `whorunshere.outing.${league}`;
/** An unfinished outing for this league, kept in this browser so a reload or a crash loses nothing. */
export function savedOuting(league: string): Stored | null {
  try { return JSON.parse(localStorage.getItem(storeKey(league)) ?? "null"); } catch { return null; }
}
export const canTrack = () => typeof navigator !== "undefined" && "geolocation" in navigator;

const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s).padStart(2, "0")}`;
};

/**
 * A GPS outing, live. Readings stay in this browser until you finish; the server then measures
 * the distance inside each place's area itself. Your position and route are shown only to you.
 */
export function LiveOuting({ league, zones, mapZones, week, colour, onSaved, onClose }: {
  league: string; zones: (Zone & { label: string } | null)[]; mapZones: MapZone[]; week: { season: number; week: number };
  colour: string; onSaved: (result: Saved) => void; onClose: () => void;
}) {
  const [outing, setOuting] = useState<Stored>(() => savedOuting(league) ?? { started: Date.now(), submissionId: requestId(), fixes: [] });
  const [now, setNow] = useState(() => Date.now());
  const [problem, setProblem] = useState("");
  const [gap, setGap] = useState(false);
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
    const onVisible = () => { if (!document.hidden) { keepAwake(); setGap(true); } };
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
      const result = await api<Saved>(`/leagues/${league}/outings`, "POST", { submissionId: outing.submissionId, ...week, fixes });
      localStorage.removeItem(storeKey(league));
      onSaved(result);
    } catch (e) { setProblem(`${(e as Error).message} Your outing is kept on this phone; try again.`); setBusy(false); }
  }
  function discard() {
    if (!confirm("Discard this outing? Its distance will not count.")) return;
    localStorage.removeItem(storeKey(league));
    onClose();
  }

  return <section className="rw-outing" aria-labelledby="outing-title">
    <div className="rw-outing-stats">
      <p className="rw-league-name" id="outing-title">GPS outing · {clock(seconds)}</p>
      <p className="rw-outing-total" aria-live="polite"><strong>{km(total)}</strong> km inside your places</p>
      <p><strong>{km(walked)} km</strong> walked in all, anywhere. Only distance inside your places scores.</p>
      <p className={accuracy !== null && accuracy > GPS.maxAccuracy ? "rw-target" : "rw-note"}>
        {accuracy === null ? "Waiting for GPS…" : accuracy > GPS.maxAccuracy ? `Weak GPS signal (±${accuracy} m). Readings count again once it is under ±${GPS.maxAccuracy} m.` : `GPS ±${accuracy} m`}
      </p>
      <p>{here !== null && here >= 0 ? <>You’re inside <strong>{zones[here]!.label}</strong>. Every metre here counts.</>
        : nearest ? <>Distance counts only inside your places. <strong>{zones[nearest.i]!.label}</strong> is {km(Math.max(0, Math.round(nearest.d)))} km away.</> : null}</p>
      <ul className="rw-outing-places">{zones.map((z, i) => z && <li key={i}><span>{z.label}</span><span>{km(metres[i])} km</span></li>)}</ul>
      {!outing.motion && seconds > 10 && <p className="rw-target">This phone is not sharing motion, so this outing will be saved as unverified. Allow motion access to have it count as GPS.</p>}
      {ridden >= 100 && <p className="rw-note">{km(ridden)} km had no steps with it, so it does not count. Rides in traffic are left out.</p>}
      {gap && <p className="rw-note">You left this screen for a while. Distance from when GPS was off is counted as a straight line, or not at all.</p>}
      {problem && <p role="alert" className="rw-problem">{problem}</p>}
      <div className="rw-actions">
        <button type="button" disabled={busy} onClick={finish}>{busy ? "Saving…" : "Finish and save"}</button>
        <button type="button" className="rw-secondary" disabled={busy} onClick={discard}>Discard</button>
      </div>
      <p className="rw-note">{screenAwake ? "Keeping your screen awake." : "Keep your phone unlocked."} Leave this outing open while you move. Locking your phone or switching apps can interrupt GPS.</p>
    </div>
    <RealMap zones={mapZones} selected={selected} onSelect={setSelected} label="Map of your outing"
      me={last ? { lat: last.coords.latitude, lon: last.coords.longitude, accuracy: Math.min(last.coords.accuracy, 200) } : null}
      route={route} traceColour={colour}/>
  </section>;
}
