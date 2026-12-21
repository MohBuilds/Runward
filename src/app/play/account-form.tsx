"use client";

import { createAuthClient } from "@neon/auth/next";
import Link from "next/link";
import { useState } from "react";

const authClient = createAuthClient();

export function AccountForm({ user }: { user: { name: string; email: string } | null }) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<{ error?: { message?: string } | null }>, then: string) {
    setBusy(true); setError("");
    try {
      const { error } = await work();
      // A full load drops everything from the previous player.
      if (!error) { if (then) location.assign(then); return; }
      setError(error.message || "That did not work. Check your details.");
    } catch (e) { setError((e as Error).message || "Sign-in is unavailable right now. Try again."); }
    setBusy(false);
  }

  if (user) return <section className="rw-form">
    <h1>You are signed in</h1>
    <p>{user.name} · {user.email}</p>
    <p className="rw-note">Your leagues follow this account to any phone or computer.</p>
    {error && <p role="alert" className="rw-problem">{error}</p>}
    <div className="rw-actions">
      <Link className="rw-button" href="/">Go to my leagues</Link>
      <button type="button" className="rw-secondary" disabled={busy} onClick={() => run(() => authClient.signOut(), "/account")}>Sign out</button>
    </div>
  </section>;

  return <section className="rw-form">
    <h1>{creating ? "Create your account" : "Sign in"}</h1>
    <p>Keep your places when you change phone. Playing without an account still works.</p>
    <button type="button" className="rw-secondary rw-wide" disabled={busy} onClick={() => run(() => authClient.signIn.social({ provider: "google", callbackURL: `${location.origin}/account` }), "")}>Continue with Google</button>
    <p className="rw-or">or use email</p>
    <form onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const email = String(data.get("email")), password = String(data.get("password"));
      run(() => creating ? authClient.signUp.email({ email, password, name: String(data.get("name")) }) : authClient.signIn.email({ email, password }), "/");
    }}>
      {creating && <label>Your name<input name="name" required maxLength={48} autoComplete="name"/></label>}
      <label>Email<input name="email" type="email" required autoComplete="email"/></label>
      <label>Password<input name="password" type="password" required minLength={8} autoComplete={creating ? "new-password" : "current-password"}/></label>
      {error && <p role="alert" className="rw-problem">{error}</p>}
      <button disabled={busy}>{busy ? "One moment…" : creating ? "Create account" : "Sign in"}</button>
    </form>
    <button type="button" className="rw-link" onClick={() => { setCreating(!creating); setError(""); }}>{creating ? "I already have an account" : "New here? Create an account"}</button>
  </section>;
}
