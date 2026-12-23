"use client";

import { useEffect, useRef, useState } from "react";
import { createAuthClient } from "@neon/auth/next";
import { ApiError } from "./client";
import { landmarks } from "./places";

const authClient = createAuthClient();

export type Draft = { name: string; nickname: string; places: string[]; custom: boolean[]; consent: boolean };
export const emptyDraft = (): Draft => ({ name: "", nickname: "", places: landmarks.slice(0, 3).map(l => l.label), custom: [false, false, false], consent: false });

type Field = "name" | "nickname" | "place0" | "place1" | "place2" | "consent" | "form";
type Problem = { field: Field; message: string };

function checkPlaces(places: string[]): Problem | null {
  const labels = places.map(p => p.trim().toLowerCase());
  for (let i = 0; i < 3; i++) {
    if (!labels[i]) return { field: `place${i}` as Field, message: `Name place ${i + 1}.` };
    if (labels.indexOf(labels[i]) !== i) return { field: `place${i}` as Field, message: "You already chose this place. Pick a different one." };
  }
  return null;
}

function check(draft: Draft, joining: boolean): Problem | null {
  if (!joining && !draft.name.trim()) return { field: "name", message: "Give your league a name." };
  if (!draft.nickname.trim()) return { field: "nickname", message: "Enter the nickname your friends will see." };
  if (!joining) { const found = checkPlaces(draft.places); if (found) return found; }
  return draft.consent ? null : { field: "consent", message: "Tick the box to continue." };
}

function feedback(problem: Problem | null) {
  return {
    invalid: (field: Field) => problem?.field === field ? { "aria-invalid": true, "aria-describedby": `${field}-problem` } : {},
    message: (field: Field) => problem?.field === field && <span className="rw-problem" id={`${field}-problem`} role="alert">{problem.message}</span>,
  };
}
type Feedback = ReturnType<typeof feedback>;

/** Three places: a built-in landmark (which gets a map pin) or the captain's own name for one. */
function PlacePicker({ places, custom, onChange, invalid, message }: {
  places: string[]; custom: boolean[]; onChange: (i: number, value: string, custom: boolean) => void;
} & Feedback) {
  return <>{[0, 1, 2].map(i => <div className="rw-placefield" key={i}>
    <label>Place {i + 1}
      <select name={custom[i] ? undefined : `place${i}`} value={custom[i] ? "" : places[i]}
        onChange={e => onChange(i, e.target.value, !e.target.value)} {...(custom[i] ? {} : invalid(`place${i}` as Field))}>
        {landmarks.map(l => <option key={l.label} value={l.label} disabled={places.some((p, j) => j !== i && p === l.label)}>{l.label}</option>)}
        <option value="">Type my own place…</option>
      </select>
    </label>
    {custom[i] && <label>Your name for place {i + 1}
      <input name={`place${i}`} maxLength={40} value={places[i]} onChange={e => onChange(i, e.target.value, true)} autoFocus {...invalid(`place${i}` as Field)}/>
      <span className="rw-note">It gets its own marker beside the map.</span>
    </label>}
    {message(`place${i}` as Field)}
  </div>)}</>;
}

/** Change the places before the season starts. Opens with the league's current three. */
export function PlaceEditor({ current, clearsHeadStart, onSave, onCancel }: {
  current: string[]; clearsHeadStart?: boolean; onSave: (places: string[]) => Promise<void>; onCancel: () => void;
}) {
  const [places, setPlaces] = useState(current);
  const [custom, setCustom] = useState(() => current.map(p => !landmarks.some(l => l.label === p)));
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const { invalid, message } = feedback(problem);

  useEffect(() => {
    if (problem && problem.field !== "form") form.current?.querySelector<HTMLElement>(`[name="${problem.field}"]`)?.focus();
  }, [problem]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = checkPlaces(places);
    setProblem(found);
    if (found) return;
    setBusy(true);
    try { await onSave(places.map(p => p.trim())); }
    catch (e) { setProblem(fromServer(e)); setBusy(false); }
  }

  return <form ref={form} className="rw-editplaces" onSubmit={submit} noValidate aria-labelledby="edit-places-title">
    <h2 id="edit-places-title">Change your places</h2>
    <p className="rw-note">Fixed once your first friend joins.{clearsHeadStart && " Saving new places clears your head-start distance."}</p>
    <PlacePicker places={places} custom={custom} invalid={invalid} message={message} onChange={(i, value, own) => {
      setPlaces(places.map((p, j) => j === i ? value : p)); setCustom(custom.map((c, j) => j === i ? own : c)); setProblem(null);
    }}/>
    <div className="rw-actions">
      <button disabled={busy}>{busy ? "Saving…" : "Save places"}</button>
      <button type="button" className="rw-secondary" onClick={onCancel}>Cancel</button>
    </div>
    {message("form")}
  </form>;
}

