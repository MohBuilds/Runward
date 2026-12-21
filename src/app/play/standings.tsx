/** The place card's shared parts, used by real boards and the home page example. */
import { km } from "./client";

export type Row = { id: string; name: string; metres: number; colour: string };
export type CardState = "empty" | "trailing" | "tied" | "leading";

export function cardState(rows: Row[], me: string): CardState {
  const top = Math.max(0, ...rows.map(r => r.metres));
  if (!top) return "empty";
  if ((rows.find(r => r.id === me)?.metres ?? 0) < top) return "trailing";
  return rows.filter(r => r.metres === top).length > 1 ? "tied" : "leading";
}

/** The distance between you and the lead, in the words of the current state. */
export function gapLine(rows: Row[], me: string) {
  const mine = rows.find(r => r.id === me)?.metres ?? 0;
  const bestOther = Math.max(0, ...rows.filter(r => r.id !== me).map(r => r.metres));
  switch (cardState(rows, me)) {
    case "empty": return "Any distance takes this place.";
    case "trailing": return `${km(bestOther - mine)} km to tie · more than ${km(bestOther - mine)} km to lead`;
    case "tied": return "Level at the top · any more distance takes the lead";
    case "leading": return `You lead by ${km(mine - bestOther)} km`;
  }
}

export function Ranking({ rows, me }: { rows: Row[]; me: string }) {
  return <ol className="rw-ranking">{rows.map(r => <li key={r.id} data-me={r.id === me || undefined}>
    <span><i style={{ background: r.colour }}/>{r.name}</span><span>{km(r.metres)} km</span>
  </li>)}</ol>;
}
