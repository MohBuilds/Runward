"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Board } from "@/server/league/service";
import { AreaPreview } from "./area-preview";
import { Avatar } from "./avatar";
import { api } from "./client";
import { inviteLink } from "./invite-link";
import { InvitePanel } from "./invite-panel";
import { activity } from "./roster";
import { maxPlayers, seatColour } from "./seats";
import { PlaceEditor } from "./setup-form";
import { Shell } from "./shell";

/** Everything you set about one league. The captain manages it; everyone can see who is in and leave. */
export default function LeagueSettings({ id }: { id: string }) {
  const router = useRouter();
  const [data, setData] = useState<Board | null>(null);
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  const refresh = useCallback(async () => {
    try { setData(await api<Board>(`/leagues/${id}`)); setProblem(""); }
    catch (e) { setProblem((e as Error).message); }
  }, [id]);

  useEffect(() => {
    const start = setTimeout(() => {
      refresh();
      const token = sessionStorage.getItem(`whorunshere.link.${id}`);
      if (token) inviteLink(token).then(setLink, () => {});
    });
    return () => clearTimeout(start);
  }, [id, refresh]);

  async function act(done: string, work: () => Promise<unknown>) {
    setBusy(true); setNote(""); setProblem("");
    try { await work(); await refresh(); setNote(done); return true; }
    catch (e) { setProblem((e as Error).message); return false; }
    finally { setBusy(false); }
  }

  if (!data) return <Shell back={{ href: "/leagues", label: "My leagues" }}>
    <p role="status">{problem || "Opening league settings…"}</p>
    {problem && <p><Link href="/leagues">My leagues</Link></p>}
  </Shell>;

  const players = data.members.filter(m => !m.gone);
  const areas = data.places.every(p => p.area);
  const message = `Join ${data.name} on Who Runs Here. Walk or run with us: ${link}`;

  async function newLink() {
    await act("New link ready.", async () => {
      const { invite } = await api<{ invite: string }>(`/leagues/${id}/invite`, "POST", {});
      sessionStorage.setItem(`whorunshere.link.${id}`, invite);
      setLink(await inviteLink(invite));
    });
  }

  return <Shell back={{ href: `/play/leagues/${id}`, label: data.name }}>
    <section className="rw-settings">
      <p className="season-label">{data.captain ? "You’re the captain" : "League"}</p>
      <h1>{data.name}</h1>
      <p role="status" className="rw-note">{note}</p>
      {problem && <p role="alert" className="rw-problem">{problem}</p>}

      {data.captain && <div className="rw-setting">
        <h2>Name</h2>
        <form onSubmit={event => {
          event.preventDefault();
          const name = String(new FormData(event.currentTarget).get("name")).trim();
          if (name) act("League renamed.", () => api(`/leagues/${id}`, "PATCH", { name }));
        }}>
          <label>League name<input name="name" defaultValue={data.name} required maxLength={48}/></label>
          <button disabled={busy}>Save name</button>
        </form>
      </div>}

      <div className="rw-setting">
        <h2>Players <small>{players.length} of {maxPlayers}</small></h2>
        <ul className="rw-roster">{players.map(m => <li key={m.id}>
          <Avatar src={m.avatar} name={m.nickname} colour={seatColour(m.seat)} size={40}/>
          <span><strong>{m.nickname}{m.id === data.me ? " (you)" : ""}{m.captain && <em>Captain</em>}</strong><small>{activity(m)}</small></span>
          {data.captain && m.id !== data.me && <button type="button" className="rw-link" disabled={busy} onClick={() => {
            if (confirm(`Remove ${m.nickname} from ${data.name}? Their distance stops counting.`)) act(`${m.nickname} removed. Replace the invite link if they should not return.`, () => api(`/leagues/${id}/members/${m.id}`, "DELETE", {}));
          }}>Remove</button>}
        </li>)}</ul>
      </div>

      {data.captain && <div className="rw-setting">
        <h2>Add people</h2>
        <div>{data.canInvite
          ? <InvitePanel league={id} title="Send an invite" note="They open the link, accept the terms and they’re in." link={link} message={message} busy={busy} onNewLink={newLink}/>
          : <p className="rw-note">Joining is open during week 1 of a season, for up to {maxPlayers} players.</p>}</div>
      </div>}

      <div className="rw-setting">
        <h2>{areas ? "Areas" : "Places"}</h2>
        <div>
          {areas
            ? <><AreaPreview/><p className="rw-note">Lagos leagues play for these three areas, so there is nothing to change.</p></>
            : editing
            ? <PlaceEditor current={data.places} clearsHeadStart={data.entries.length > 0} onCancel={() => setEditing(false)} onSave={async places => {
                await api(`/leagues/${id}/places`, "PUT", { places });
                await refresh(); setEditing(false); setNote("Places saved.");
              }}/>
            : <>
              <ul className="rw-arealist">{data.places.map(p => <li key={p.idx}>{p.label}</li>)}</ul>
              {data.canEditPlaces ? <div className="rw-actions">
                <button type="button" disabled={busy} onClick={() => {
                  if (confirm("Play for the West, Mainland and Island areas instead? Head-start distance is cleared.")) act("Now playing for the three Lagos areas.", () => api(`/leagues/${id}/places`, "PUT", { areas: "lagos" }));
                }}>Use the three Lagos areas</button>
                <button type="button" className="rw-secondary" onClick={() => setEditing(true)}>Change places</button>
              </div> : <p className="rw-note">Fixed once the season has started.</p>}
            </>}
          <p className="rw-note">{data.gpsOnly ? "GPS only: every distance needs GPS and step counting." : "GPS with step counting is verified. Typed distance, and GPS without steps, counts as unverified."}</p>
        </div>
      </div>

      <div className="rw-setting">
        <h2>Leave</h2>
        <div>
          <p className="rw-note">We store nicknames, place names and distances, plus anonymous counts of actions. For a GPS outing we keep only the part of your route inside an area, and only you can see it.</p>
          <div className="rw-actions">
            <button type="button" className="rw-secondary" disabled={busy} onClick={async () => { if (confirm("Erase your entries and name from this league? Results are recalculated and you cannot return.") && await act("", () => api(`/leagues/${id}/me`, "DELETE", {}))) router.push("/leagues"); }}>Erase my data</button>
            {data.captain && <button type="button" className="rw-link" disabled={busy} onClick={async () => {
              if (!confirm("Delete this league and its history for everyone?")) return;
              setBusy(true);
              try { await api(`/leagues/${id}`, "DELETE", {}); router.push("/leagues"); }
              catch (e) { setProblem((e as Error).message); setBusy(false); }
            }}>Delete league for everyone</button>}
          </div>
        </div>
      </div>
    </section>
  </Shell>;
}
