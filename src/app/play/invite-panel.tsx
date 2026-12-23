"use client";

import { useRef, useState } from "react";
import { isLocalOnly, share, track } from "./client";

export function InvitePanel({ league, title, note, link, message, busy, onNewLink }: {
  league: string; title: string; note: string; link: string; message: string; busy: boolean; onNewLink: () => void;
}) {
  const [copied, setCopied] = useState("");
  const field = useRef<HTMLInputElement>(null);

  async function copy() {
    track("invite_copied", league);
    try { await navigator.clipboard.writeText(link); setCopied("Link copied."); return; }
    catch {}
    // The clipboard API needs HTTPS; this fallback also works on a same-Wi-Fi test.
    field.current?.select();
    setCopied(document.execCommand("copy") ? "Link copied." : "Press and hold the link to copy it.");
  }

  return <section className="rw-invite" aria-labelledby="invite-title">
    <h2 id="invite-title">{title}</h2>
    <p>{note}</p>
    {link ? <>
      {isLocalOnly(link) && <p className="rw-target">This link only works on this computer. Open the app through its network or public address to invite a phone.</p>}
      <div className="rw-actions">
        <button type="button" onClick={() => { track("invite_shared", league); share(message); }}>Share invite</button>
        <button type="button" className="rw-secondary" onClick={copy}>Copy link</button>
      </div>
      <input ref={field} readOnly value={link} aria-label="Invite link" onFocus={e => e.target.select()}/>
      <p role="status">{copied}</p>
      <button type="button" className="rw-link" onClick={onNewLink} disabled={busy}>Replace this link</button>
    </> : <button type="button" onClick={onNewLink} disabled={busy}>Create invite link</button>}
  </section>;
}
