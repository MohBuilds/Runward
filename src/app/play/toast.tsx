"use client";

import { useEffect, useState } from "react";
import { useAccount } from "./account-chip";
import { flash, flashKey } from "./flash";

/** "Signed in as…" or "Signed out", once, after the reload that followed. */
export function Toast() {
  const account = useAccount();
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (account === undefined) return;
    let kind: string | null = null;
    try { kind = sessionStorage.getItem(flashKey); } catch {}
    const text = kind === "in" && account ? `Signed in as ${account.name || account.email}` : kind === "out" && !account ? "Signed out. See you on the next loop." : "";
    if (!text) return;
    const show = setTimeout(() => { flash("clear"); setMessage(text); });
    return () => clearTimeout(show);
  }, [account]);

  useEffect(() => {
    if (!message) return;
    const hide = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(hide);
  }, [message]);

  return <div className="rw-toaster" role="status">{message && <p className="rw-toast">
    <span>{message}</span><button type="button" className="rw-link" onClick={() => setMessage("")} aria-label="Dismiss">✕</button>
  </p>}</div>;
}
