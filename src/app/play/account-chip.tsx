"use client";

import { createAuthClient } from "@neon/auth/next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar, avatarChanged } from "./avatar";
import { flash } from "./flash";
import { api } from "./client";
import { ThemeToggle } from "./theme-toggle";

const authClient = createAuthClient();

/** The signed-in player, null for a guest, undefined while still checking. */
export function useAccount() {
  const { data, isPending } = authClient.useSession();
  return isPending ? undefined : data?.user ?? null;
}

/** Your own photo's address; it changes whenever the photo does, so the new one shows at once. */
export function useOwnPhoto() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion(Date.now());
    addEventListener(avatarChanged, bump);
    return () => removeEventListener(avatarChanged, bump);
  }, []);
  return `/api/play/avatar?v=${version}`;
}

/** The header's one menu: your leagues, account pages and light or dark. Guests also get a "Sign in" pill. */
export function AccountChip() {
  const user = useAccount();
  const photo = useOwnPhoto();
  const path = usePathname();
  const [openOn, setOpenOn] = useState("");
  const [leagues, setLeagues] = useState<{ id: string; name: string }[]>([]);
  const box = useRef<HTMLDivElement>(null);
  // Moving to another page closes the menu.
  const open = openOn === path;

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.current?.contains(event.target as Node)) setOpenOn("");
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  // Read the list when the menu is opened, so it is never stale.
  useEffect(() => {
    if (!open) return;
    let live = true;
    api<{ leagues: { id: string; name: string }[] }>("/session", "POST", {}).then(r => { if (live) setLeagues(r.leagues); }, () => {});
    return () => { live = false; };
  }, [open]);

  if (user === undefined) return <span className="rw-me" aria-hidden="true"><span className="rw-face rw-face-wait"/></span>;
  const first = user ? (user.name || user.email).trim().split(/\s+/)[0] : "";
  const close = () => setOpenOn("");

  async function signOut() {
    flash("out");
    const { error } = await authClient.signOut();
    // A full load on purpose: it drops everything from the previous player.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (error) flash("clear"); else location.assign("/");
  }

  return <div className="rw-account" ref={box}>
    {!user && <Link href="/account" className="rw-signin">Sign in</Link>}
    <button type="button" className="rw-me" aria-expanded={open} aria-controls="account-menu" aria-label={user ? `Your account: ${user.name || user.email}` : "Menu"} onClick={() => setOpenOn(open ? "" : path)}>
      {user ? <><Avatar src={photo} name={first} size={34}/><span className="rw-me-name">{first}</span><span className="rw-caret" aria-hidden="true"/></> : <span className="rw-burger" aria-hidden="true"/>}
    </button>
    {open && <div className="rw-menu" id="account-menu">
      {user && <p><strong>{user.name || first}</strong><small>{user.email}</small></p>}
      <Link href="/leagues" onClick={close}>My leagues</Link>
      {leagues.slice(0, 5).map(l => <Link key={l.id} className="rw-menu-league" href={`/play/leagues/${l.id}`} onClick={close}>{l.name}</Link>)}
      {user && <Link href="/account" onClick={close}>Profile</Link>}
      <Link href="/settings" onClick={close}>Settings</Link>
      <div className="rw-menu-theme"><span>Dark mode</span><ThemeToggle/></div>
      {user && <button type="button" onClick={signOut}>Sign out</button>}
    </div>}
  </div>;
}
