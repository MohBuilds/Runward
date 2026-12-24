"use client";

import { useRef, useState } from "react";
import { isLocalOnly, share, track } from "./client";

/** Add people: a link to send. A name, when given, is filled in for them when they open it. */
export function InvitePanel({ league, title, note, link, message, busy, onNewLink }: {
  league: string; title: string; note: string; link: string; message: string; busy: boolean; onNewLink: () => void;
}) {
  const [copied, setCopied] = useState("");
  const [name, setName] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const theirs = link && name.trim() ? `${link}&name=${encodeURIComponent(name.trim())}` : link;

  async function copy() {
    track("invite_copied", league);
    try { await navigator.clipboard.writeText(theirs); setCopied("Link copied."); return; }
    catch {}
    // The clipboard API needs HTTPS; this fallback also works on a same-Wi-Fi test.
    field.current?.select();
    setCopied(document.execCommand("copy") ? "Link copied." : "Press and hold the link to copy it.");
  }

  return <section className="rw-invite" id="add" aria-labelledby="invite-title">
    <h2 id="invite-title">{title}</h2>
    <p>{note}</p>
    {link ? <>
      {isLocalOnly(link) && <p className="rw-target">This link only works on this computer. Open the app through its network or public address to invite a phone.</p>}
      <label>Who is it for? (optional)<input value={name} maxLength={24} placeholder="Their nickname" onChange={e => { setName(e.target.value); setCopied(""); }}/></label>
      <div className="rw-actions">
        <button type="button" onClick={() => { track("invite_shared", league); share(message.replace(link, theirs)); }}>{name.trim() ? `Send to ${name.trim()}` : "Share invite"}</button>
        <button type="button" className="rw-secondary" onClick={copy}>Copy link</button>
      </div>
      <input ref={field} readOnly value={theirs} aria-label="Invite link" onFocus={e => e.target.select()}/>
      <p role="status">{copied}</p>
      <button type="button" className="rw-link" onClick={onNewLink} disabled={busy}>Replace this link</button>
    </> : <>
      <button type="button" onClick={onNewLink} disabled={busy}>Create invite link</button>
      <p className="rw-note">A new link stops any you sent earlier from working.</p>
    </>}
  </section>;
}
