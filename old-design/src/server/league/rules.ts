export const WEEK_MS = 168 * 60 * 60 * 1000;
export const WEEKS = 4;

export type Score = { member: string; place: number; week: number; metres: number };

/** Current week (1-4) of a season, or 5 once it has closed. Weeks are half-open. */
export function weekAt(startsAt: Date, now: Date) {
  return Math.min(WEEKS + 1, Math.max(1, Math.floor((now.getTime() - startsAt.getTime()) / WEEK_MS) + 1));
}

export const weekEnd = (startsAt: Date, week: number) => new Date(startsAt.getTime() + week * WEEK_MS);

/** Metres per member at one place in one week, highest first. Everyone is listed. */
export function ranking(scores: Score[], members: string[], place: number, week: number) {
  const totals = new Map(members.map(m => [m, 0]));
  for (const s of scores) if (s.place === place && s.week === week && totals.has(s.member)) totals.set(s.member, totals.get(s.member)! + s.metres);
  return [...totals].map(([member, metres]) => ({ member, metres })).sort((a, b) => b.metres - a.metres);
}

/** The sole positive leader, or null for an empty or tied place. */
export function holderOf(rows: { member: string; metres: number }[]) {
  if (!rows.length || rows[0].metres <= 0) return null;
  return rows[1]?.metres === rows[0].metres ? null : rows[0].member;
}

/** One point per place per closed week for its sole holder. */
export function seasonTable(scores: Score[], members: string[], places: number, closedWeeks: number) {
  const points = new Map(members.map(m => [m, 0]));
  const recaps = [];
  for (let week = 1; week <= closedWeeks; week++) {
    const holders = Array.from({ length: places }, (_, place) => holderOf(ranking(scores, members, place, week)));
    for (const h of holders) if (h) points.set(h, points.get(h)! + 1);
    recaps.push({ week, holders });
  }
  const table = [...points].map(([member, p]) => ({ member, points: p })).sort((a, b) => b.points - a.points);
  const top = table[0]?.points ?? 0;
  return { table, recaps, winners: top > 0 ? table.filter(r => r.points === top).map(r => r.member) : [] };
}

/** Exact integer metres from a kilometre string, or null. */
export function parseMetres(km: unknown) {
  if (typeof km !== "string" || !/^\d{1,3}(\.\d{1,3})?$/.test(km)) return null;
  const [whole, fraction = ""] = km.split(".");
  const metres = Number(whole) * 1000 + Number(fraction.padEnd(3, "0"));
  return metres >= 1 && metres <= 100_000 ? metres : null;
}
