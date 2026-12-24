"use client";

import { useEffect, useRef, useState } from "react";
import { createAuthClient } from "@neon/auth/next";
import { ApiError } from "./client";
import { cityPlaces, suggestPlaces, landmarks, radii, type PlaceInput } from "./places";
import { PhotoPicker } from "./avatar";
import RealMap from "./real-map";
import { AreaPreview } from "./area-preview";

const authClient = createAuthClient();

export type Draft = { photo: string; city: string; suggestedCity: string; options: typeof landmarks; name: string; nickname: string; places: PlaceInput[]; custom: boolean[]; gpsOnly: boolean; consent: boolean };
const fromLandmark = (l: (typeof landmarks)[number]): PlaceInput => ({ label: l.label, lat: l.lat, lon: l.lon, radius: l.radius });
export const emptyDraft = (): Draft => ({ photo: "", city: "Lagos", suggestedCity: "", options: landmarks, name: "", nickname: "", places: landmarks.slice(0, 3).map(fromLandmark), custom: [false, false, false], gpsOnly: false, consent: false });

/** A Lagos league plays for the three built-in areas, so there are no places to choose. */
export const playsAreas = (draft: Draft) => draft.city.trim().toLowerCase() === "lagos";

type Field = "city" | "name" | "nickname" | "place0" | "place1" | "place2" | "consent" | "form";
type Problem = { field: Field; message: string };

function checkPlaces(places: PlaceInput[]): Problem | null {
  const labels = places.map(p => p.label.trim().toLowerCase());
  for (let i = 0; i < 3; i++) {
    if (!labels[i]) return { field: `place${i}` as Field, message: `Name place ${i + 1}.` };
    if (labels.indexOf(labels[i]) !== i) return { field: `place${i}` as Field, message: "You already chose this place. Pick a different one." };
    if (places[i].lat === null) return { field: `place${i}` as Field, message: `Pin ${places[i].label.trim()} on the map, so GPS knows where it is.` };
  }
  return null;
}

function check(draft: Draft, joining: boolean): Problem | null {
  if (!joining && !draft.name.trim()) return { field: "name", message: "Give your league a name." };
  if (!draft.nickname.trim()) return { field: "nickname", message: "Enter the nickname your friends will see." };
  if (!joining && !playsAreas(draft)) { const found = checkPlaces(draft.places); if (found) return found; }
  return draft.consent ? null : { field: "consent", message: "Tick the box to continue." };
}

function feedback(problem: Problem | null) {
  return {
    invalid: (field: Field) => problem?.field === field ? { "aria-invalid": true, "aria-describedby": `${field}-problem` } : {},
    message: (field: Field) => problem?.field === field && <span className="rw-problem" id={`${field}-problem`} role="alert">{problem.message}</span>,
  };
}
type Feedback = ReturnType<typeof feedback>;

type Found = { name: string; lat: number; lon: number };
let lastSearch = 0;
/**
 * Place search through OpenStreetMap's Nominatim. Its policy allows at most one request a second
 * for the whole app and no search-as-you-type, so this runs only on a tap, and waits its turn.
 */
async function searchPlaces(query: string): Promise<Found[]> {
  const wait = lastSearch + 1100 - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastSearch = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=en&q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { referrerPolicy: "strict-origin" });
  if (!response.ok) throw new Error("Search is busy. Try again in a moment, or tap the map.");
  return ((await response.json()) as { display_name: string; lat: string; lon: string }[])
    .map(r => ({ name: r.display_name.split(",").slice(0, 2).join(",").trim(), lat: Number(r.lat), lon: Number(r.lon) }));
}

/**
 * Three places: a built-in landmark, or any public place the captain names and pins on the map,
 * with the size of the area around the pin where GPS distance counts.
 */
