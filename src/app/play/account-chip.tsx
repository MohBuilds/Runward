"use client";

import { createAuthClient } from "@neon/auth/next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar, avatarChanged } from "./avatar";
import { flash } from "./flash";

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

/** Who you are, in the header: "Sign in" for guests; once signed in, your face opens a menu. */
export function AccountChip() {
  const user = useAccount();
  const photo = useOwnPhoto();
  const path = usePathname();
  const [openOn, setOpenOn] = useState("");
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

  if (user === undefined) return <span className="rw-me" aria-hidden="true"><span className="rw-face rw-face-wait"/></span>;
  if (!user) return <Link href="/account" className="rw-signin">Sign in</Link>;
  const first = (user.name || user.email).trim().split(/\s+/)[0];

  async function signOut() {
    flash("out");
    const { error } = await authClient.signOut();
    // A full load on purpose: it drops everything from the previous player.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (error) flash("clear"); else location.assign("/");
  }

  return <div className="rw-account" ref={box}>
    <button type="button" className="rw-me" aria-expanded={open} aria-controls="account-menu" aria-label={`Your account: ${user.name || user.email}`} onClick={() => setOpenOn(open ? "" : path)}>
      <Avatar src={photo} name={first} size={34}/><span className="rw-me-name">{first}</span><span className="rw-caret" aria-hidden="true"/>
    </button>
    {open && <div className="rw-menu" id="account-menu">
      <p><strong>{user.name || first}</strong><small>{user.email}</small></p>
      <Link href="/account" onClick={() => setOpenOn("")}>Profile</Link>
      <Link href="/settings" onClick={() => setOpenOn("")}>Settings</Link>
      <button type="button" onClick={signOut}>Sign out</button>
    </div>}
  </div>;
}
