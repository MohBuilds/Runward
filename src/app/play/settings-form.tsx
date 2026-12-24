"use client";

import { createAuthClient } from "@neon/auth/next";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useOwnPhoto } from "./account-chip";
import { Alerts } from "./alerts";
import { deleteAvatar, PhotoPicker, uploadAvatar } from "./avatar";
import { api } from "./client";
import { ThemeToggle } from "./theme-toggle";
import { InstallHint } from "./install-hint";

const authClient = createAuthClient();
type Result = { error?: { message?: string } | null };

export function SettingsForm({ user }: { user: { name: string; email: string } | null }) {
  const photo = useOwnPhoto();
  const [ready, setReady] = useState(false);
  const [has, setHas] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  // A guest needs a session before a photo can belong to them.
  useEffect(() => { api("/session", "POST", {}).then(() => setReady(true), e => setNotes({ photo: (e as Error).message })); }, []);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    fetch(photo, { cache: "no-store" }).then(r => { if (live) setHas(r.ok ? photo : null); }, () => {});
    return () => { live = false; };
  }, [photo, ready]);

  async function run(section: string, done: string, work: () => Promise<unknown>) {
    setBusy(true); setNotes({});
    try {
      const result = await work() as Result | undefined;
      if (result?.error) throw new Error(result.error.message || "That did not work. Try again.");
      setNotes({ [section]: done });
      return true;
    } catch (e) { setNotes({ [section]: (e as Error).message }); return false; }
    finally { setBusy(false); }
  }
  const note = (section: string) => <p role="status" className="rw-note">{notes[section]}</p>;

  return <section className="rw-settings">
    <p className="season-label">Your account</p>
    <h1>Your <em>settings</em></h1>

    <div className="rw-setting">
      <h2>Photo</h2>
      <div>
        {ready && <PhotoPicker value="" current={has} name={user?.name ?? "?"} onPick={picked => run("photo", "Photo saved.", () => uploadAvatar(picked))}/>}
        {has && <button type="button" className="rw-link" disabled={busy} onClick={() => run("photo", "Photo removed.", deleteAvatar)}>Remove photo</button>}
        {note("photo")}
      </div>
    </div>

    {user && <div className="rw-setting">
      <h2>Name</h2>
      <form onSubmit={event => {
        event.preventDefault();
        const name = String(new FormData(event.currentTarget).get("name")).trim();
        if (name) run("name", "Name saved.", () => authClient.updateUser({ name }));
      }}>
        <label>Account name<input name="name" defaultValue={user.name} required maxLength={48} autoComplete="name"/></label>
        <p className="rw-note">Signed in as {user.email}. Your nickname in each league stays as you set it there.</p>
        <button disabled={busy}>Save name</button>
        {note("name")}
      </form>
    </div>}

    {user && <div className="rw-setting">
      <h2>Password</h2>
      <form onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget, data = new FormData(form);
        if (await run("password", "Password changed.", () => authClient.changePassword({ currentPassword: String(data.get("current")), newPassword: String(data.get("next")), revokeOtherSessions: true }))) form.reset();
      }}>
        <label>Current password<input name="current" type="password" required autoComplete="current-password"/></label>
        <label>New password<input name="next" type="password" required minLength={8} autoComplete="new-password"/></label>
        <p className="rw-note">Signed up with Google? Your password is managed by Google.</p>
        <button className="rw-secondary" disabled={busy}>Change password</button>
        {note("password")}
      </form>
    </div>}

    <div className="rw-setting">
      <h2>Appearance</h2>
      <div className="rw-setting-row"><span>Light or dark</span><ThemeToggle/></div>
    </div>

    <div className="rw-setting">
      <h2>App</h2>
      <div><InstallHint/></div>
    </div>

    <div className="rw-setting">
      <h2>Alerts</h2>
      <div><Alerts/></div>
    </div>

    <div className="rw-setting">
      <h2>Your data</h2>
      <div>
        <p className="rw-note">To erase your entries from a league, use “Privacy and leaving” at the bottom of its board. To delete your account, see the <Link href="/privacy">privacy policy</Link>.</p>
        {user
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops the previous player
          ? <button type="button" className="rw-secondary" disabled={busy} onClick={async () => { const { error } = await authClient.signOut(); if (!error) location.assign("/"); }}>Sign out</button>
          : <p className="rw-note"><Link href="/account">Sign in</Link> to keep your leagues and photo on every device.</p>}
      </div>
    </div>
  </section>;
}