/** The API names no field, so infer one from its code and wording; otherwise show a form message. */
function fromServer(error: unknown): Problem {
  const { code, message } = error as ApiError;
  const field: Field = code === "nickname_taken" || message.startsWith("Nickname") ? "nickname"
    : code === "consent" ? "consent"
    : message.startsWith("League name") ? "name"
    : /place/i.test(message) && code === "invalid" ? "place0"
    : "form";
  return { field, message };
}

export function SetupForm({ joining, draft, onChange, onSubmit, submitLabel }: {
  joining: boolean; draft: Draft; onChange: (draft: Draft) => void; onSubmit: () => Promise<void>; submitLabel?: string;
}) {
  const auth = authClient.useSession();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (problem && problem.field !== "form") form.current?.querySelector<HTMLElement>(`[name="${problem.field}"]`)?.focus();
  }, [problem]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = check(draft, joining);
    setProblem(found);
    if (found) return;
    setBusy(true);
    try { await onSubmit(); }
    catch (e) { setProblem(fromServer(e)); setBusy(false); }
  }

  const set = (change: Partial<Draft>) => { onChange({ ...draft, ...change }); setProblem(null); };
  const setPlace = (i: number, value: string, custom: boolean) =>
    set({ places: draft.places.map((p, j) => j === i ? value : p), custom: draft.custom.map((c, j) => j === i ? custom : c) });
  const { invalid, message } = feedback(problem);

  return <form ref={form} onSubmit={submit} noValidate>
    <fieldset>
      <legend className={joining ? "rw-hidden" : undefined}>{joining ? "You" : "Your league"}</legend>
      {!joining && <label>League name<input name="name" maxLength={48} value={draft.name} onChange={e => set({ name: e.target.value })} placeholder="Saturday Striders" {...invalid("name")}/>{message("name")}</label>}
      <label>Your nickname<input name="nickname" maxLength={24} value={draft.nickname} onChange={e => set({ nickname: e.target.value })} autoComplete="nickname" {...invalid("nickname")}/>{message("nickname")}</label>
    </fieldset>

    {!joining && <fieldset>
      <legend>Three public places</legend>
      <p className="rw-note">Your group contests these three all season. You can change them until your first friend joins. Use public spots, never a home.</p>
      <PlacePicker places={draft.places} custom={draft.custom} onChange={setPlace} invalid={invalid} message={message}/>
    </fieldset>}

    <div className="rw-terms">
      <h3>Before you {joining ? "join" : "create"}</h3>
      <ul>
        <li>Players in this league see your nickname, your distances and the place names.</li>
        <li>{auth.data?.user ? "Sign in with this account on another device to reopen your leagues." : auth.isPending || auth.error ? "Guest places are saved in this browser. Account places follow your sign-in across devices." : "You’re playing as a guest. Sign in on this browser before clearing its data to keep your place."}</li>
        <li>A league nobody uses for 90 days is deleted.</li>
      </ul>
      <label className="rw-check"><input type="checkbox" name="consent" checked={draft.consent} onChange={e => set({ consent: e.target.checked })} {...invalid("consent")}/><span>I understand and agree</span></label>
      {message("consent")}
    </div>

    <button disabled={busy}>{busy ? "One moment…" : submitLabel ?? (joining ? "Join the league" : "Create league")}</button>
    {message("form")}
  </form>;
}
