"use client";

import { useSyncExternalStore } from "react";

const root = () => document.documentElement;
function subscribe(change: () => void) {
  const watch = new MutationObserver(change);
  watch.observe(root(), { attributes: true, attributeFilter: ["data-theme"] });
  return () => watch.disconnect();
}

/** A sun and moon switch. Light unless the player chooses dark; the layout applies the choice before paint. */
export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, () => root().dataset.theme === "dark", () => false);
  function toggle() {
    root().dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("whorunshere.theme", root().dataset.theme!); } catch {}
  }
  return <button type="button" role="switch" aria-checked={dark} className="rw-theme" onClick={toggle} aria-label="Dark mode">
    <span className="rw-theme-knob" aria-hidden="true"/>
    <svg className="rw-sun" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>
    <svg className="rw-moon" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5a8.500 8.500 0 1 0 10.8 10.8z"/></svg>
  </button>;
}
