/** The place card's shared parts, used by real boards and the home page example. */
import { Avatar } from "./avatar";
import { km } from "./client";

/** One player at a place. `typed` is how much of their distance is unverified: typed in, or GPS with no step count. */
export type Row = { id: string; name: string; metres: number; colour: string; typed?: number; avatar?: string | null };
export type CardState = "empty" | "trailing" | "tied" | "leading";

export function cardState(rows: Row[], me: string): CardState {
  const top = Math.max(0, ...rows.map(r => r.metres));
  if (!top) return "empty";
  if ((rows.find(r => r.id === me)?.metres ?? 0) < top) return "trailing";
  return rows.filter(r => r.metres === top).length > 1 ? "tied" : "leading";
}

const names = (rows: Row[]) => rows.map(r => r.name).join(" and ");

/**
 * Metres you are behind the best other player, or null if you hold the place.
 * 0 means any distance takes it. A tie earns nothing, so taking a place always needs more than this.
 */
export function shortfall(rows: Row[], me: string) {
  const mine = rows.find(r => r.id === me)?.metres ?? 0;
  const bestOther = Math.max(0, ...rows.filter(r => r.id !== me).map(r => r.metres));
  return mine > bestOther ? null : bestOther - mine;
}

function standing(rows: Row[], me: string) {
  const mine = rows.find(r => r.id === me)?.metres ?? 0;
  const others = rows.filter(r => r.id !== me);
  const bestOther = Math.max(0, ...others.map(r => r.metres));
  const ahead = others.filter(r => r.metres === bestOther && bestOther > 0);
  return { state: cardState(rows, me), ahead, gap: km(Math.abs(mine - bestOther)) };
}

/** Who leads, from your side. */
export function situation(rows: Row[], me: string) {
  const { state, ahead, gap } = standing(rows, me);
  switch (state) {
    case "empty": return "Nobody has logged distance here yet.";
    case "tied": return `You’re level with ${names(ahead)}.`;
    case "trailing": return ahead.length > 1 ? `${names(ahead)} are level, ${gap} km ahead of you.` : `${names(ahead)} leads you by ${gap} km.`;
    case "leading": return ahead.length ? `You lead by ${gap} km.` : "You hold it.";
  }
}

/** Exactly what changes who holds it. */
export function nextStep(rows: Row[], me: string) {
  const { state, ahead, gap } = standing(rows, me);
  switch (state) {
    case "empty": return "Any distance takes it.";
    case "tied": return "Any more distance takes it.";
    case "trailing": return `Log more than ${gap} km to take it.`;
    case "leading": return ahead.length ? `${names(ahead)} ${ahead.length > 1 ? "need" : "needs"} more than ${gap} km to take it.` : "Nobody else has logged distance here yet.";
  }
}

export const gapLine = (rows: Row[], me: string) => `${situation(rows, me)} ${nextStep(rows, me)}`;

export function Ranking({ rows, me }: { rows: Row[]; me: string }) {
  return <ol className="rw-ranking">{rows.map(r => <li key={r.id} data-me={r.id === me || undefined}>
    <span><Avatar src={r.avatar ?? null} name={r.name} colour={r.colour} size={32}/>{r.name}</span>
    <span>{km(r.metres)} km{!!r.typed && <small className="rw-typed-share">{r.typed === r.metres ? "all unverified" : `${km(r.typed)} unverified`}</small>}</span>
  </li>)}</ol>;
}
