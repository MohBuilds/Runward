import { createHash, randomBytes, randomUUID } from "node:crypto";
import { landmarks, radii, type PlaceInput } from "../../app/play/places.ts";
import { areaByKey, lagosAreas } from "../../app/play/areas.ts";
import { maxPlayers } from "../../app/play/seats.ts";
import { transaction, type Db } from "./db.ts";
import { bucketReady, deletePhoto, getPhoto, putPhoto } from "../photos.ts";
import { holderOf, parseFixes, parseMetres, ranking, seasonTable, weekAt, weekEnd, WEEKS, zoneDistances, type Score, type Zone } from "./rules.ts";

// Every function takes `now`, so tests can move through four weeks without a clock hook in production.
const DAY = 24 * 60 * 60 * 1000;
export const SESSION_DAYS = 60;
export const RETENTION_DAYS = 90;

export class AppError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const fail = (status: number, code: string, message: string) => new AppError(status, code, message);
const unavailable = () => fail(404, "unavailable", "This league is not available on this device.");
const inviteClosed = () => fail(410, "invite_closed", "This invitation has expired or was replaced. Ask your captain for a new link.");
const badDistance = () => fail(400, "invalid", "Enter 0.001 to 100 km, with up to three decimal places.");

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const secret = () => randomBytes(32).toString("base64url");
const isId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
const isPlace = (value: unknown): value is 0 | 1 | 2 => value === 0 || value === 1 || value === 2;

function text(value: unknown, max: number, what: string) {
  const clean = typeof value === "string" ? value.normalize("NFC").replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/\s+/g, " ").trim() : "";
  if (!clean || [...clean].length > max) throw fail(400, "invalid", `${what} must be 1 to ${max} characters.`);
  return clean;
}
function key(value: unknown) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(value)) throw fail(400, "invalid", "Missing request ID. Reload and try again.");
  return value;
}

/** Events the browser may report. Everything else is recorded by the server where it happens. */
export const clientEvents = ["start_clicked", "gps_started", "home_walk_started", "invite_shared", "invite_copied", "picture_shared", "recap_shared", "nudge_shared"] as const;
type EventName = "visitor" | "league_created" | "player_joined" | "season_started" | "outing_logged" | "head_start_logged" | "gps_outing" | "home_walk_saved" | "alerts_on" | "nudge_sent"
  | "takeover" | "season_renewed" | "recorder_paired" | (typeof clientEvents)[number];

/** Record one product event. Only random IDs and a week number: nothing a player typed. */
export async function track(db: Db, name: EventName, now: Date, ids: { league?: string | null; member?: string | null; week?: number | null } = {}) {
  await db.query("insert into events (name, league_id, member_id, week, at) values ($1,$2,$3,$4,$5)",
    [name, ids.league ?? null, ids.member ?? null, ids.week ?? null, now]);
}

/** A browser-reported event, attributed to this session's seat when it names one of its leagues. */
export async function trackFromClient(session: string, body: Record<string, unknown>, now: Date) {
  const name = clientEvents.find(e => e === body.name);
  if (!name) throw fail(400, "invalid", "Unknown event.");
  return transaction(async db => {
    const seat = isId(body.league) ? (await db.query("select id from members where league_id = $1 and session_id = $2", [body.league, session])).rows[0] : null;
    await track(db, name, now, { league: seat ? body.league as string : null, member: seat?.id ?? null });
    return { ok: true };
  });
}

export async function rateLimit(bucket: string, max: number, now: Date) {
  const window = new Date(Math.floor(now.getTime() / 3_600_000) * 3_600_000);
  const hits = await transaction(async db => (await db.query(
    "insert into rate_limits (key, window_start) values ($1, $2) on conflict (key, window_start) do update set hits = rate_limits.hits + 1 returning hits",
    [digest(bucket), window])).rows[0].hits as number);
  if (hits > max) throw fail(429, "rate_limited", "Too many attempts. Try again in an hour.");
}

export async function createSession(now: Date) {
  const token = secret();
  await transaction(async db => {
    await db.query("insert into sessions (id, token_hash, expires_at) values ($1, $2, $3)",
      [randomUUID(), digest(token), new Date(now.getTime() + SESSION_DAYS * DAY)]);
    await track(db, "visitor", now);
  });
  return token;
}

/** Returns the session ID and pushes its expiry forward, or null. */
export async function findSession(token: string | undefined, now: Date) {
  if (!token) return null;
  return transaction(async db => ((await db.query("update sessions set expires_at = $3 where token_hash = $1 and expires_at > $2 returning id",
    [digest(token), now, new Date(now.getTime() + SESSION_DAYS * DAY)])).rows[0]?.id ?? null) as string | null);
}

/**
 * The session row for a signed-in user. Leagues this browser joined as a guest move to the account,
 * unless the account already has a seat in that league.
 */
export async function accountSession(userId: string, deviceToken: string | undefined, now: Date) {
  return transaction(async db => {
    const expires = new Date(now.getTime() + SESSION_DAYS * DAY);
    const account = (await db.query(`insert into sessions (id, token_hash, expires_at, user_id) values ($1, $2, $3, $4)
      on conflict (user_id) do update set expires_at = excluded.expires_at returning id`,
      [randomUUID(), digest(secret()), expires, userId])).rows[0].id as string;
    if (deviceToken) await db.query(`update members m set session_id = $1 from sessions s
      where m.session_id = s.id and s.token_hash = $2 and s.user_id is null
        and not exists (select 1 from members mine where mine.league_id = m.league_id and mine.session_id = $1)`,
      [account, digest(deviceToken)]);
    if (deviceToken) await db.query(`update personal_walks w set session_id = $1 from sessions s
      where w.session_id = s.id and s.token_hash = $2 and s.user_id is null`, [account, digest(deviceToken)]);
    // A photo added as a guest comes along, unless the account already has one.
    if (deviceToken) await db.query(`insert into avatars (session_id, image, object_key, updated_at)
      select $1, a.image, a.object_key, a.updated_at from avatars a join sessions s on s.id = a.session_id where s.token_hash = $2 and s.user_id is null
      on conflict (session_id) do nothing`, [account, digest(deviceToken)]);
    return account;
  });
}

const coordinate = (value: unknown, limit: number) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit ? Math.round(value * 1e5) / 1e5 : null;

/**
 * Three places: a name each, plus a pin and area size for the ones the captain placed on the map.
 * Built-in landmarks always use their own pin and area. A plain string is a place with no pin.
 */
