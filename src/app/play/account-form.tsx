"use client";

import { createAuthClient } from "@neon/auth/next";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { profile } from "@/server/league/service";
import { useOwnPhoto } from "./account-chip";
import { Avatar, PhotoPicker, uploadAvatar } from "./avatar";
import { api, km } from "./client";
import { flash } from "./flash";

const authClient = createAuthClient();
type Profile = Awaited<ReturnType<typeof profile>>;
type View = "signin" | "create" | "forgot";

export function AccountForm({ user, next, resetToken }: {
  user: { name: string; email: string } | null; next: string | null; resetToken: string | null;
}) {
  if (user) return <ProfileView user={user}/>;
  if (resetToken) return <NewPassword token={resetToken}/>;
  return <>{!next && <GuestWalks/>}<SignIn next={next}/></>;
}

/** Runs one auth call; on success a full page load drops everything from the previous player. */
function useAuthCall() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(work: () => Promise<{ error?: { message?: string } | null }>, then: string | null) {
    setBusy(true); setError("");
    try {
      const { error } = await work();
      if (!error) { if (then) location.assign(then); else setBusy(false); return true; }
      setError(error.message || "That did not work. Check your details.");
    } catch (e) { setError((e as Error).message || "Sign-in is unavailable right now. Try again."); }
    setBusy(false);
    return false;
  }
  return { error, busy, run };
}