function PlacePicker({ options = landmarks, places, custom, onChange, invalid, message }: {
  options?: typeof landmarks; places: PlaceInput[]; custom: boolean[]; onChange: (i: number, place: PlaceInput, custom: boolean) => void;
} & Feedback) {
  const [active, setActive] = useState(() => Math.max(0, custom.indexOf(true)));
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchProblem, setSearchProblem] = useState("");
  const [focus, setFocus] = useState<{ lat: number; lon: number; zoom?: number } | null>(null);
  const anyCustom = custom.some(Boolean);
  const pinning = custom[active] ? active : custom.indexOf(true);
  const name = (i: number) => places[i].label.trim() || `place ${i + 1}`;

  async function search() {
    if (!query.trim()) return;
    setSearching(true); setSearchProblem("");
    try {
      const results = await searchPlaces(query.trim());
      setFound(results);
      if (!results.length) setSearchProblem("Nothing found. Try another name, or tap the map.");
    } catch (e) { setSearchProblem((e as Error).message || "Search is unavailable. Tap the map instead."); }
    finally { setSearching(false); }
  }
  function pin(i: number, lat: number, lon: number, label?: string) {
    const place = places[i];
    onChange(i, { ...place, lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, label: place.label.trim() ? place.label : (label ?? "").slice(0, 40) }, true);
  }

  return <>{[0, 1, 2].map(i => <div className="rw-placefield" key={i}>
    <label>Place {i + 1}
      <select name={custom[i] ? undefined : `place${i}`} value={custom[i] ? "" : places[i].label}
        onChange={e => {
          const l = options.find(l => l.label === e.target.value);
          if (l) onChange(i, fromLandmark(l), false);
          else { onChange(i, { label: "", lat: null, lon: null, radius: 500 }, true); setActive(i); }
        }} {...(custom[i] ? {} : invalid(`place${i}` as Field))}>
        {options.map(l => <option key={l.label} value={l.label} disabled={places.some((p, j) => j !== i && p.label === l.label)}>{l.label}</option>)}
        <option value="">Another place, pinned on the map…</option>
      </select>
    </label>
    {custom[i] && <div className="rw-ownplace">
      <label>Name of place {i + 1}
        <input name={`place${i}`} maxLength={40} value={places[i].label} placeholder="Park or public walking loop" onFocus={() => setActive(i)}
          onChange={e => onChange(i, { ...places[i], label: e.target.value }, true)} {...invalid(`place${i}` as Field)}/>
      </label>
      <label>Area where distance counts
        <select value={places[i].radius} onChange={e => onChange(i, { ...places[i], radius: Number(e.target.value) }, true)}>
          {radii.map(r => <option key={r.metres} value={r.metres}>{r.label}</option>)}
        </select>
      </label>
      <p className="rw-note">{places[i].lat === null ? "Not pinned yet." : "Pinned on the map."}{" "}
        <button type="button" className="rw-link" aria-pressed={pinning === i} onClick={() => setActive(i)}>{pinning === i ? "Pinning this one now" : places[i].lat === null ? "Pin it" : "Move the pin"}</button></p>
    </div>}
    {message(`place${i}` as Field)}
  </div>)}
  {anyCustom && pinning >= 0 && <div className="rw-pinmap">
    <p><strong>Pin {name(pinning)}:</strong> search, or tap the map where it is. Use a public spot, never a home.</p>
    <div className="rw-search">
      <input type="search" aria-label="Search for a place" placeholder="Place name and city" value={query}
        onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); search(); } }}/>
      <button type="button" className="rw-secondary" disabled={searching} onClick={search}>{searching ? "Searching…" : "Search"}</button>
    </div>
    {searchProblem && <p className="rw-problem" role="status">{searchProblem}</p>}
    {found && found.length > 0 && <ul className="rw-found" aria-label="Search results">{found.map(f => <li key={`${f.lat},${f.lon}`}>
      <button type="button" className="rw-link" onClick={() => { pin(pinning, f.lat, f.lon, f.name.split(",")[0]); setFocus({ lat: f.lat, lon: f.lon, zoom: 15 }); setFound(null); }}>{f.name}</button>
    </li>)}</ul>}
    <RealMap label="Map for pinning your places" selected={pinning} onSelect={setActive} focus={focus}
      onPick={(lat, lon) => pin(pinning, lat, lon)}
      zones={places.map((p, i) => ({ idx: i, label: p.label.trim() || `Place ${i + 1}`, lat: p.lat, lon: p.lon, radius: p.radius,
        colour: i === pinning ? "#f45d1e" : "#848b95", initials: String(i + 1), status: p.lat === null ? "not pinned" : "pinned" }))}/>
    <p className="rw-note">Place search by OpenStreetMap Nominatim.</p>
  </div>}</>;
}