function parsePlaces(places: unknown): PlaceInput[] {
  if (!Array.isArray(places) || places.length !== 3) throw fail(400, "invalid", "Choose exactly three places.");
  const parsed = places.map(p => {
    const raw = typeof p === "string" ? { label: p } : p && typeof p === "object" ? p as Record<string, unknown> : {};
    const label = text(raw.label, 40, "Place name");
    const known = landmarks.find(l => l.label.toLowerCase() === label.toLowerCase());
    if (known && raw.lat == null && raw.lon == null) return { label: known.label, lat: known.lat, lon: known.lon, radius: known.radius };
    const lat = coordinate(raw.lat, 90), lon = coordinate(raw.lon, 180);
    const radius = radii.find(r => r.metres === raw.radius)?.metres ?? 500;
    return lat === null || lon === null ? { label, lat: null, lon: null, radius } : { label, lat, lon, radius };
  });
  if (new Set(parsed.map(p => p.label.toLowerCase())).size !== 3) throw fail(400, "invalid", "The three places must be different.");
  return parsed;
}
async function insertPlaces(db: Db, leagueId: string, places: PlaceInput[]) {
  for (const [idx, p] of places.entries())
    await db.query("insert into places (league_id, idx, label, lat, lon, radius_m, area) values ($1,$2,$3,$4,$5,$6,$7)",
      [leagueId, idx, p.label, p.lat, p.lon, p.lat === null || p.area ? null : p.radius, p.area ?? null]);
}
/** The built-in city areas when asked for by name, otherwise the captain's own three places. */
const chosenPlaces = (body: Record<string, unknown>): PlaceInput[] => body.areas === "lagos"
  ? lagosAreas.map(a => ({ label: a.label, lat: a.lat, lon: a.lon, radius: 0, area: a.key }))
  : parsePlaces(body.places);
/** Where GPS distance counts for a place, or null when it takes typed distance only. */
function zoneOf(p: PlaceRow): Zone | null {
  if (p.lat === null || p.lon === null) return null;
  const area = areaByKey(p.area);
  if (area) return { lat: p.lat, lon: p.lon, radius: 0, polygon: area.polygon };
  return p.radius ? { lat: p.lat, lon: p.lon, radius: p.radius } : null;
}
/** A GPS-only league needs every place pinned, or a place could never be played. */
function needPins(places: PlaceInput[]) {
  const loose = places.find(p => p.lat === null);
  if (loose) throw fail(400, "invalid", `Pin ${loose.label} on the map: in a GPS-only league every place needs a pin.`);
}
const gpsOnlyLeague = async (db: Db, leagueId: string) =>
  (await db.query("select gps_only from leagues where id = $1", [leagueId])).rows[0]?.gps_only === true;
type PlaceRow = { idx: number; label: string; lat: number | null; lon: number | null; radius: number | null; area: string | null };
const placesOf = async (db: Db, leagueId: string) =>
  (await db.query("select idx, label, lat, lon, radius_m as radius, area from places where league_id = $1 order by idx", [leagueId])).rows as PlaceRow[];

export async function createLeague(session: string, body: Record<string, unknown>, now: Date) {
  const requestId = key(body.requestId);
  const name = text(body.name, 48, "League name");
  const nickname = text(body.nickname, 24, "Nickname");
  const labels = chosenPlaces(body);
  const gpsOnly = body.gpsOnly === true;
  if (gpsOnly) needPins(labels);
  if (body.consent !== true) throw fail(400, "consent", "Please accept how your league data is used.");

  return transaction(async db => {
    const id = randomUUID();
    const inserted = await db.query(
      "insert into leagues (id, name, created_by, request_id, created_at, last_action_at, gps_only) values ($1,$2,$3,$4,$5,$5,$6) on conflict (created_by, request_id) do nothing",
      [id, name, session, requestId, now, gpsOnly]);
    if (!inserted.rowCount) {
      const existing = await db.query("select id from leagues where created_by = $1 and request_id = $2", [session, requestId]);
      return { id: existing.rows[0].id as string, invite: null };
    }
    await insertPlaces(db, id, labels);
    const captain = randomUUID();
    await db.query("insert into members (id, league_id, session_id, nickname, role, seat, consented_at) values ($1,$2,$3,$4,'captain',1,$5)",
      [captain, id, session, nickname, now]);
    await track(db, "league_created", now, { league: id, member: captain });
    const invite = secret();
    await db.query("insert into invites (league_id, token_hash, expires_at) values ($1,$2,$3)", [id, digest(invite), new Date(now.getTime() + 14 * DAY)]);
    return { id, invite };
  });
}

/** Lock order everywhere: the league row first, so membership, seasons and entries serialise per league. */
async function lockLeague(db: Db, id: string, now: Date) {
  const found = await db.query("update leagues set last_action_at = greatest(last_action_at, $2) where id = $1 returning id", [id, now]);
  if (!found.rowCount) throw unavailable();
}
async function membership(db: Db, leagueId: unknown, session: string) {
  if (!isId(leagueId)) throw unavailable();
  const row = (await db.query("select id, role from members where league_id = $1 and session_id = $2", [leagueId, session])).rows[0];
  if (!row) throw unavailable();
  return row as { id: string; role: string };
}
const latestSeason = async (db: Db, leagueId: string) =>
  (await db.query("select id, seq, starts_at from seasons where league_id = $1 order by seq desc limit 1", [leagueId])).rows[0] as { id: string; seq: number; starts_at: Date } | undefined;

/** Why a new player cannot join right now, or null if they can. */
async function joinBlock(db: Db, leagueId: string, now: Date) {
  const season = await latestSeason(db, leagueId);
  if (season && (season.seq > 1 || weekAt(season.starts_at, now) > 1)) return fail(410, "closed", "Joining closed after week one.");
  const seats = (await db.query("select count(*)::int as n from members where league_id = $1", [leagueId])).rows[0].n;
  return seats >= maxPlayers ? fail(409, "full", `This league already has ${maxPlayers} players.`) : null;
}

