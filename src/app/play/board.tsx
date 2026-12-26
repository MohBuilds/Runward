"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Board } from "@/server/league/service";
import { api, ApiError, km, requestId, share, track } from "./client";
import { InvitePanel } from "./invite-panel";
import { inviteLink as makeLink } from "./invite-link";
import { watchLeague } from "./live";
import { Mark } from "./mark";
import { seatColour } from "./seats";
import { lastLeagueKey } from "./tab-bar";
import { shareTakeover } from "./share-card";
import { Shell } from "./shell";
import { InstallHint } from "./install-hint";
import { SaveLeague } from "./save-league";
import { areaByKey } from "./areas";
import { activity } from "./roster";
import { Avatar } from "./avatar";
import { canTrack, clock, LiveOuting, savedOuting, walkDistance, type Saved } from "./outing";
import RealMap from "./real-map";
import { cardState, nextStep, Ranking, shortfall, situation, type Row } from "./standings";

type Win = { place: string; passed: string[]; line?: string };
const unheld = "var(--unheld)";
type Entry = Board["entries"][number];
type Place = Board["places"][number];

function rowsFor(data: Board, place: Place): Row[] {
  return place.ranking.map(r => {
    const member = data.members.find(m => m.id === r.member);
    return { id: r.member, metres: r.metres, typed: r.typed, avatar: member?.avatar ?? null, name: r.member === data.me ? "You" : member?.nickname ?? "Former player", colour: member ? seatColour(member.seat) : unheld };
  });
}
const holderName = (rows: Row[], holder: string | null) => holder ? rows.find(r => r.id === holder)!.name : null;
function statusOf(data: Board, place: Place) {
  const name = holderName(rowsFor(data, place), place.holder);
  if (name) return `${name} ${place.holder === data.me ? "hold" : "holds"} this place`;
  return place.ranking[0]?.metres ? "Tied for first" : "Nobody holds it yet";
}

