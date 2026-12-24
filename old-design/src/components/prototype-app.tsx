"use client";

import { useEffect, useRef } from "react";
import { mountPrototype } from "@/features/prototype/mount";

/** Compatibility boundary while individual prototype screens become React features. */
export function PrototypeApp() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    return mountPrototype(root.current);
  }, []);

  return (
    <div ref={root} className="prototype-root">
      <div className="phone" id="phone">
        <div className="demo-notice">
          Runward concept · simulated GPS and sample clubs<br />
          Privacy controls are illustrative, not active protection.
        </div>
        <main id="app" aria-label="Runward">
          <h1>Runward</h1><p>Loading the running demo…</p>
        </main>
        <div className="toast" id="toast" role="status" />
        <nav className="nav hide" id="nav" aria-label="Main" />
        <noscript>This interactive demo needs JavaScript enabled.</noscript>
      </div>
    </div>
  );
}
