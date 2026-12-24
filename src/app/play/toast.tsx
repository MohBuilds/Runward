"use client";

import { useEffect, useState } from "react";
import { useAccount } from "./account-chip";

const key = "whorunshere.flash";

/** Call just before a full page load, so the next page can say what happened. */
export function flash(kind: "in" | "out" | "clear") {
  try {
    if (kind === "clear") sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, kind);
  } catch {}
}

/** "Signed in as…" or "Signed out", once, after the reload that followed. */
export function Toast() {
  const account = useAccount();
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (account === undefined) return;
    let kind: string | null = null;
    try { kind = sessionStorage.getItem(key); } catch {}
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