export default function LeagueBoard({ id }: { id: string }) {
  const [data, setData] = useState<Board | null>(null);
  const [boardTime, setBoardTime] = useState(Date.now);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [place, setPlace] = useState(0);
  const [distance, setDistance] = useState("");
  const [editing, setEditing] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  const [win, setWin] = useState<Win | null>(null);
  const [focusOn, setFocusOn] = useState<{ target: string } | null>(null);
  const [recap, setRecap] = useState<{ result: Saved; duration: number } | null>(null);
  const [tracking, setTracking] = useState(false);
  const [resumable, setResumable] = useState(false);
  const [typing, setTyping] = useState(false);
  const [trace, setTrace] = useState<Entry | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const draft = useRef({ id: "", body: "" });

  const refresh = useCallback(async () => {
    try {
      const board = await api<Board>(`/leagues/${id}`);
      setBoardTime(Date.now());
      setData(board);
      localStorage.setItem(lastLeagueKey, id);
      // Drop an edit whose entry has closed or been removed elsewhere.
      setEditing(old => old && (board.entries.find(e => e.id === old.id) ?? null));
      setLoadError("");
      return board;
    } catch (e) {
      if ((e as ApiError).code === "unavailable") setData(null);
      setLoadError((e as Error).message);
      return null;
    }
  }, [id]);

  useEffect(() => {
    const start = setTimeout(async () => {
      await refresh();
      const token = sessionStorage.getItem(`whorunshere.link.${id}`);
      if (token) makeLink(token).then(setLink, () => {});
      setResumable(!!savedOuting(id));
    });
    const onReturn = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onReturn);
    return () => { clearTimeout(start); document.removeEventListener("visibilitychange", onReturn); };
  }, [id, refresh]);

  useEffect(() => watchLeague(id, () => { refresh(); }), [id, refresh]);

  const open = win !== null;
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);

  useEffect(() => {
    if (!focusOn) return;
    const element = focusOn.target === "distance" ? input.current : document.getElementById(focusOn.target);
    element?.focus();
    if (focusOn.target === "distance") element?.scrollIntoView({ block: "center" });
  }, [focusOn]);

  if (!data) return <Shell back={{ href: "/leagues", label: "My leagues" }}>
    <p role="status">{loadError || "Opening your league…"}</p>
    {loadError && <p><button type="button" onClick={refresh}>Try again</button> <Link href="/leagues">My leagues</Link></p>}
  </Shell>;

  const { season, phase, me } = data;
  // Which week a draft is written for. Before the season it is a head start: season 0, week 1.
  const openWeek = season && phase === "active" ? { season: season.seq, week: season.week } : { season: 0, week: 1 };
  const nickname = (member: string) => data.members.find(m => m.id === member)?.nickname ?? "Former player";
  const who = (member: string) => member === me ? "You" : nickname(member);
  const colour = (member: string | null) => seatColour(data.members.find(m => m.id === member)?.seat ?? null);
  const current = data.places[place];
  const rows = rowsFor(data, current);
  const pins = data.places.map(p => ({
    idx: p.idx, label: p.label, lat: p.lat, lon: p.lon, radius: p.radius, polygon: areaByKey(p.area)?.polygon, colour: colour(p.holder), status: statusOf(data, p),
    initials: p.holder ? nickname(p.holder).slice(0, 2).toUpperCase() : "?",
    faces: p.ranking.filter(r => r.metres > 0).map(r => ({ title: `${who(r.member)} · ${km(r.metres)} km`, src: data.members.find(m => m.id === r.member)?.avatar ?? null, initial: nickname(r.member).slice(0, 1).toUpperCase(), colour: colour(r.member), holder: r.member === p.holder })),
  }));
  const points = (member: string) => data.table.find(r => r.member === member)?.points ?? 0;
  // The areas where GPS distance counts. A place without a pin takes typed distance only.
  const zones = data.places.map(p => {
    const area = areaByKey(p.area);
    if (p.lat === null || p.lon === null || (!area && !p.radius)) return null;
    return { lat: p.lat, lon: p.lon, radius: p.radius ?? 0, polygon: area?.polygon, label: p.label };
  });
  const gps = canTrack() && zones.some(Boolean);
  const winnerLine = data.winners.length
    ? `${data.winners.map(who).join(" and ")} ${data.winners.length > 1 || data.winners[0] === me ? "take" : "takes"} the season`
    : "No winner this season";
  const deadline = season && new Date(season.endsAt).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  // The place you are closest to taking: open and tied places first, then the smallest gap.
  const chances = data.places.map(p => ({ place: p, rows: rowsFor(data, p), need: shortfall(rowsFor(data, p), me) }))
    .filter(c => c.need !== null).sort((a, b) => a.need! - b.need!);
  const nearest = chances[0];
  function goTo(idx: number) { setPlace(idx); setFocusOn({ target: gps ? "start-gps" : "distance" }); }
  const hoursLeft = season && phase === "active" ? (new Date(season.endsAt).getTime() - boardTime) / 3_600_000 : null;
  const outing = (entry: Entry) => data.entries.length - data.entries.findIndex(e => e.id === entry.id);

  async function act(work: () => Promise<unknown>) {
    setBusy(true); setNotice("");
    try { await work(); return await refresh() ?? true; }
    catch (e) {
      setNotice((e as Error).message);
      if (["week_over", "conflict"].includes((e as ApiError).code)) await refresh();
      return null;
    } finally { setBusy(false); }
  }

  function startEdit(entry: Entry) {
    setTyping(true); setEditing(entry); setPlace(entry.place); setDistance(String(entry.metres / 1000)); setNotice("");
    setFocusOn({ target: "distance" });
  }
  function cancelEdit() {
    if (editing) setFocusOn({ target: `edit-${editing.id}` });
    setEditing(null); setDistance("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (phase === "finished") return;
    const value = distance.trim().replace(",", ".");
    const base = { ...openWeek, place, km: value };
    const edited = editing;
    let result: { passed: string[]; took: boolean } | undefined;
    const board = await act(async () => {
      if (edited) return api(`/leagues/${id}/entries/${edited.id}`, "PATCH", { ...base, version: edited.version });
      // An unchanged draft keeps its ID, so retrying after a dropped connection cannot count twice.
      const body = JSON.stringify(base);
      if (draft.current.body !== body) draft.current = { id: requestId(), body };
      result = await api(`/leagues/${id}/entries`, "POST", { ...base, submissionId: draft.current.id });
    });
    if (!board) { setFocusOn({ target: "distance" }); return; }
    draft.current = { id: "", body: "" };
    setDistance(""); setEditing(null);
    const saved = edited ? "Outing corrected." : `${value} km logged at ${current.label}.`;
    if (board !== true) {
      const updated = rowsFor(board, board.places[place]);
      setNotice(`${saved} You have ${km(updated.find(r => r.id === board.me)!.metres)} km there. ${statusOf(board, board.places[place])}.`);
    } else setNotice(saved);
    if (edited) setFocusOn({ target: `edit-${edited.id}` });
    else if (result?.took) celebrate(current.label, result.passed);
  }

  function celebrate(place: string, passed: string[]) {
    setWin({ place, passed });
    // Fetched now, so sharing stays inside the tap that the share sheet requires.
    api<{ line: string | null }>(`/leagues/${id}/taunt`, "POST", {}).then(({ line }) => { if (line) setWin(old => old && { ...old, line }); }, () => {});
  }

  function outingSaved(result: Saved, duration: number) {
    setTracking(false);
    setResumable(false);
    setRecap({ result, duration });
    window.scrollTo(0, 0);
    if (result.saved.length) setPlace(result.saved[0].place);
    void refresh();
  }

  function startOuting() {
    // iPhone only shares motion, which the step count needs, if asked from a tap.
    (window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission?.().catch(() => {});
    track("gps_started", id); setTrace(null); setNotice(""); setTracking(true); window.scrollTo(0, 0); }

  // One tap to remind the group, with the standings in the message.
  const nudgeText = () => {
    const held = data.places.map(p => p.holder ? `${nickname(p.holder)} holds ${p.label}` : `${p.label} is open`).join(", ");
    return `Week ${season!.week} of ${data.name} closes ${deadline}. ${held}. Who’s going out? ${location.origin}/play/leagues/${id}`;
  };

  async function newLink() {
    await act(async () => {
      const { invite } = await api<{ invite: string }>(`/leagues/${id}/invite`, "POST", {});
      sessionStorage.setItem(`whorunshere.link.${id}`, invite);
      setLink(await makeLink(invite));
    });
  }

  const leader = current.holder && current.holder !== me ? current.ranking[0] : null;
  // Waiting: dare the friend with the captain's biggest head start.
  const best = phase === "waiting" ? data.places.map(p => ({ p, metres: p.ranking.find(r => r.member === me)?.metres ?? 0 })).sort((a, b) => b.metres - a.metres)[0] : null;
  const inviteText = best?.metres
    ? `I’ve already got ${km(best.metres)} km at ${best.p.label}. Join ${data.name} on Who Runs Here and try to take it off me. Walk or run, every km counts: ${link}`
    : leader
    ? `${nickname(leader.member)} has ${km(leader.metres)} km at ${current.label} this week. Can you take it? Walk or run, every km counts. Join ${data.name} on Who Runs Here: ${link}`
    : `Join ${data.name}. We’re playing for ${current.label} this week. Walk or run with us: ${link}`;
  const invite = data.canInvite && <InvitePanel league={id}
    title="Invite your first friend"
    note="Week 1 starts the moment they join. They’ll see your head start."
    link={link} message={inviteText} busy={busy} onNewLink={newLink}/>;
  const canLog = phase === "active" || phase === "waiting";

  if (recap) {
    const { result, duration } = recap;
    const takeover = result.takeovers[0];
    const credited = result.saved.reduce((sum, entry) => sum + entry.metres, 0);
    const title = takeover ? "You took " + takeover.place + "!" : result.replayed ? "Already saved" :
      credited ? "You gained ground." : result.walked ? "You got moving." : "Walk complete";
    return <main className="rw walk-mode">
      <div className="walk-recap">
        <Mark size={54}/>
        <p>Walk complete · {clock(duration)}</p>
        <h1>{title}</h1>
        {!result.replayed && <>
          <strong>{walkDistance(result.walked)}</strong>
          <p>Walked in total</p>
          {credited ? <ul>{result.saved.map(entry => <li key={entry.place}>
            <span>{data.places[entry.place].label}</span><b>+{walkDistance(entry.metres)}</b>
          </li>)}</ul> : <p>{result.personalOnly ? "Motion access is required for this league." : result.walked ? "Only distance inside a league place goes on the board." : "GPS didn’t pick up enough movement to add distance."}</p>}
        </>}
        <p>Saved to <Link href="/account">Me · Your walks</Link></p>
        {takeover && <button type="button" className="rw-secondary" onClick={async () => {
          track("picture_shared", id);
          setNotice(await shareTakeover(takeover.place, nickname(me), colour(me), "I took " + takeover.place + ". Come and take it back."));
        }}>Share takeover</button>}
        {notice && <p role="status">{notice}</p>}
        <button type="button" onClick={() => { setRecap(null); setFocusOn({ target: "start-gps" }); }}>Back to league</button>
      </div>
    </main>;
  }

  if (tracking) return <main className="rw walk-mode">
    <LiveOuting gpsOnly={data.gpsOnly} league={id} zones={zones} mapZones={pins} week={openWeek} colour={colour(me)} onSaved={outingSaved}
      onClose={() => { setTracking(false); setResumable(false); }}/>
  </main>;

  const typedForm = () => <form onSubmit={submit}>
          {editing && <p className="rw-editing" id="editing-note">Editing outing {outing(editing)}: {km(editing.metres)} km at {data.places[editing.place].label}.{editing.place !== place && ` Saving moves it to ${current.label}.`}</p>}
          <label>Distance at this place (km)<input ref={input} required inputMode="decimal" placeholder="1.5" value={distance} aria-describedby={editing ? "editing-note" : "take-rule log-rule"} onChange={e => setDistance(e.target.value)}/></label>
          <div className="rw-actions">
            <button disabled={busy}>{busy ? "Saving…" : editing ? "Save change" : "Log distance"}</button>
            {editing && <button type="button" className="rw-secondary" onClick={cancelEdit}>Cancel</button>}
          </div>
          <p className="rw-note" id="log-rule">Enter just the distance you covered here on this outing. Typed distance is marked unverified for everyone.</p>
        </form>;

  const players = data.members.filter(m => !m.gone).sort((a, b) => b.weekMetres - a.weekMetres);
  const active = players.filter(m => m.weekMetres > 0).length;
  // Only people who have gone somewhere here, and you: ten empty rows would bury the race.
  const shown = rows.filter(r => r.metres > 0 || r.id === me);

  return <Shell back={{ href: "/leagues", label: "My leagues" }}>
    <div className="rw-league-head">
      <div>
        <p className="rw-league-name">{data.name}</p>
        <p>{phase === "active" ? `Season ${season!.seq} · Week ${season!.week} of 4 · Closes ${deadline}` : phase === "waiting" ? "Not started yet" : `Season ${season!.seq} finished`}</p>
      </div>
      <Link className="rw-button rw-secondary" href={`/play/leagues/${id}/settings`} transitionTypes={["nav-forward"]}>{data.captain ? "Settings" : "League info"}</Link>
    </div>
    <div className="rw-week">
      {phase === "active" ? nearest ? <>
        <h1>{nearest.need ? <>More than {km(nearest.need)} km takes {nearest.place.label}</> : <>Any distance takes {nearest.place.label}</>}</h1>
        {nearest.place.idx !== place && <p><button type="button" className="rw-link" onClick={() => goTo(nearest.place.idx)}>Log it there</button></p>}
      </> : <h1>You hold all {data.places.length} places</h1> : <>
        <h1>{phase === "waiting" ? "Get a head start" : winnerLine}</h1>
        {phase === "waiting" && <p>Log distance now. It counts in week 1, and the four weeks start when your first friend joins.</p>}
      </>}
      {phase === "finished" && <button type="button" disabled={busy} onClick={() => act(() => api(`/leagues/${id}/seasons`, "POST", { after: season!.seq }))}>Start the next season</button>}
    </div>
    {loadError && <p role="alert" className="rw-problem">{loadError} <button type="button" className="rw-link" onClick={refresh}>Try again</button></p>}
    {notice && <p role="status" className="rw-target">{notice}</p>}
    {canLog && gps && <div className="walk-start">
      <button type="button" id="start-gps" onClick={startOuting}>{resumable ? "Resume walk" : "Start"}</button>
      <p className="rw-note">Allow location and motion. Keep this screen open and unlocked.</p>
      <InstallHint/>
    </div>}
    <SaveLeague league={id}/>

    {hoursLeft !== null && hoursLeft <= 24 && <section className="rw-nudge" aria-labelledby="nudge-title">
      <h2 id="nudge-title">Week {season!.week} closes in {Math.max(1, Math.round(hoursLeft))} h</h2>
      <p>Points go to whoever holds each place when it closes.</p>
      <button type="button" onClick={() => { track("nudge_shared", id); share(nudgeText()); }}>Nudge the group</button>
    </section>}

    <div className="rw-board">
      <div className="rw-mapside">
        <RealMap zones={pins} selected={place} onSelect={setPlace} trace={trace?.track} traceColour={colour(me)} locate panel={close => <>
          <p><strong>{current.label}</strong> {statusOf(data, current)}</p>
          <p>{situation(rows, me)} <strong>{phase === "active" ? nextStep(rows, me) : ""}</strong></p>
          <button type="button" onClick={close}>Back to board</button>
        </>}/>
        {trace && <p className="rw-note">Your route inside {data.places[trace.place].label}: {km(trace.metres)} km. Only you can see it. <button type="button" className="rw-link" onClick={() => setTrace(null)}>Hide</button></p>}
      </div>
      <section className="rw-place" data-state={cardState(rows, me)} aria-labelledby="place-name">
        <div className="rw-selector" role="group" aria-label="Places">{data.places.map(p => <button type="button" key={p.idx} aria-pressed={p.idx === place} onClick={() => setPlace(p.idx)}>
          <span><i style={{ background: colour(p.holder) }}/>{p.label}</span>
          <small>{p.holder ? who(p.holder) : p.ranking[0]?.metres ? "Tied" : "Open"}</small>
        </button>)}</div>
        <h2 id="place-name"><Mark size={34} dot={colour(current.holder)}/>{current.label}</h2>
        {areaByKey(current.area) && <p className="rw-note">{areaByKey(current.area)!.covers}</p>}
        <p className="rw-status">{statusOf(data, current)}</p>
        <Ranking rows={shown} me={me}/>
        {phase === "active" && <p className="rw-target" id="take-rule">{situation(rows, me)} <strong>{nextStep(rows, me)}</strong></p>}
        {phase === "waiting" && <p className="rw-target" id="take-rule">Head start: <strong>whatever you log here, your friend has to beat in week 1.</strong></p>}

        {canLog && data.gpsOnly && !gps && <p className="rw-note">This league counts GPS outings only. Open it on a phone browser that can share your location.</p>}
        {canLog && !data.gpsOnly && (gps ? <details className="rw-typed" open={typing} onToggle={e => setTyping((e.target as HTMLDetailsElement).open)}>
          <summary>Type a distance instead <span>counts as unverified</span></summary>
          {typedForm()}
        </details> : typedForm())}


      </section>
    </div>

    {phase === "waiting" && invite}

    <section className="rw-members" aria-labelledby="members-title">
      <div>
        <h2 id="members-title">Players</h2>
        <p>{phase === "finished" ? `${players.length} in the league` : `${active} of ${players.length} active this week`}</p>
        {data.canInvite && phase !== "waiting" && <Link href={`/play/leagues/${id}/settings#add`}>Add people</Link>}
      </div>
      <ul className="rw-roster">{players.map(m => {
        const holds = data.places.filter(p => p.holder === m.id).length;
        return <li key={m.id} data-active={m.weekMetres > 0 || undefined}>
          <Avatar src={m.avatar} name={m.nickname} colour={seatColour(m.seat)} size={44}/>
          <span><strong>{m.nickname}{m.id === me ? " (you)" : ""}{m.captain && <em>Captain</em>}</strong><small>{activity(m)}</small></span>
          <b>{holds ? `Holds ${holds}` : ""}{season && <small>{points(m.id)} {points(m.id) === 1 ? "point" : "points"}</small>}</b>
        </li>;
      })}</ul>
      {players.some(m => m.id === me && !m.avatar) && <p className="rw-note"><Link href="/settings">Add your photo</Link> so friends see your face on the map.</p>}
    </section>

    {data.entries.length > 0 && <section><h2>{phase === "waiting" ? "Your head start" : "Your outings this week"}</h2><ul>{data.entries.map(e => <li key={e.id}>
      <span>Outing {outing(e)}: {km(e.metres)} km at {data.places[e.place].label} <small className={e.verified ? "rw-badge rw-verified" : "rw-badge"}>{e.verified ? "GPS" : "Unverified"}</small></span>
      <span className="rw-actions">
        {e.verified
          ? e.track && e.track.length > 1 && <button type="button" className="rw-link" aria-label={`Show the route of outing ${outing(e)}`} onClick={() => { setTrace(e); setPlace(e.place); }}>Show route</button>
          : <button type="button" id={`edit-${e.id}`} className="rw-link" aria-label={`Edit outing ${outing(e)}`} onClick={() => startEdit(e)}>Edit</button>}
        <button type="button" className="rw-link" disabled={busy} aria-label={`Delete outing ${outing(e)}`} onClick={async () => {
          if (confirm(`Delete ${km(e.metres)} km at ${data.places[e.place].label}?`) && await act(() => api(`/leagues/${id}/entries/${e.id}`, "DELETE", { ...openWeek, version: e.version }))) { setNotice("Outing deleted."); setFocusOn({ target: "outings-done" }); }
        }}>Delete</button>
      </span>
    </li>)}</ul></section>}
    <span id="outings-done" tabIndex={-1} className="rw-hidden">Outing list updated</span>

    {phase === "finished" && <section><h2>Final season table</h2>
      <ol>{data.table.map(r => <li key={r.member}><span>{who(r.member)}</span><span>{r.points} {r.points === 1 ? "point" : "points"}</span></li>)}</ol>
    </section>}

    {data.recaps.length > 0 && <details className="rw-soon"><summary>Weekly results</summary>{data.recaps.map(r => {
      const summary = r.holders.map((h, i) => `${data.places[i].label}: ${h ? nickname(h) : "no holder"}`);
      return <div className="rw-recap" key={r.week}>
        <h3>Week {r.week}</h3>
        <ul>{summary.map(line => <li key={line}>{line}</li>)}</ul>
        <button type="button" className="rw-link" aria-label={`Share week ${r.week}`} onClick={() => { track("recap_shared", id); share(`${data.name}, week ${r.week} on Who Runs Here. ${summary.join(" · ")}`); }}>Share</button>
      </div>;
    })}<p className="rw-note">Sharing shows your place names to whoever you send it to.</p></details>}

    {data.history.length > 0 && <details className="rw-soon"><summary>Past seasons</summary><ul>{data.history.map(h => <li key={h.seq}><span>Season {h.seq}</span><span>{h.winners.length ? `Won by ${h.winners.map(who).join(" and ")}` : "No winner"}</span></li>)}</ul></details>}

    {win && <dialog ref={dialog} className="rw-win" aria-labelledby="win-title" onClose={() => { setWin(null); setFocusOn({ target: gps ? "start-gps" : "distance" }); }}>
      <Mark size={88} dot={colour(me)}/>
      <h2 id="win-title">You take {win.place}!</h2>
      <p>{win.passed.length ? `You passed ${win.passed.join(" and ")}.` : "It is yours until someone moves further."}</p>
      <button type="button" onClick={async () => { track("picture_shared", id); setNotice(await shareTakeover(win.place, nickname(me), colour(me), win.line ?? `I now hold ${win.place} on Who Runs Here. Come and take it back.`)); }}>Share the picture</button>
      {win.line && <p className="rw-note">“{win.line}”</p>}
      <p role="status">{notice.startsWith("Picture") ? notice : ""}</p>
      <form method="dialog"><button className="rw-link">Keep moving</button></form>
    </dialog>}
  </Shell>;
}
