export const WEEK_MS = 168 * 60 * 60 * 1000;
export const WEEKS = 4;

export type Score = { member: string; place: number; week: number; metres: number; verified?: boolean };

/** Current week (1-4) of a season, or 5 once it has closed. Weeks are half-open. */
export function weekAt(startsAt: Date, now: Date) {
  return Math.min(WEEKS + 1, Math.max(1, Math.floor((now.getTime() - startsAt.getTime()) / WEEK_MS) + 1));
}

export const weekEnd = (startsAt: Date, week: number) => new Date(startsAt.getTime() + week * WEEK_MS);

/** Metres per member at one place in one week, highest first, with how much of it was typed rather than tracked. Everyone is listed. */
export function ranking(scores: Score[], members: string[], place: number, week: number) {
  const totals = new Map(members.map(m => [m, { metres: 0, typed: 0 }]));
  for (const s of scores) {
    const row = s.place === place && s.week === week ? totals.get(s.member) : undefined;
    if (!row) continue;
    row.metres += s.metres;
    if (!s.verified) row.typed += s.metres;
  }
  return [...totals].map(([member, t]) => ({ member, ...t })).sort((a, b) => b.metres - a.metres);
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

/* GPS outings. Pure, so the live outing screen shows exactly what the server will count. */

/**
 * One GPS reading: latitude and longitude ×100 000 (whole numbers), seconds since the outing began, accuracy in metres
 * and, from a phone that can count them, steps taken since the outing began. `resumed` is 1 on the first reading
 * after the web page was hidden (screen off, another app): no steps could be counted since the reading before it.
 */
export type Fix = [latE5: number, lonE5: number, t: number, accuracy: number, steps?: number, resumed?: number];
/** Where distance counts: a circle around a pin, or a drawn shape (then the pin only labels it). */
export type Zone = { lat: number; lon: number; radius: number; polygon?: [lat: number, lon: number][] };

export const GPS = {
  /** Readings less precise than this are ignored. */
  maxAccuracy: 40,
  /** Faster than this is not on foot (25 km/h): the reading is a jump, or a car. */
  maxSpeed: 7,
  /** Movement smaller than this, or than half the reading's accuracy, is GPS drift while standing still. */
  minStep: 10,
  /** Readings are averaged with their neighbours within this many seconds either side. */
  smoothSeconds: 10,
  /** Ground covered with fewer than one step per this many metres was ridden, not walked or run. */
  maxStride: 2.5,
  /** Steps and distance are compared over this many seconds either side: step counters report late and in bursts. */
  stepWindow: 30,
  /** A stretch missed while the page was hidden counts, in a straight line, up to this long and this fast (7 km/h). */
  maxPause: 15 * 60,
  maxPausedSpeed: 2,
  maxFixes: 8000,
  maxSeconds: 6 * 3600,
};

/** Metres between two points (haversine). */
export function metresBetween(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180, dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function inside(zone: Zone, lat: number, lon: number) {
  if (!zone.polygon) return metresBetween(zone.lat, zone.lon, lat, lon) <= zone.radius;
  // A ray cast east crosses the edge an odd number of times from inside.
  let within = false;
  zone.polygon.forEach(([aLat, aLon], i) => {
    const [bLat, bLon] = zone.polygon![(i + 1) % zone.polygon!.length];
    if ((aLat > lat) !== (bLat > lat) && lon < aLon + (bLon - aLon) * (lat - aLat) / (bLat - aLat)) within = !within;
  });
  return within;
}

/** Metres to the nearest edge of a zone, or 0 when inside it. */
export function distanceTo(zone: Zone, lat: number, lon: number) {
  if (inside(zone, lat, lon)) return 0;
  if (!zone.polygon) return metresBetween(zone.lat, zone.lon, lat, lon) - zone.radius;
  const scale = Math.cos(lat * Math.PI / 180);
  return Math.min(...zone.polygon.map(([aLat, aLon], i) => {
    const [bLat, bLon] = zone.polygon![(i + 1) % zone.polygon!.length];
    const x = (bLon - aLon) * scale, y = bLat - aLat;
    const t = Math.max(0, Math.min(1, (((lon - aLon) * scale) * x + (lat - aLat) * y) / (x * x + y * y)));
    return metresBetween(lat, lon, aLat + y * t, aLon + (bLon - aLon) * t);
  }));
}

type Reading = { lat: number; lon: number; t: number; acc: number };

/**
 * Clean readings before measuring: drop imprecise ones and single spikes, then average each
 * reading with its neighbours over a short window. Averaging cancels the jitter that makes a
 * phone lying still look like it is moving, while a real walk keeps its shape.
 */
function clean(fixes: Fix[]): Reading[] {
  const precise = fixes.filter(f => f[3] <= GPS.maxAccuracy).map(([lat, lon, t, acc]) => ({ lat: lat / 1e5, lon: lon / 1e5, t, acc: Math.max(acc, 3) }));
  const kept: Reading[] = [];
  for (const r of precise) {
    const last = kept.at(-1);
    // Faster than on foot since the last good reading, and soon after it: a spike. After a long gap, start again from here.
    if (last && r.t - last.t <= 120 && metresBetween(last.lat, last.lon, r.lat, r.lon) / Math.max(1, r.t - last.t) > GPS.maxSpeed * 2) continue;
    kept.push(r);
  }
  return kept.map(r => {
    let w = 0, lat = 0, lon = 0;
    for (const o of kept) {
      if (Math.abs(o.t - r.t) > GPS.smoothSeconds) continue;
      const weight = 1 / (o.acc * o.acc);
      w += weight; lat += o.lat * weight; lon += o.lon * weight;
    }
    return { lat: lat / w, lon: lon / w, t: r.t, acc: r.acc };
  });
}

/**
 * Distance covered inside each zone. A step counts for a zone when it starts and ends inside it.
 * Imprecise readings, drift and impossible speeds are dropped, so standing still or driving earns nothing.
 * Also returns, per zone, the points inside it: the only part of a route that is ever stored.
 */
export function zoneDistances(fixes: Fix[], zones: (Zone | null)[]) {
  const metres = zones.map(() => 0);
  const traces: [number, number][][] = zones.map(() => []);
  const moves: Move[] = [];
  let anchor: { lat: number; lon: number; t: number } | null = null;
  for (const { lat, lon, t, acc } of clean(fixes)) {
    if (!anchor) { anchor = { lat, lon, t }; continue; }
    const step = metresBetween(anchor.lat, anchor.lon, lat, lon);
    if (step < Math.max(GPS.minStep, acc / 2)) continue;
    const seconds = t - anchor.t;
    if (seconds <= 0) continue;
    if (step / seconds > GPS.maxSpeed) {
      // Too fast for feet: a car or a gap. Start again from here, counting nothing in between.
      anchor = { lat, lon, t };
      continue;
    }
    moves.push({ from: anchor, to: { lat, lon, t }, metres: step });
    anchor = { lat, lon, t };
  }
  const walked = withSteps(fixes, moves);
  for (const { from, to, metres: step } of walked) {
    zones.forEach((zone, i) => {
      if (!zone || !inside(zone, from.lat, from.lon) || !inside(zone, to.lat, to.lon)) return;
      metres[i] += step;
      const trace = traces[i];
      const last = trace.at(-1);
      if (!last || last[0] !== round5(from.lat) || last[1] !== round5(from.lon)) trace.push([round5(from.lat), round5(from.lon)]);
      trace.push([round5(to.lat), round5(to.lon)]);
    });
  }
  const sum = (list: Move[]) => list.reduce((a, m) => a + m.metres, 0);
  /** `total` is everything on foot, inside places or not; `ridden` is movement left out because no steps went with it. */
  return { metres: metres.map(Math.round), traces, total: Math.round(sum(walked)), ridden: Math.round(sum(moves) - sum(walked)) };
}

type Move = { from: { lat: number; lon: number; t: number }; to: { lat: number; lon: number; t: number }; metres: number };

/** Keeps only the movement that steps account for. Readings without a step count are all kept. */
function withSteps(fixes: Fix[], moves: Move[]) {
  if (fixes[0]?.[4] === undefined) return moves;
  const stepsAt = (t: number) => {
    let low = 0, high = fixes.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (fixes[mid][2] <= t) low = mid; else high = mid - 1;
    }
    return fixes[low][4]!;
  };
  const onFoot = (stretch: Move[]) => {
    // Moves are in time order, so the window slides: `first` to `end` are the ones near the move being judged.
    let first = 0, end = 0, near = 0;
    return stretch.filter(move => {
      while (end < stretch.length && stretch[end].from.t < move.to.t + GPS.stepWindow) near += stretch[end++].metres;
      while (stretch[first].to.t <= move.from.t - GPS.stepWindow) near -= stretch[first++].metres;
      const steps = stepsAt(stretch[end - 1].to.t) - stepsAt(stretch[first].from.t);
      return steps * GPS.maxStride >= near;
    });
  };
  // Judge each stretch between pauses by its own steps, so a pause does not spoil the walking around it.
  const pauses = fixes.flatMap((f, i) => i && f[5] ? [[fixes[i - 1][2], f[2]]] : []);
  const stretches: Move[][] = [[]], missed: Move[] = [];
  let p = 0;
  for (const move of moves) {
    while (p < pauses.length && pauses[p][1] <= move.from.t) p++;
    if (p < pauses.length && pauses[p][0] < move.to.t) { missed.push(move); stretches.push([]); }
    else stretches.at(-1)!.push(move);
  }
  const kept = stretches.map(onFoot);
  // A missed move counts only between two that were on foot: locking the phone for a ride earns nothing.
  return kept.flatMap((stretch, i) => {
    const gap = missed[i];
    if (!gap) return stretch;
    const seconds = gap.to.t - gap.from.t;
    const before = stretch.at(-1), after = kept[i + 1][0];
    const walkedOn = before && before === stretches[i].at(-1) && after && after === stretches[i + 1][0];
    return walkedOn && seconds <= GPS.maxPause && gap.metres / seconds <= GPS.maxPausedSpeed ? [...stretch, gap] : stretch;
  });
}
const round5 = (n: number) => Math.round(n * 1e5) / 1e5;

/** Checks the shape of fixes sent by a browser, or returns null. */
export function parseFixes(value: unknown): Fix[] | null {
  if (!Array.isArray(value) || value.length < 2 || value.length > GPS.maxFixes) return null;
  let last = -1;
  // Either every reading has a step count or none does.
  const size = Array.isArray(value[0]) && value[0].length === 5 ? 5 : 4;
  for (const [i, f] of value.entries()) {
    // The first reading after a pause carries a sixth number, always 1.
    const resumed = i > 0 && size === 5 && Array.isArray(f) && f.length === 6 && f[5] === 1;
    if (!Array.isArray(f) || (f.length !== size && !resumed) || !f.every(n => Number.isInteger(n))) return null;
    const [lat, lon, t, acc, steps = 0] = f as number[];
    if (steps < 0 || Math.abs(lat) > 9_000_000 || Math.abs(lon) > 18_000_000 || t < last || t > GPS.maxSeconds || acc < 0) return null;
    last = t;
  }
  return value as Fix[];
}
