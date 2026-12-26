"use client";

import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void> };
let available: InstallEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    available = event as InstallEvent;
    window.dispatchEvent(new Event("install-ready"));
  });
}

export function InstallHint() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState("");
  useEffect(() => {
    const ready = () => setPrompt(available);
    const done = () => { available = null; setInstalled(true); };
    const timer = setTimeout(() => {
      ready();
      setPlatform(/iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios" : /Android/.test(navigator.userAgent) ? "android" : "");
    });
    window.addEventListener("install-ready", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("install-ready", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  if (installed) return null;
  if (prompt) return <button type="button" className="rw-link rw-install" onClick={() => {
    available = null;
    setPrompt(null);
    void prompt.prompt().catch(() => {});
  }}>Add to Home Screen</button>;
  return <details className="rw-install"><summary>Add to Home Screen</summary>
    {platform !== "android" && <p className="rw-note">In Safari on iPhone, tap Share → Add to Home Screen → Add.</p>}
    {platform !== "ios" && <p className="rw-note">In Chrome on Android, tap ⋮ → Add to Home screen → Install.</p>}
  </details>;
}