export async function join(session: string, body: Record<string, unknown>, now: Date) {
  const token = typeof body.token === "string" ? body.token : "";
  return transaction(async db => {
    const invite = (await db.query("select league_id from invites where token_hash = $1", [digest(token)])).rows[0];
    if (!invite) throw inviteClosed();
    const leagueId = invite.league_id as string;
    await lockLeague(db, leagueId, now);
    const existing = await db.query("select 1 from members where league_id = $1 and session_id = $2", [leagueId, session]);
    if (existing.rowCount) return { id: leagueId, alerts: [] as Alert[] };
    // Re-read under the lock: the captain may have replaced the link meanwhile.
    const live = await db.query("select 1 from invites where league_id = $1 and token_hash = $2 and expires_at > $3", [leagueId, digest(token), now]);
    if (!live.rowCount) throw inviteClosed();
    const blocked = await joinBlock(db, leagueId, now);
    if (blocked) throw blocked;
    const nickname = text(body.nickname, 24, "Nickname");
    if (body.consent !== true) throw fail(400, "consent", "Please accept how your league data is used.");
    const taken = await db.query("select 1 from members where league_id = $1 and lower(nickname) = lower($2)", [leagueId, nickname]);
    if (taken.rowCount) throw fail(409, "nickname_taken", "Someone in this league already uses that nickname.");
    const member = randomUUID();
    const others = (await db.query("select session_id from members where league_id = $1 and session_id is not null", [leagueId])).rows.map(r => r.session_id as string);
    const league = (await db.query("select name from leagues where id = $1", [leagueId])).rows[0].name as string;
    await db.query(`insert into members (id, league_id, session_id, nickname, role, seat, consented_at)
      select $1,$2,$3,$4,'player', min(s),$5 from generate_series(1,${maxPlayers}) s where s not in (select seat from members where league_id = $2)`,
      [member, leagueId, session, nickname, now]);
    await track(db, "player_joined", now, { league: leagueId, member });
    const count = (await db.query("select count(*)::int as n from members where league_id = $1", [leagueId])).rows[0].n;
    if (count === 2) {
      const season = randomUUID();
      const started = await db.query("insert into seasons (id, league_id, seq, starts_at) values ($1,$2,1,$3) on conflict (league_id, seq) do nothing", [season, leagueId, now]);
      if (started.rowCount) {
        // The captain's head start becomes their week 1 distance.
        await db.query("update entries set season_id = $1, week = 1 where league_id = $2 and season_id is null", [season, leagueId]);
        await track(db, "season_started", now, { league: leagueId, week: 1 });
      }
    }
    const alerts: Alert[] = others.length ? [{ sessions: others, url: `/play/leagues/${leagueId}`, title: `${nickname} joined ${league}`,
      body: count === 2 ? "Week 1 has started. Every kilometre counts from now." : "One more player to beat this season." }] : [];
    return { id: leagueId, alerts };
  });
}

/**
 * What an invitation shows before anyone joins: the league, who is in it and the three places,
 * with this week's leaders once the season has started. Anyone holding the link may see this.
 */
export async function invitePreview(token: unknown, session: string | null, now: Date) {
  return transaction(async db => {
    const invite = typeof token === "string" ? (await db.query("select league_id from invites where token_hash = $1 and expires_at > $2", [digest(token), now])).rows[0] : null;
    if (!invite) throw inviteClosed();
    const leagueId = invite.league_id as string;
    const league = (await db.query("select name, gps_only from leagues where id = $1", [leagueId])).rows[0];
    if (!league) throw inviteClosed();
    const members = (await db.query("select id, nickname, role, seat, session_id from members where league_id = $1 order by seat", [leagueId])).rows as { id: string; nickname: string; role: string; seat: number; session_id: string | null }[];
    const places = await placesOf(db, leagueId);
    const season = await latestSeason(db, leagueId);
    // Before the season, the captain's head start is what the friend is invited to beat.
    const week = season ? weekAt(season.starts_at, now) : 1;
    const scores = !season ? await headStartOf(db, leagueId) : week <= WEEKS ? await scoresOf(db, season.id) : [];
    const ids = members.map(m => m.id);
    const seatOf = (id: string | null) => members.find(m => m.id === id)?.seat ?? null;
    const blocked = await joinBlock(db, leagueId, now);
    return {
      name: league.name as string,
      gpsOnly: league.gps_only as boolean,
      member: session ? members.some(m => m.session_id === session) ? leagueId : null : null,
      captain: members.find(m => m.role === "captain")?.nickname ?? null,
      players: members.map(m => ({ nickname: m.nickname, seat: m.seat })),
      week: season && week <= WEEKS ? week : null,
      joinBy: season ? weekEnd(season.starts_at, 1).toISOString() : null,
      open: !blocked,
      reason: blocked?.message ?? null,
      places: places.map(p => {
        const rows = ranking(scores, ids, p.idx, week);
        const holder = holderOf(rows);
        return { idx: p.idx, label: p.label, lat: p.lat, lon: p.lon, radius: p.radius, area: p.area, holder: holder ? members.find(m => m.id === holder)!.nickname : null, seat: seatOf(holder), metres: rows[0]?.metres ?? 0 };
      }),
    };
  }, true);
}

/** The captain may change the three places until a friend joins and the season starts. */
export async function updatePlaces(session: string, leagueId: string, body: Record<string, unknown>, now: Date) {
  const labels = chosenPlaces(body);
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    if (me.role !== "captain") throw fail(403, "captain_only", "Only the captain can change the places.");
    if (await latestSeason(db, leagueId)) throw fail(409, "started", "The season has started, so the places are fixed.");
    // Saving plain places over drawn areas would shrink them to small circles.
    if (body.areas !== "lagos" && (await placesOf(db, leagueId)).some(p => p.area)) throw fail(409, "areas", "This league plays for the Lagos areas, which are fixed.");
    if (await gpsOnlyLeague(db, leagueId)) needPins(labels);
    // Head-start distance belongs to the old places, so it goes with them (entries cascade from places).
    await db.query("delete from places where league_id = $1", [leagueId]);
    await insertPlaces(db, leagueId, labels);
    return { ok: true };
  });
}

export async function rotateInvite(session: string, leagueId: string, now: Date) {
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    if (me.role !== "captain") throw fail(403, "captain_only", "Only the captain can create invitations.");
    const blocked = await joinBlock(db, leagueId, now);
    if (blocked) throw blocked;
    const invite = secret();
    await db.query(`insert into invites (league_id, token_hash, expires_at) values ($1,$2,$3)
      on conflict (league_id) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at`,
      [leagueId, digest(invite), new Date(now.getTime() + 14 * DAY)]);
    return { invite };
  });
}

const scoresOf = async (db: Db, seasonId: string): Promise<Score[]> =>
  (await db.query("select member_id as member, place_idx as place, week, metres, verified from entries where season_id = $1 and deleted_at is null", [seasonId])).rows;
/** The captain's distance from before the season, counted as week 1. */
const headStartOf = async (db: Db, leagueId: string): Promise<Score[]> =>
  (await db.query("select member_id as member, place_idx as place, 1 as week, metres, verified from entries where league_id = $1 and season_id is null and deleted_at is null", [leagueId])).rows;
const membersOf = async (db: Db, leagueId: string) =>
  (await db.query(`select m.id, m.nickname, m.seat, m.role, m.session_id is null as gone, a.updated_at,
       (select max(e.created_at) from entries e where e.member_id = m.id and e.deleted_at is null) as last_at
     from members m left join avatars a on a.session_id = m.session_id where m.league_id = $1 order by m.seat`, [leagueId]))
    .rows.map(r => ({
      id: r.id as string, nickname: r.nickname as string, seat: r.seat as number, captain: r.role === "captain", gone: r.gone as boolean,
      lastAt: r.last_at ? (r.last_at as Date).toISOString() : null,
      avatar: r.updated_at ? `/api/play/avatar/${r.id}?v=${(r.updated_at as Date).getTime()}` : null,
    }));