function SignIn({ next }: { next: string | null }) {
  const [view, setView] = useState<View>("signin");
  const [photo, setPhoto] = useState("");
  const [sent, setSent] = useState("");
  const { error, busy, run } = useAuthCall();
  const after = next ?? "/account";
  const back = `/account${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  if (view === "forgot") return <section className="rw-form">
    <p className="season-label">Account</p>
    <h1>Reset your <em>password</em></h1>
    {sent ? <p role="status">If {sent} has an account, a reset link is on its way. Open it on this device.</p> : <>
      <p>Enter the email you signed up with. We’ll send a link to choose a new password.</p>
      <form onSubmit={async event => {
        event.preventDefault();
        const email = String(new FormData(event.currentTarget).get("email"));
        if (await run(() => authClient.requestPasswordReset({ email, redirectTo: `${location.origin}/account` }), null)) setSent(email);
      }}>
        <label>Email<input name="email" type="email" required autoComplete="email"/></label>
        {error && <p role="alert" className="rw-problem">{error}</p>}
        <button disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
      </form></>}
    <button type="button" className="rw-link" onClick={() => { setView("signin"); setSent(""); }}>Back to sign in</button>
  </section>;

  const creating = view === "create";
  return <section id="signin" className="rw-form">
    <p className="season-label">{next ? "Keep your league" : "Account"}</p>
    <h1>{creating ? <>Create your <em>account</em></> : <>Sign <em>in</em></>}</h1>
    <p>{next ? "Sign in on this browser and the league comes with you, to any phone or computer." : "Your leagues and distances follow your account to any phone or computer. Playing as a guest still works, but only in one browser."}</p>
    <button type="button" className="rw-secondary rw-wide" disabled={busy} onClick={async () => { flash("in"); if (!await run(() => authClient.signIn.social({ provider: "google", callbackURL: `${location.origin}${back}` }), null)) flash("clear"); }}>Continue with Google</button>
    <p className="rw-or">or use email</p>
    <form onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const email = String(data.get("email")), password = String(data.get("password"));
      flash("in");
      run(async () => {
        if (!creating) return authClient.signIn.email({ email, password });
        const result = await authClient.signUp.email({ email, password, name: String(data.get("name")) });
        if (!result.error && photo) await uploadAvatar(photo).catch(() => {});
        return result;
      }, after).then(ok => { if (!ok) flash("clear"); });
    }}>
      {creating && <label>Your name<input name="name" required maxLength={48} autoComplete="name"/></label>}
      {creating && <PhotoPicker value={photo} name="?" onPick={setPhoto}/>}
      <label>Email<input name="email" type="email" required autoComplete="email"/></label>
      <label>Password<input name="password" type="password" required minLength={8} autoComplete={creating ? "new-password" : "current-password"}/></label>
      {error && <p role="alert" className="rw-problem">{error}</p>}
      <button disabled={busy}>{busy ? "One moment…" : creating ? "Create account" : "Sign in"}</button>
    </form>
    <div className="rw-actions">
      <button type="button" className="rw-link" onClick={() => setView(creating ? "signin" : "create")}>{creating ? "I already have an account" : "New here? Create an account"}</button>
      {!creating && <button type="button" className="rw-link" onClick={() => setView("forgot")}>Forgot password?</button>}
    </div>
    <p className="rw-note">By continuing you agree to the <Link href="/terms" target="_blank">terms</Link> and <Link href="/privacy" target="_blank">privacy policy</Link>.</p>
  </section>;
}

function NewPassword({ token }: { token: string }) {
  const { error, busy, run } = useAuthCall();
  const [done, setDone] = useState(false);
  return <section className="rw-form">
    <p className="season-label">Account</p>
    <h1>Choose a new <em>password</em></h1>
    {done ? <><p role="status">Password changed. Sign in with it now.</p><Link className="rw-button" href="/account">Sign in</Link></> :
      <form onSubmit={async event => {
        event.preventDefault();
        const newPassword = String(new FormData(event.currentTarget).get("password"));
        if (await run(() => authClient.resetPassword({ newPassword, token }), null)) setDone(true);
      }}>
        <label>New password<input name="password" type="password" required minLength={8} autoComplete="new-password"/></label>
        {error && <p role="alert" className="rw-problem">{error.toLowerCase().includes("token") ? "This reset link has expired. Ask for a new one." : error}</p>}
        <button disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
      </form>}
  </section>;
}

const stage = (l: Profile["leagues"][number]) => l.phase === "waiting" ? "Waiting for a friend" : l.phase === "finished" ? "Season over" : `Week ${l.week} of 4`;
const weekLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString([], { day: "numeric", month: "short" });

function loadProfile() {
  return api<Profile>("/profile", "POST", { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
}

function GuestWalks() {
  const [data, setData] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadProfile().then(setData, () => setFailed(true));
  }, []);
  useEffect(() => {
    if (data && location.hash === "#signin") document.getElementById("signin")?.scrollIntoView();
  }, [data]);
  if (failed || !data) return null;
  return <section className="rw-profile"><WalkProgress data={data}/>
    <p className="rw-note">Sign in to keep your walks across devices.</p>
  </section>;
}

const distance = (metres: number) => metres < 1000 ? metres + " m" : km(metres) + " km";

function WalkProgress({ data }: { data: Profile }) {
  const { walks, recent } = data;
  return <>
    <h2>Your walks</h2>
    <dl className="personal-totals">
      <div><dt>Today</dt><dd>{distance(walks.today)}</dd></div>
      <div><dt>This week</dt><dd>{distance(walks.week)}</dd></div>
    </dl>
    <p className="rw-note">{distance(walks.total)} across {walks.count} {walks.count === 1 ? "walk" : "walks"} · Weeks start Monday</p>
    {recent.length > 0 && <details>
      <summary>Recent walks</summary>
      <ul>{recent.map((walk, index) => <li key={index}>
        <time dateTime={walk.finished}>{new Date(walk.finished).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time>
        <strong>{distance(walk.metres)}</strong>
      </li>)}</ul>
    </details>}
    {walks.count > 0 ? <WeeklyChart weeks={data.weekly}/> : <p className="profile-empty">Your first walk starts your weekly chart. <Link href="/">Go for a walk →</Link></p>}
  </>;
}

/** Signed in: who you are, your numbers, your leagues. */
function ProfileView({ user }: { user: { name: string; email: string } }) {
  const [data, setData] = useState<Profile | null>(null);
  const [problem, setProblem] = useState("");
  const { error, busy, run } = useAuthCall();
  useEffect(() => { loadProfile().then(setData, e => setProblem((e as Error).message)); }, []);
  const ownPhoto = useOwnPhoto();
  const first = (user.name || user.email).trim().split(/\s+/)[0];

  return <section className="rw-profile">
    <div className="rw-profile-head">
      <Avatar src={ownPhoto} name={first} size={88}/>
      <div>
        <p className="season-label">Your profile</p>
        <h1>Hi, <em>{first}</em></h1>
        <p className="rw-note"><Link href="/settings">Edit profile</Link></p>
      </div>
    </div>
    {problem && <p role="alert" className="rw-problem">{problem}</p>}
    {!data && !problem && <p role="status" className="rw-note">Loading your numbers…</p>}
    {data && <>
      <WalkProgress data={data}/>
      {(data.leagues.length > 0 || data.outings > 0) && <>
      <h2>League scores</h2>
      <dl className="rw-stats">
        <div className="rw-stat-lead"><dt>Total distance</dt><dd>{km(data.metres)}<small>km</small></dd></div>
        <div><dt>By GPS</dt><dd>{km(data.gps)}<small>km</small></dd></div>
        <div><dt>Unverified</dt><dd>{km(data.typed)}<small>km</small></dd></div>
        <div><dt>Outings</dt><dd>{data.outings}</dd></div>
        <div><dt>Places you hold</dt><dd>{data.holds}</dd></div>
      </dl></>}
      <h2>Your leagues</h2>
      {data.leagues.length ? <ul className="rw-league-cards">{data.leagues.map(l => <li key={l.id}>
        <Link href={`/play/leagues/${l.id}`}>
          <small>{stage(l)} · {l.players} {l.players === 1 ? "player" : "players"}</small>
          <strong>{l.name}</strong>
          <span>{l.phase === "waiting" ? "Invite a friend to start week 1" : `You hold ${l.holds} of ${l.places}`}</span>
          <b aria-hidden="true">→</b>
        </Link>
      </li>)}</ul> : <p className="rw-note">No leagues yet. <Link href="/#start">Start one</Link>.</p>}

    </>}
    {error && <p role="alert" className="rw-problem">{error}</p>}
    <button type="button" className="rw-secondary" disabled={busy} onClick={() => { flash("out"); run(() => authClient.signOut(), "/account").then(ok => { if (!ok) flash("clear"); }); }}>Sign out</button>
  </section>;
}

/** Distance per week for the last eight weeks: one series, so one colour and no legend. */
function WeeklyChart({ weeks }: { weeks: Profile["weekly"] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const top = Math.max(...weeks.map(w => w.metres), 1);
  const best = weeks.reduce((a, b) => b.metres > a.metres ? b : a, weeks[0]);
  return <figure className="rw-weekly">
    <figcaption>
      <span className="season-label">Last eight weeks · km</span>
      <span className="rw-note" aria-live="polite">{selected !== null ? "Week of " + weekLabel(weeks[selected].week) + " · " + distance(weeks[selected].metres) : best && best.metres > 0 ? `Best week: ${km(best.metres)} km, from ${weekLabel(best.week)}` : "Your first outing starts this chart."}</span>
    </figcaption>
    <div className="rw-bars">
      {weeks.map((w, i) => <button type="button" key={w.week} className="rw-bar" aria-label={weekLabel(w.week) + ", " + distance(w.metres)} aria-pressed={selected === i} onClick={() => setSelected(selected === i ? null : i)} data-now={i === weeks.length - 1 || undefined} title={`Week from ${weekLabel(w.week)}: ${km(w.metres)} km`}>
        <span className="rw-bar-value">{km(w.metres)}</span>
        <i style={{ height: `${Math.max(w.metres / top * 100, w.metres ? 3 : 0)}%` }}/>
        <small>{i === weeks.length - 1 ? "This week" : weekLabel(w.week)}</small>
      </button>)}
    </div>
    <table className="rw-hidden">
      <caption>Distance per week</caption>
      <thead><tr><th scope="col">Week from</th><th scope="col">Kilometres</th></tr></thead>
      <tbody>{weeks.map(w => <tr key={w.week}><td>{weekLabel(w.week)}</td><td>{km(w.metres)}</td></tr>)}</tbody>
    </table>
  </figure>;
}
