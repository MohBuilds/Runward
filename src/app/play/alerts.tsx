"use client";

import { useEffect, useState } from "react";
import { api } from "./client";

type State = "checking" | "unsupported" | "install" | "off" | "on" | "blocked" | "unavailable";

function keyBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - base64.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

/** Turn push alerts on for this browser: when someone takes your place, and when a week is about to close. */
export function Alerts() {
  const [state, setState] = useState<State>("checking");
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const iphone = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const installed = matchMedia("(display-mode: standalone)").matches;
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const { push } = await api<{ push: string | null }>("/session", "POST", {}).catch(() => ({ push: null }));
      if (!live) return;
      setKey(push);
      if (!push) return setState("unavailable");
      if (!supported) return setState(iphone && !installed ? "install" : "unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const registration = await navigator.serviceWorker.getRegistration("/");
      const current = await registration?.pushManager.getSubscription();
      if (live) setState(current ? "on" : "off");
    })();
    return () => { live = false; };
  }, []);

  async function turnOn() {
    setBusy(true); setProblem("");
    try {
      if (await Notification.requestPermission() !== "granted") { setState("blocked"); return; }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key!) });
      await api("/push", "POST", { subscription: subscription.toJSON() });
      setState("on");
    } catch (e) { setProblem((e as Error).message || "Alerts could not be turned on in this browser."); }
    finally { setBusy(false); }
  }
  async function turnOff() {
    setBusy(true);
    try {
      const subscription = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
      if (subscription) { await api("/push", "DELETE", { endpoint: subscription.endpoint }).catch(() => {}); await subscription.unsubscribe(); }
      setState("off");
    } finally { setBusy(false); }
  }

  if (state === "checking" || state === "unavailable") return null;
  return <section className="rw-alerts" aria-labelledby="alerts-title">
    <h2 id="alerts-title">Alerts</h2>
    {state === "on" ? <>
      <p>On for this phone. We’ll tell you when someone takes your place and when a week has under a day left.</p>
      <button type="button" className="rw-link" disabled={busy} onClick={turnOff}>Turn alerts off</button>
    </> : state === "off" ? <>
      <p>Know the moment someone takes your place, and get a reminder the day before a week closes.</p>
      <button type="button" disabled={busy} onClick={turnOn}>{busy ? "One moment…" : "Turn on alerts"}</button>
    </> : state === "install" ? <p>On iPhone, alerts need the app on your Home Screen: tap Share, then <strong>Add to Home Screen</strong>, and open Who Runs Here from there.</p>
      : state === "blocked" ? <p>Alerts are blocked for this site. Allow notifications in your browser’s site settings to turn them on.</p>
      : <p>This browser can’t show alerts. Try Chrome on Android, or Safari from the Home Screen on iPhone.</p>}
    {problem && <p role="alert" className="rw-problem">{problem}</p>}
  </section>;
}