const asInput = (p: { label: string; lat: number | null; lon: number | null; radius: number | null }): PlaceInput => ({ label: p.label, lat: p.lat, lon: p.lon, radius: p.radius ?? 500 });

/** Change the places before the season starts. Opens with the league's current three. */
export function PlaceEditor({ current, clearsHeadStart, onSave, onCancel }: {
  current: { label: string; lat: number | null; lon: number | null; radius: number | null }[]; clearsHeadStart?: boolean;
  onSave: (places: PlaceInput[]) => Promise<void>; onCancel: () => void;
}) {
  const [places, setPlaces] = useState(() => current.map(asInput));
  const [custom, setCustom] = useState(() => current.map(p => !landmarks.some(l => l.label === p.label)));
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
    try { await onSave(places.map(p => ({ ...p, label: p.label.trim() }))); }
    catch (e) { setProblem(fromServer(e)); setBusy(false); }
  }

  return <form ref={form} className="rw-editplaces" onSubmit={submit} noValidate aria-labelledby="edit-places-title">
    <h2 id="edit-places-title">Change your places</h2>
    <p className="rw-note">Fixed once your first friend joins.{clearsHeadStart && " Saving new places clears your head-start distance."}</p>
    <PlacePicker places={places} custom={custom} invalid={invalid} message={message} onChange={(i, value, own) => {
      setPlaces(old => old.map((p, j) => j === i ? value : p)); setCustom(old => old.map((c, j) => j === i ? own : c)); setProblem(null);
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
  const [placesStep, setPlacesStep] = useState(false);
  const placesTitle = useRef<HTMLLegendElement>(null);
  useEffect(() => { if (placesStep) placesTitle.current?.focus(); }, [placesStep]);
  const auth = authClient.useSession();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const areas = !joining && playsAreas(draft);
  const known = Object.hasOwn(cityPlaces, draft.city);
  // With the built-in areas there is one step: everything is on the first screen.
  const lastStep = joining || placesStep || areas;

  useEffect(() => {
    if (problem && problem.field !== "form") form.current?.querySelector<HTMLElement>(`[name="${problem.field}"]`)?.focus();
  }, [problem]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = check(draft, joining);
    if (!lastStep && found?.field !== "name" && found?.field !== "nickname") {
      const city = draft.city.trim();
      if (!city) { setProblem({ field: "city", message: "Choose or enter your city." }); return; }
      if (city.toLowerCase() !== draft.suggestedCity.toLowerCase()) {
        setBusy(true);
        try {
          const options = await suggestPlaces(city);
          onChange({ ...draft, city, suggestedCity: city, options, places: options.slice(0, 3).map(fromLandmark), custom: [false, false, false] });
        } catch (error) {
          setProblem({ field: "city", message: error instanceof TypeError || error instanceof DOMException ? "City search could not connect. Retry or choose Lagos or London." : (error as Error).message });
          return;
        } finally { setBusy(false); }
      }
      setProblem(null);
      setPlacesStep(true);
      return;
    }
    setProblem(found);
    if (found) return;
    setBusy(true);
    try { await onSubmit(); }
    catch (e) {
      const issue = fromServer(e);
      if (issue.field === "name" || issue.field === "nickname") setPlacesStep(false);
      setProblem(issue);
      setBusy(false);
    }
  }

  const set = (change: Partial<Draft>) => { onChange({ ...draft, ...change }); setProblem(null); };
  const setPlace = (i: number, value: PlaceInput, custom: boolean) =>
    set({ places: draft.places.map((p, j) => j === i ? value : p), custom: draft.custom.map((c, j) => j === i ? custom : c) });
  const { invalid, message } = feedback(problem);

  return <form ref={form} onSubmit={submit} noValidate>
    {!joining && !areas && <p className="season-label rw-note">Step {placesStep ? 2 : 1} of 2</p>}
    {(!placesStep || joining) && <fieldset disabled={busy}>
      <legend className={joining ? "rw-hidden" : undefined}>{joining ? "You" : "Name your group"}</legend>
      {!joining && <label>League name<input name="name" maxLength={48} value={draft.name} onChange={e => set({ name: e.target.value })} placeholder="Saturday Striders" {...invalid("name")}/>{message("name")}</label>}
      <label>Your nickname<input name="nickname" maxLength={24} value={draft.nickname} onChange={e => set({ nickname: e.target.value })} autoComplete="nickname" {...invalid("nickname")}/>{message("nickname")}</label>
      <PhotoPicker value={draft.photo} name={draft.nickname} onPick={photo => set({ photo })}/>
      {!joining && <label>City<select name={known ? "city" : "cityChoice"} value={known ? draft.city : "other"} onChange={e => set({ city: e.target.value === "other" ? "" : e.target.value })} {...(known ? invalid("city") : {})}>
        {Object.keys(cityPlaces).map(city => <option key={city} value={city}>{city}</option>)}
        <option value="other">Another city…</option>
      </select></label>}
      {!joining && !known && <label>Which city?<input name="city" maxLength={100} placeholder="Ibadan" value={draft.city} onChange={e => set({ city: e.target.value })} {...invalid("city")}/></label>}
      {!joining && message("city")}
    </fieldset>}

    {areas && <><p className="rw-note">Your league plays for all three Lagos areas. Distance anywhere inside one counts.</p><AreaPreview/></>}

    {!placesStep && problem?.field === "city" && draft.city.trim() && <button type="button" className="rw-link" onClick={() => {
      onChange({ ...draft, suggestedCity: draft.city.trim(), options: [], places: Array.from({ length: 3 }, () => ({ label: "", lat: null, lon: null, radius: 500 })), custom: [true, true, true] });
      setProblem(null);
      setPlacesStep(true);
    }}>Pin my own places</button>}
    {placesStep && <button type="button" className="rw-link" onClick={() => { setPlacesStep(false); setProblem(null); requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>("[name=name]")?.focus()); }}>Edit group details</button>}
    {placesStep && <fieldset>
      <legend ref={placesTitle} tabIndex={-1}>Where will {draft.name} play?</legend>
      <p className="rw-note">{draft.options.length ? "Keep these suggestions or choose other public places" : "Name and pin three public places"} in {draft.suggestedCity}. You can change them until your first friend joins.</p>
      {!Object.keys(cityPlaces).some(city => city.toLowerCase() === draft.suggestedCity.toLowerCase()) && draft.options.length > 0 && <p className="rw-note">Suggestions from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.</p>}
      <PlacePicker options={draft.options} places={draft.places} custom={draft.custom} onChange={setPlace} invalid={invalid} message={message}/>
    </fieldset>}

    {!joining && lastStep && <fieldset>
      <legend>How distance counts</legend>
      <label className="rw-check"><input type="checkbox" name="gpsOnly" checked={draft.gpsOnly} onChange={e => set({ gpsOnly: e.target.checked })}/><span>GPS only: typed distance does not count</span></label>
      <p className="rw-note">{draft.gpsOnly ? "Every player has to walk or run with this app open. Fixed once the league is created." : "Players can type a distance when GPS is not possible. It counts, marked as typed."}</p>
    </fieldset>}

    {lastStep && <div className="rw-terms">
      <h3>Before you {joining ? "join" : "create"}</h3>
      <ul>
        <li>Players in this league see your nickname, your distances and the place names. Nobody sees where you are or your routes.</li>
        <li>{auth.data?.user ? "Sign in with this account on another device to reopen your leagues." : auth.isPending || auth.error ? "Guest places are saved in this browser. Account places follow your sign-in across devices." : "You’re playing as a guest. Sign in on this browser before clearing its data to keep your place."}</li>
        <li>A league nobody uses for 90 days is deleted.</li>
      </ul>
      <label className="rw-check"><input type="checkbox" name="consent" checked={draft.consent} onChange={e => set({ consent: e.target.checked })} {...invalid("consent")}/><span>I understand and agree to the <a href="/terms" target="_blank">terms</a> and <a href="/privacy" target="_blank">privacy policy</a></span></label>
      {message("consent")}
    </div>}

    {!lastStep && <p className="rw-note">Next, choose three places. Once your league is ready, invite friends with a link.</p>}
    <button disabled={busy}>{busy ? (lastStep ? "One moment…" : "Finding places…") : submitLabel ?? (joining ? "Join the league" : lastStep ? "Create league" : "Continue to places")}</button>
    {message("form")}
  </form>;
}
