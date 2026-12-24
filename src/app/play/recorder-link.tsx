"use client";

import { useState } from "react";
import { api } from "./client";

/** Where players get the phone recorder (a TestFlight, Play or APK link). Unset: the recorder is not offered. */
const download = process.env.NEXT_PUBLIC_RECORDER_URL;

/**
 * Record with the phone locked: the native recorder keeps GPS going in your pocket.
 * One tap pairs it with this seat; on a computer, the code can be typed into the app instead.
 */
export function RecorderLink({ league }: { league: string }) {
  const [pair, setPair] = useState<{ code: string; link: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!download) return null;

  async function connect() {
    setBusy(true);
    setError("");
    try {
      const { code } = await api<{ code: string }>("/recorder", "PUT", { league });
      const link = `whorunshere://pair?${new URLSearchParams({ code, origin: location.origin })}`;
      setPair({ code, link });
      location.href = link;
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return <details className="rw-recorder">
    <summary>Record with your phone locked <span>phone app</span></summary>
    <p className="rw-note">The browser stops GPS when your screen locks. The Who Runs Here recorder keeps going in your pocket and saves to this board, measured the same way.</p>
    <ol className="rw-recorder-steps">
      <li><span>1</span><a href={download} target="_blank" rel="noreferrer">Install the recorder</a></li>
      <li><span>2</span><button type="button" className="rw-secondary" disabled={busy} onClick={connect}>{busy ? "Connecting…" : "Connect it to this league"}</button></li>
    </ol>
    {pair && <p role="status" className="rw-note">If the app did not open, enter <strong className="rw-code">{pair.code}</strong> in it within 10 minutes. <a href={pair.link}>Open the recorder</a></p>}
    {error && <p role="alert" className="rw-problem">{error}</p>}
  </details>;
}