/**
 * The open week, provided the draft was written for it. No backdating.
 * Before the season starts the draft names season 0, week 1: a head start, with no season row yet.
 */
async function openWeek(db: Db, leagueId: string, body: Record<string, unknown>, now: Date) {
  const season = await latestSeason(db, leagueId);
  if (!season) {
    if (body.season !== 0 || body.week !== 1) throw fail(409, "conflict", "Refresh and try again.");
    return { season: null, week: 1 };
  }
  if (body.season === 0) throw fail(409, "week_over", "Your friend just joined, so week 1 has begun. Check the board, then log again.");
  const week = weekAt(season.starts_at, now);
  if (week > WEEKS || body.season !== season.seq || body.week !== week) throw fail(409, "week_over", "That week has closed. Check the new board before adding distance.");
  return { season, week };
}

/** A push alert for some players' browsers. Sent after the response, so it never slows a save. */
export type Alert = { sessions: string[]; title: string; body: string; url: string };
type Credit = { place: number; metres: number; verified: boolean; track: [number, number][] | null; submissionId: string };

/**
 * Save distance at one or more places in the open week (or as a head start) and work out who was passed.
 * Shared by typed entries and GPS outings, so a takeover reads the same either way.
 */
async function credit(db: Db, leagueId: string, me: { id: string }, season: { id: string } | null, week: number, credits: Credit[], original: string, now: Date) {
  const members = (await db.query("select id, nickname, session_id from members where league_id = $1 order by seat", [leagueId])).rows as { id: string; nickname: string; session_id: string | null }[];
  const ids = members.map(m => m.id);
  const places = await placesOf(db, leagueId);
  const league = (await db.query("select name from leagues where id = $1", [leagueId])).rows[0].name as string;
  const scores = () => season ? scoresOf(db, season.id) : headStartOf(db, leagueId);
  const takeovers: { place: string; passed: string[] }[] = [];
  const alerts: Alert[] = [];
  const myName = members.find(m => m.id === me.id)!.nickname;
  for (const c of credits) {
    const before = ranking(await scores(), ids, c.place, week);
    await db.query(`insert into entries (id, league_id, season_id, week, member_id, place_idx, metres, submission_id, original, created_at, verified, track)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [randomUUID(), leagueId, season?.id ?? null, week, me.id, c.place, c.metres, c.submissionId, original, now, c.verified, c.track && JSON.stringify(c.track)]);
    const after = ranking(await scores(), ids, c.place, week);
    const total = (rows: typeof before, id: string) => rows.find(r => r.member === id)!.metres;
    const passed = members.filter(m => m.id !== me.id && total(before, m.id) > 0 && total(before, m.id) >= total(before, me.id) && total(after, me.id) > total(after, m.id));
    // Alone before the season there is nobody to take a place from, so no takeover moment.
    if (!season || holderOf(after) !== me.id || holderOf(before) === me.id) continue;
    const label = places[c.place].label;
    takeovers.push({ place: label, passed: passed.map(m => m.nickname) });
    await track(db, "takeover", now, { league: leagueId, member: me.id, week });
    // Tell whoever led before: the holder, or everyone level at the top.
    const lost = passed.filter(m => m.session_id && total(before, m.id) === before[0].metres);
    if (lost.length) alerts.push({
      sessions: lost.map(m => m.session_id!), url: `/play/leagues/${leagueId}`,
      title: `${myName} took ${label}`,
      body: `${myName} has ${(total(after, me.id) / 1000).toLocaleString("en", { maximumFractionDigits: 2 })} km there in ${league}. Go further to take it back.`,
    });
  }
  // A head start is counted as one whichever way it was logged; in a season, GPS and typed outings are told apart.
  await track(db, !season ? "head_start_logged" : credits.some(c => c.verified) ? "gps_outing" : "outing_logged", now, { league: leagueId, member: me.id, week: season ? week : null });
  return { takeovers, alerts };
}

export async function addEntry(session: string, leagueId: string, body: Record<string, unknown>, now: Date) {
  const submissionId = key(body.submissionId);
  const metres = parseMetres(body.km);
  const place = body.place;
  if (metres === null) throw badDistance();
  if (!isPlace(place)) throw fail(400, "invalid", "Choose a place.");
  const original = JSON.stringify([body.season, body.week, place, metres]);
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    const earlier = (await db.query("select original from entries where member_id = $1 and submission_id = $2", [me.id, submissionId])).rows[0];
    if (earlier) {
      if (earlier.original !== original) throw fail(409, "conflict", "That submission was already saved with different details.");
      return { replayed: true, passed: [] as string[], took: false, alerts: [] as Alert[] };
    }
    if (await gpsOnlyLeague(db, leagueId)) throw fail(409, "gps_only", "This league counts GPS outings only. Start a GPS outing instead.");
    const { season, week } = await openWeek(db, leagueId, body, now);
    const { takeovers, alerts } = await credit(db, leagueId, me, season, week, [{ place, metres, verified: false, track: null, submissionId }], original, now);
    return { replayed: false, passed: takeovers[0]?.passed ?? [], took: takeovers.length > 0, alerts };
  });
}

/**
 * A GPS outing: the server measures the distance inside each place's area from the raw readings,
 * so what counts never depends on what the browser claims it covered.
 */
export async function addOuting(session: string, leagueId: string, body: Record<string, unknown>, now: Date) {
  const submissionId = key(body.submissionId);
  const fixes = parseFixes(body.fixes);
  if (!fixes) throw fail(400, "invalid", "That GPS recording could not be read.");
  // A fingerprint only: the last reading may be outside every place, so it is never stored as it is.
  const original = digest(JSON.stringify([body.season, body.week, fixes.length, fixes.at(-1)]));
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    const previous = (await db.query(
      "select original, metres from personal_walks where member_id = $1 and submission_id = $2",
      [me.id, submissionId])).rows[0];
    if (previous) {
      if (previous.original !== original) throw fail(409, "conflict", "That walk was already saved with different details.");
      return { replayed: true, walked: previous.metres as number, saved: [] as { place: number; metres: number }[], takeovers: [] as { place: string; passed: string[] }[], alerts: [] as Alert[] };
    }
    const earlier = (await db.query("select original from entries where member_id = $1 and left(submission_id, length($2)) = $2 limit 1", [me.id, submissionId + "-"])).rows[0];
    if (earlier) {
      if (earlier.original !== original) throw fail(409, "conflict", "That outing was already saved with different details.");
      return { replayed: true, walked: 0, saved: [], takeovers: [], alerts: [] };
    }
    const { season, week } = await openWeek(db, leagueId, body, now);
    const places = await placesOf(db, leagueId);
    const zones = places.map(zoneOf);
    // Without a step count nobody can tell a run from a ride in traffic, so that distance is not verified.
    const verified = fixes[0].length === 5;
    const personalOnly = !verified && await gpsOnlyLeague(db, leagueId);
    const { metres, traces, total: walked } = zoneDistances(fixes, zones);
    await db.query(
      "insert into personal_walks (session_id, member_id, submission_id, finished_at, metres, original) values ($1,$2,$3,$4,$5,$6)",
      [session, me.id, submissionId, now, walked, original]);
    if (personalOnly) return { replayed: false, walked, personalOnly, saved: [], takeovers: [], alerts: [] };
    // Under 10 m is drift, not an outing.
    const credits = metres.map((m, place) => ({ place, metres: m, verified, track: traces[place], submissionId: `${submissionId}-${place}` }))
      .filter(c => c.metres >= 10 && c.metres <= 100_000);
    if (!credits.length) return { replayed: false, walked, saved: [], takeovers: [], alerts: [] };
    const { takeovers, alerts } = await credit(db, leagueId, me, season, week, credits, original, now);
    return { replayed: false, walked, saved: credits.map(c => ({ place: c.place, metres: c.metres })), takeovers, alerts };
  });
}

/** Correct (body.km, body.place) or remove one of your own entries from the open week. */
export async function changeEntry(session: string, leagueId: string, entryId: string, body: Record<string, unknown>, now: Date, remove: boolean) {
  const metres = remove ? null : parseMetres(body.km);
  if (!remove && metres === null) throw badDistance();
  if (!remove && !isPlace(body.place)) throw fail(400, "invalid", "Choose a place.");
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    const entry = isId(entryId) ? (await db.query("select season_id, week, version, verified from entries where id = $1 and league_id = $2 and member_id = $3 and deleted_at is null", [entryId, leagueId, me.id])).rows[0] : null;
    if (!entry) throw fail(404, "unavailable", "That entry is not yours or no longer exists.");
    const { season, week } = await openWeek(db, leagueId, body, now);
    if (entry.season_id !== (season?.id ?? null) || entry.week !== week) throw fail(409, "week_over", "Closed weeks cannot be edited.");
    if (entry.version !== body.version) throw fail(409, "conflict", "This entry changed on another screen. Refresh and try again.");
    if (!remove && entry.verified) throw fail(409, "verified", "GPS outings cannot be edited. Delete it if it is wrong.");
    if (remove) await db.query("update entries set deleted_at = $2, version = version + 1 where id = $1", [entryId, now]);
    else await db.query("update entries set metres = $2, place_idx = $3, version = version + 1 where id = $1", [entryId, metres, body.place]);
    return { ok: true };
  });
}

export async function renewSeason(session: string, leagueId: string, body: Record<string, unknown>, now: Date) {
  return transaction(async db => {
    await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    const season = await latestSeason(db, leagueId);
    if (!season) throw fail(409, "waiting", "The first season has not started.");
    // The caller names the season they saw finish, so two taps create one successor.
    if (body.after !== season.seq) {
      if (typeof body.after === "number" && body.after < season.seq) return { season: season.seq };
      throw fail(409, "conflict", "Refresh and try again.");
    }
    if (weekAt(season.starts_at, now) <= WEEKS) throw fail(409, "active", "This season is still running.");
    await db.query("insert into seasons (id, league_id, seq, starts_at) values ($1,$2,$3,$4)", [randomUUID(), leagueId, season.seq + 1, now]);
    await track(db, "season_renewed", now, { league: leagueId, week: 1 });
    return { season: season.seq + 1 };
  });
}

export async function deleteLeague(session: string, leagueId: string, now: Date) {
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    if (me.role !== "captain") throw fail(403, "captain_only", "Only the captain can delete the league.");
    await db.query("delete from leagues where id = $1", [leagueId]);
    return { ok: true };
  });
}

export async function renameLeague(session: string, leagueId: string, body: Record<string, unknown>, now: Date) {
  const name = text(body.name, 48, "League name");
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    if (me.role !== "captain") throw fail(403, "captain_only", "Only the captain can rename the league.");
    await db.query("update leagues set name = $2 where id = $1", [leagueId, name]);
    return { ok: true };
  });
}

/** The captain takes someone out of the league: their seat frees up and their distance no longer counts. */
export async function removeMember(session: string, leagueId: string, memberId: string, now: Date) {
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    if (me.role !== "captain") throw fail(403, "captain_only", "Only the captain can remove players.");
    if (memberId === me.id) throw fail(400, "invalid", "To leave your own league, use “Erase my data”.");
    const them = isId(memberId) ? (await db.query("select session_id from members where id = $1 and league_id = $2", [memberId, leagueId])).rows[0] : null;
    if (!them) throw fail(404, "unavailable", "That player is not in this league.");
    if (them.session_id) await db.query("delete from recorder_connections where session_id = $1 and league_id = $2", [them.session_id, leagueId]);
    await db.query("delete from events where member_id = $1", [memberId]);
    // Their entries go with them (cascade).
    await db.query("delete from members where id = $1", [memberId]);
    return { ok: true };
  });
}

/** Remove your entries and name. The seat stays so the league's history keeps its shape. */
export async function eraseMe(session: string, leagueId: string, now: Date) {
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    await lockLeague(db, leagueId, now);
    await db.query("delete from personal_walks where member_id = $1", [me.id]);
    await db.query("delete from entries where member_id = $1", [me.id]);
    await db.query("delete from events where member_id = $1", [me.id]);
    await db.query("delete from recorder_connections where session_id = $1 and league_id = $2", [session, leagueId]);
    await db.query("update members set session_id = null, role = 'player', nickname = 'Former player ' || seat where id = $1", [me.id]);
    const left = await db.query("select id, role from members where league_id = $1 and session_id is not null order by seat", [leagueId]);
    if (!left.rowCount) await db.query("delete from leagues where id = $1", [leagueId]);
    else if (me.role === "captain") await db.query("update members set role = 'captain' where id = $1", [left.rows[0].id]);
    return { ok: true };
  });
}

export async function myLeagues(session: string) {
  return transaction(async db => (await db.query(
    "select l.id, l.name from members m join leagues l on l.id = m.league_id where m.session_id = $1 order by l.last_action_at desc", [session])).rows as { id: string; name: string }[]);
}

/**
 * A returning player's leagues at a glance: where the season is, how many places they hold
 * and how far they have gone this week. The ten most recently active.
 */
export async function leagueSummaries(session: string, now: Date) {
  const leagues = (await myLeagues(session)).slice(0, 10);
  return Promise.all(leagues.map(async l => {
    const b = await board(session, l.id, now);
    return {
      id: b.id, name: b.name, phase: b.phase, week: b.season?.week ?? null, players: b.members.length,
      holds: b.places.filter(p => p.holder === b.me).length, places: b.places.length,
      metres: b.entries.reduce((sum, e) => sum + e.metres, 0),
    };
  }));
}
export type LeagueSummary = Awaited<ReturnType<typeof leagueSummaries>>[number];

/** Your own numbers across every league: distance (GPS and typed), outings, places held, and the last eight weeks. */
export async function profile(session: string, now: Date, zone = "UTC") {
  const leagues = await leagueSummaries(session, now);

  return transaction(async db => {
    const totals = (await db.query(
      `select coalesce(sum(e.metres), 0)::int as metres,
              coalesce(sum(e.metres) filter (where e.verified), 0)::int as gps,
              -- One GPS outing saves one entry per place it crossed (submission "<outing>-<place>"): count it once.
              count(distinct case when e.verified then e.member_id::text || regexp_replace(e.submission_id, '-[0-2]$', '') else e.id::text end)::int as outings
         from entries e join members m on m.id = e.member_id
        where m.session_id = $1 and e.deleted_at is null`, [session])).rows[0];
    const walks = (await db.query(
      `select coalesce(sum(metres) filter (where finished_at >= date_trunc('day', $2::timestamptz, $3)),0)::float8 as today,
              coalesce(sum(metres) filter (where finished_at >= date_trunc('week', $2::timestamptz, $3)),0)::float8 as week,
              coalesce(sum(metres),0)::float8 as total, count(*)::int as count
         from personal_walks where session_id=$1`, [session, now, zone])).rows[0] as { today: number; week: number; total: number; count: number };
    const recent = (await db.query(
      "select finished_at as finished, metres from personal_walks where session_id=$1 order by finished_at desc limit 10",
      [session])).rows as { finished: string; metres: number }[];
    // Calendar weeks in the phone's time zone, including weeks without walks.
    const weekly = (await db.query(
      `select to_char(w.week, 'YYYY-MM-DD') as week, coalesce(sum(p.metres),0)::float8 as metres
       from generate_series(date_trunc('week', $2::timestamptz at time zone $3) - interval '7 weeks',
                            date_trunc('week', $2::timestamptz at time zone $3), interval '1 week') w(week)
       left join personal_walks p on p.session_id=$1
         and p.finished_at >= (w.week at time zone $3)
         and p.finished_at < ((w.week + interval '1 week') at time zone $3)
       group by w.week order by w.week`, [session, now, zone])).rows as { week: string; metres: number }[];
    return {
      walks, recent,
      metres: totals.metres as number, gps: totals.gps as number, typed: (totals.metres - totals.gps) as number,
      outings: totals.outings as number,
      holds: leagues.reduce((sum, l) => sum + l.holds, 0),
      weekly, leagues,
    };
  }, true);
}

export async function board(session: string, leagueId: string, now: Date) {
  return transaction(async db => {
    const me = await membership(db, leagueId, session);
    const league = (await db.query("select id, name, gps_only from leagues where id = $1", [leagueId])).rows[0];
    const places = await placesOf(db, leagueId);
    const members = await membersOf(db, leagueId);
    const ids = members.map(m => m.id);
    const seasons = (await db.query("select id, seq, starts_at from seasons where league_id = $1 order by seq desc", [leagueId])).rows as { id: string; seq: number; starts_at: Date }[];
    const season = seasons[0];
    const week = season ? weekAt(season.starts_at, now) : 0;
    const phase = !season ? "waiting" as const : week > WEEKS ? "finished" as const : "active" as const;
    const scores = season ? await scoresOf(db, season.id) : await headStartOf(db, leagueId);
    // While active this is the open week; once finished it shows week four's final board; while waiting, the head start.
    const shownWeek = Math.min(Math.max(week, 1), WEEKS);
    const results = seasonTable(scores, ids, places.length, season ? Math.min(week - 1, WEEKS) : 0);
    const history = [];
    for (const past of seasons.slice(1)) {
      const r = seasonTable(await scoresOf(db, past.id), ids, places.length, WEEKS);
      history.push({ seq: past.seq, table: r.table, winners: r.winners });
    }
    type Mine = { id: string; place: number; metres: number; version: number; verified: boolean; track: [number, number][] | null }[];
    const entries = phase === "active" ? (await db.query(
      "select id, place_idx as place, metres, version, verified, track from entries where season_id = $1 and member_id = $2 and week = $3 and deleted_at is null order by created_at desc",
      [season.id, me.id, week])).rows as Mine
      : phase === "waiting" ? (await db.query(
        "select id, place_idx as place, metres, version, verified, track from entries where league_id = $1 and season_id is null and member_id = $2 and deleted_at is null order by created_at desc",
        [leagueId, me.id])).rows as Mine : [];
    return {
      id: league.id as string,
      name: league.name as string,
      gpsOnly: league.gps_only as boolean,
      phase,
      me: me.id,
      captain: me.role === "captain",
      canInvite: me.role === "captain" && !(await joinBlock(db, leagueId, now)),
      canEditPlaces: me.role === "captain" && !season,
      season: season ? { seq: season.seq, week: shownWeek, endsAt: weekEnd(season.starts_at, shownWeek).toISOString() } : null,
      // This week's distance (or head start) is what makes someone active.
      members: members.map(m => ({ ...m, weekMetres: phase === "finished" ? 0 : scores.filter(s => s.member === m.id && s.week === shownWeek).reduce((sum, s) => sum + s.metres, 0) })),
      places: places.map(p => {
        const rows = ranking(scores, ids, p.idx, shownWeek);
        return { ...p, ranking: rows, holder: holderOf(rows) };
      }),
      entries,
      recaps: results.recaps,
      table: results.table,
      winners: phase === "finished" ? results.winners : [],
      history,
    };
  }, true);
}
export type Board = Awaited<ReturnType<typeof board>>;

export async function cleanup(now: Date) {
  // Photos of expiring sessions, noted before the rows go with them.
  const keys = await transaction(async db => (await db.query(
    "select a.object_key from avatars a join sessions s on s.id = a.session_id where s.expires_at < $1", [now])).rows.map(r => r.object_key as string | null), true);
  const removed = await transaction(async db => ({
    leagues: (await db.query("delete from leagues where last_action_at < $1", [new Date(now.getTime() - RETENTION_DAYS * DAY)])).rowCount,
    sessions: (await db.query("delete from sessions where expires_at < $1", [now])).rowCount,
    limits: (await db.query("delete from rate_limits where window_start < $1", [new Date(now.getTime() - DAY)])).rowCount,
    events: (await db.query("delete from events where at < $1", [new Date(now.getTime() - 400 * DAY)])).rowCount,
    pairing: (await db.query("delete from recorder_connections where token_hash is null and pair_until < $1", [now])).rowCount,
  }));
  await forget(keys);
  return removed;
}

/**
 * The funnel, counted from events since `since`: visitors → leagues → a friend joins → logging → week 2 return.
 * Retention counts players who logged in week 1 of a season and came back to log in week 2.
 */
export async function stats(since: Date) {
  return transaction(async db => {
    const counts = Object.fromEntries((await db.query(
      "select name, count(*)::int as n from events where at >= $1 group by name order by name", [since])).rows.map(r => [r.name, r.n]));
    const funnel = (await db.query(`
      with created as (select distinct league_id from events where name = 'league_created' and at >= $1)
      select (select count(*) from created)::int as leagues_created,
        (select count(distinct e.league_id) from events e join created c using (league_id) where e.name = 'head_start_logged')::int as captains_logged_head_start,
        (select count(distinct e.league_id) from events e join created c using (league_id) where e.name = 'season_started')::int as leagues_with_a_friend,
        (select count(distinct e.league_id) from events e join created c using (league_id) where e.name in ('outing_logged', 'gps_outing') and e.week = 2)::int as leagues_active_in_week_2`,
      [since])).rows[0];
    const retention = (await db.query(`
      with weeks as (select member_id, league_id, week from events where name in ('outing_logged', 'gps_outing') and at >= $1 group by 1, 2, 3)
      select count(*) filter (where week = 1)::int as players_logged_week_1,
        count(*) filter (where week = 2 and exists (select 1 from weeks w where w.member_id = weeks.member_id and w.league_id = weeks.league_id and w.week = 1))::int as came_back_week_2
      from weeks`, [since])).rows[0];
    return { since: since.toISOString(), funnel, retention, counts };
  }, true);
}

/* Push alerts */

/** Store this browser's push subscription for this player. */
export async function savePushSubscription(session: string, body: Record<string, unknown>, now: Date) {
  const sub = body.subscription as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined;
  const endpoint = sub?.endpoint, p256dh = sub?.keys?.p256dh, auth = sub?.keys?.auth;
  if (typeof endpoint !== "string" || !/^https:\/\//.test(endpoint) || endpoint.length > 1000 || typeof p256dh !== "string" || typeof auth !== "string" || p256dh.length > 200 || auth.length > 100)
    throw fail(400, "invalid", "This browser sent an alert subscription we could not read.");
  return transaction(async db => {
    await db.query(`insert into push_subscriptions (endpoint, session_id, p256dh, auth, created_at) values ($1,$2,$3,$4,$5)
      on conflict (endpoint) do update set session_id = excluded.session_id, p256dh = excluded.p256dh, auth = excluded.auth`, [endpoint, session, p256dh, auth, now]);
    await track(db, "alerts_on", now);
    return { ok: true };
  });
}

export async function dropPushSubscription(session: string, body: Record<string, unknown>) {
  return transaction(async db => {
    await db.query("delete from push_subscriptions where session_id = $1 and endpoint = $2", [session, String(body.endpoint ?? "")]);
    return { ok: true };
  });
}

export const pushTargets = (sessions: string[]) => transaction(async db =>
  (await db.query("select endpoint, p256dh, auth from push_subscriptions where session_id = any($1::uuid[])", [sessions])).rows as { endpoint: string; p256dh: string; auth: string }[], true);

export const forgetPushEndpoint = (endpoint: string) => transaction(db => db.query("delete from push_subscriptions where endpoint = $1", [endpoint]));

/**
 * "Week closes soon" alerts for every running league whose open week ends within 24 hours.
 * Each league week is claimed once in `nudges`, so running this every hour sends each alert once.
 */
export async function dueNudges(now: Date) {
  return transaction(async db => {
    const seasons = (await db.query(`select distinct on (s.league_id) s.id, s.league_id, s.starts_at, l.name from seasons s join leagues l on l.id = s.league_id
      order by s.league_id, s.seq desc`)).rows as { id: string; league_id: string; starts_at: Date; name: string }[];
    const alerts: Alert[] = [];
    for (const season of seasons) {
      const week = weekAt(season.starts_at, now);
      if (week > WEEKS) continue;
      const left = weekEnd(season.starts_at, week).getTime() - now.getTime();
      if (left > DAY) continue;
      const claimed = await db.query("insert into nudges (season_id, week, sent_at) values ($1,$2,$3) on conflict do nothing", [season.id, week, now]);
      if (!claimed.rowCount) continue;
      const members = (await db.query("select id, session_id from members where league_id = $1 and session_id is not null", [season.league_id])).rows as { id: string; session_id: string }[];
      const ids = (await membersOf(db, season.league_id)).map(m => m.id);
      const scores = await scoresOf(db, season.id);
      const places = await placesOf(db, season.league_id);
      const hours = Math.max(1, Math.round(left / 3_600_000));
      for (const m of members) {
        const held = places.filter(p => holderOf(ranking(scores, ids, p.idx, week)) === m.id).length;
        alerts.push({ sessions: [m.session_id], url: `/play/leagues/${season.league_id}`,
          title: `Week ${week} of ${season.name} closes in ${hours} h`,
          body: held ? `You hold ${held} of ${places.length} places. Hold on to them.` : "You hold no places yet. One outing can change that." });
      }
      await track(db, "nudge_sent", now, { league: season.league_id, week });
    }
    return alerts;
  });
}

/*
 * The phone recorder: a native app that keeps recording with the screen locked.
 * The board hands out a short pairing code; the app trades it for a token tied to this seat's session and league.
 * The app then saves outings through addOuting, so the server measures them exactly like browser outings.
 */
const PAIR_MINUTES = 10;
const pairCode = () => randomBytes(6).toString("hex").toUpperCase();
const badPair = () => fail(401, "pair", "Connect the recorder with a fresh code from your league board.");

export async function recorderCode(session: string, leagueId: string, now: Date) {
  return transaction(async db => {
    await membership(db, leagueId, session);
    const code = pairCode(), until = new Date(now.getTime() + PAIR_MINUTES * 60_000);
    await db.query(
      `insert into recorder_connections (session_id, league_id, pair_hash, pair_until) values ($1,$2,$3,$4)
       on conflict (session_id, league_id) do update set pair_hash = excluded.pair_hash, pair_until = excluded.pair_until`,
      [session, leagueId, digest(code), until]);
    return { code, until: until.toISOString() };
  });
}

/** Trade a pairing code for the recorder's token. A new pairing replaces the seat's earlier recorder. */
export async function pairRecorder(code: unknown, now: Date) {
  if (typeof code !== "string" || !/^[0-9A-F]{12}$/.test(code.trim().toUpperCase())) throw badPair();
  const token = secret();
  return transaction(async db => {
    const row = (await db.query(
      "update recorder_connections set token_hash = $1, pair_hash = null, pair_until = null where pair_hash = $2 and pair_until > $3 returning session_id, league_id",
      [digest(token), digest(code.trim().toUpperCase()), now])).rows[0];
    if (!row) throw badPair();
    const me = await membership(db, row.league_id, row.session_id);
    const league = (await db.query("select name from leagues where id = $1", [row.league_id])).rows[0].name as string;
    await track(db, "recorder_paired", now, { league: row.league_id, member: me.id });
    return { token, league: row.league_id as string, name: league };
  });
}

/** The seat behind a recorder token, or a 401 telling the app to pair again. */
export async function recorderSeat(token: string | undefined, now: Date) {
  if (!token) throw badPair();
  const row = (await transaction(db => db.query(
    `select c.session_id, c.league_id from recorder_connections c join sessions s on s.id = c.session_id
     where c.token_hash = $1 and s.expires_at > $2`, [digest(token), now]), true)).rows[0];
  if (!row) throw badPair();
  return { session: row.session_id as string, league: row.league_id as string };
}

/** What the recorder needs to start: the league's name and the open week to save into. */
export async function recorderStart(session: string, leagueId: string, now: Date) {
  const info = await board(session, leagueId, now);
  if (info.phase === "finished") throw fail(409, "closed", "This season has ended. Start the next one from your league board.");
  return { name: info.name, season: info.season?.seq ?? 0, week: info.season?.week ?? 1 };
}

export async function unpairRecorder(token: string | undefined) {
  if (!token) return { ok: true };
  await transaction(db => db.query("delete from recorder_connections where token_hash = $1", [digest(token)]));
  return { ok: true };
}

const MAX_PHOTO = 120_000;

/** Store the caller's photo. Only a small JPEG is accepted: the browser resizes before sending. */
export async function setAvatar(session: string, image: unknown, now: Date) {
  const data = typeof image === "string" ? /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(image)?.[1] : undefined;
  const bytes = data ? Buffer.from(data, "base64") : null;
  if (!bytes || bytes.length > MAX_PHOTO || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw fail(400, "invalid", "That photo could not be read. Try another one.");
  const key = bucketReady() ? await putPhoto(bytes) : null;
  const old = await transaction(async db => {
    const before = (await db.query("select object_key from avatars where session_id = $1", [session])).rows[0]?.object_key as string | null;
    await db.query(`insert into avatars (session_id, image, object_key, updated_at) values ($1,$2,$3,$4)
      on conflict (session_id) do update set image = excluded.image, object_key = excluded.object_key, updated_at = excluded.updated_at`,
      [session, key ? null : bytes, key, now]);
    return before;
  });
  await forget([old]);
  return { ok: true };
}

/** Delete stored photos that no row points at any more (a guest's photo and its account copy share one). */
async function forget(keys: (string | null | undefined)[]) {
  for (const key of new Set(keys)) {
    if (!key) continue;
    const used = await transaction(async db => (await db.query("select 1 from avatars where object_key = $1", [key])).rowCount, true);
    // A photo left behind is only wasted space: never fail the player's action over it.
    if (!used) await deletePhoto(key).catch(e => console.error("photo not deleted", (e as Error).name));
  }
}

export async function removeAvatar(session: string) {
  const keys = await transaction(async db => (await db.query("delete from avatars where session_id = $1 returning object_key", [session])).rows.map(r => r.object_key as string | null));
  await forget(keys);
  return { ok: true };
}

type StoredPhoto = { image: Buffer | null; object_key: string | null } | undefined;
const photoBytes = async (row: StoredPhoto) => !row ? null : row.object_key ? getPhoto(row.object_key) : row.image;

export async function ownAvatar(session: string) {
  return photoBytes(await transaction(async db => (await db.query("select image, object_key from avatars where session_id = $1", [session])).rows[0] as StoredPhoto, true));
}

/** Another player's photo, only for someone who shares that league. */
export async function memberAvatar(session: string, memberId: string) {
  if (!isId(memberId)) return null;
  return photoBytes(await transaction(async db => (await db.query(
    `select a.image, a.object_key from members them join members me on me.league_id = them.league_id and me.session_id = $1
       join avatars a on a.session_id = them.session_id where them.id = $2`, [session, memberId])).rows[0] as StoredPhoto, true));
}
/** A home walk has one private total and zero or more independent league credits. */
export async function saveHomeWalk(session: string, body: Record<string, unknown>, now: Date) {
  const submissionId = key(body.submissionId);
  const fixes = parseFixes(body.fixes);
  if (!fixes) throw fail(400, "invalid", "That GPS recording could not be read.");
  const original = digest(JSON.stringify(fixes));
  const verified = fixes[0].length === 5;
  return transaction(async db => {
    // A standalone walk has no member seat. Use the session UUID as its submission namespace.
    await db.query("select id from sessions where id=$1 for update", [session]);
    const previous = (await db.query(
      "select original, metres from personal_walks where session_id=$1 and submission_id=$2",
      [session, submissionId])).rows[0];
    const alerts: Alert[] = [];
    const saved: { place: number; metres: number; label: string; league: string }[] = [];
    const takeovers: { place: string; passed: string[] }[] = [];
    if (previous) {
      if (previous.original !== original) throw fail(409, "conflict", "This walk was already saved with different readings.");
      return { replayed: true, walked: Number(previous.metres), saved, takeovers, alerts };
    }
    const leagues = (await db.query(
      `select l.id,l.name,m.id as member from leagues l join members m on m.league_id=l.id
       where m.session_id=$1 and ($2 or not l.gps_only) order by l.id for update of l`,
      [session, verified])).rows as { id: string; name: string; member: string }[];
    const eligible = [];
    for (const league of leagues) {
      const season = await latestSeason(db, league.id);
      const week = season ? weekAt(season.starts_at, now) : 1;
      if (week > WEEKS) continue;
      eligible.push({ league, season, week, places: await placesOf(db, league.id) });
    }
    const { total: walked, metres, traces } = zoneDistances(fixes, eligible.flatMap(item => item.places.map(zoneOf)));
    await db.query(
      "insert into personal_walks (session_id,member_id,submission_id,finished_at,metres,original) values ($1,$1,$2,$3,$4,$5)",
      [session, submissionId, now, walked, original]);
    await track(db, "home_walk_saved", now);
    let offset = 0;
    for (const { league, season, week, places } of eligible) {
      const credits: Credit[] = [];
      for (const place of places) {
        const index = offset++;
        const distance = metres[index];
        if (distance < 10 || distance > 100000) continue;
        credits.push({ place: place.idx, metres: distance, verified, track: traces[index], submissionId: submissionId + "-" + place.idx });
        saved.push({ place: place.idx, metres: distance, label: place.label, league: league.name });
      }
      if (!credits.length) continue;
      await lockLeague(db, league.id, now);
      const result = await credit(db, league.id, { id: league.member }, season ?? null, week, credits, original, now);
      takeovers.push(...result.takeovers);
      alerts.push(...result.alerts);
    }
    return { replayed: false, walked, saved, takeovers, alerts };
  });
}
