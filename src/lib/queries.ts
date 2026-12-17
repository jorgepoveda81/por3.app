import "server-only";
import { sql } from "./db";
import { computeStandings, type StandingRow } from "./standings";

export type Player = {
  id: string;
  name: string;
  email: string | null;
  userId: string | null;
  role: string | null;
  avatarVersion: Date | null;
};
export type TournamentSummary = {
  id: string;
  name: string;
  playedOn: Date;
  status: "open" | "in_progress" | "finished";
  format: string;
  courts: number;
  numRounds: number | null;
  maxPlayers: number | null;
  createdBy: string | null;
  pointsPerMatch: number | null;
  startTime: string | null;
  location: string | null;
  players: number;
  waitlist?: number;
  matchesTotal: number;
  matchesPlayed: number;
};
export type MatchRow = {
  id: string;
  round: number;
  court: number;
  a1: string;
  a2: string;
  b1: string;
  b2: string;
  scoreA: number | null;
  scoreB: number | null;
};

/** Invitados sin cuenta con cuántos torneos tienen. */
export async function listGuests() {
  return sql<{ id: string; name: string; tournaments: number }[]>`
    select p.id, p.name, (select count(*)::int from tournament_players tp where tp.player_id = p.id) as tournaments
    from players p where p.user_id is null order by lower(p.name)`;
}

export async function listPlayers() {
  return sql<Player[]>`
    select p.id, p.name, p.email, p.user_id as "userId", u.role, p.avatar_updated_at as "avatarVersion"
    from players p left join users u on u.id = p.user_id
    order by lower(p.name)`;
}

export async function listTournaments() {
  return sql<TournamentSummary[]>`
    select t.id, t.name, t.played_on as "playedOn", t.status, t.format, t.courts, t.num_rounds as "numRounds",
      t.max_players as "maxPlayers", t.created_by as "createdBy", t.points_per_match as "pointsPerMatch", t.start_time as "startTime", t.location,
      (select count(*)::int from tournament_players tp where tp.tournament_id = t.id and not tp.waitlist) as players,
      (select count(*)::int from tournament_players tp where tp.tournament_id = t.id and tp.waitlist) as waitlist,
      (select count(*)::int from matches m where m.tournament_id = t.id) as "matchesTotal",
      (select count(*)::int from matches m where m.tournament_id = t.id and m.score_a is not null) as "matchesPlayed"
    from tournaments t
    order by t.played_on desc, t.created_at desc`;
}

export async function getTournament(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [t] = await sql<TournamentSummary[]>`
    select t.id, t.name, t.played_on as "playedOn", t.status, t.format, t.courts, t.num_rounds as "numRounds",
      t.max_players as "maxPlayers", t.created_by as "createdBy", t.points_per_match as "pointsPerMatch", t.start_time as "startTime", t.location, 0 as players, 0 as "matchesTotal", 0 as "matchesPlayed"
    from tournaments t where t.id = ${id}`;
  if (!t) return null;
  const all = await sql<{ id: string; name: string; avatarVersion: Date | null; waitlist: boolean; activeFrom: number | null; activeUntil: number | null }[]>`
    select p.id, p.name, p.avatar_updated_at as "avatarVersion", tp.waitlist, tp.active_from as "activeFrom", tp.active_until as "activeUntil" from tournament_players tp join players p on p.id = tp.player_id
    where tp.tournament_id = ${id} order by tp.joined_at, lower(p.name)`;
  const players = all.filter((p) => !p.waitlist);
  const waitlist = all.filter((p) => p.waitlist);
  const matches = await sql<MatchRow[]>`
    select id, round, court, team_a_p1 as a1, team_a_p2 as a2, team_b_p1 as b1, team_b_p2 as b2,
      score_a as "scoreA", score_b as "scoreB"
    from matches where tournament_id = ${id} order by round, court`;
  const standings = computeStandings(
    players.map((p) => p.id),
    matches.map((m) => ({ teamA: [m.a1, m.a2], teamB: [m.b1, m.b2], scoreA: m.scoreA, scoreB: m.scoreB })),
  );
  return { tournament: t, players, waitlist, matches, standings };
}

export type Podium = { gold: number; silver: number; bronze: number };
export type RankingRow = StandingRow & { name: string; avatarVersion: Date | null; tournaments: number; avg: number; podium: Podium };

type RawMatch = { tournamentId: string; a1: string; a2: string; b1: string; b2: string; scoreA: number | null; scoreB: number | null };

/** Tabla de cada torneo a partir de sus partidos. */
function standingsByTournament(matches: RawMatch[]) {
  const byT = new Map<string, RawMatch[]>();
  for (const m of matches) byT.set(m.tournamentId, [...(byT.get(m.tournamentId) ?? []), m]);
  const out = new Map<string, StandingRow[]>();
  for (const [tid, ms] of byT) {
    const ids = [...new Set(ms.flatMap((m) => [m.a1, m.a2, m.b1, m.b2]))];
    out.set(tid, computeStandings(ids, ms.map((m) => ({ teamA: [m.a1, m.a2], teamB: [m.b1, m.b2], scoreA: m.scoreA, scoreB: m.scoreB }))));
  }
  return out;
}

/** Podios (top 3) de los torneos finalizados. */
async function finishedPodiums() {
  const matches = await sql<RawMatch[]>`
    select m.tournament_id as "tournamentId", m.team_a_p1 as a1, m.team_a_p2 as a2, m.team_b_p1 as b1, m.team_b_p2 as b2,
      m.score_a as "scoreA", m.score_b as "scoreB"
    from matches m join tournaments t on t.id = m.tournament_id where t.status = 'finished'`;
  const podium = new Map<string, Podium>();
  for (const rows of standingsByTournament(matches).values()) {
    rows.slice(0, 3).forEach((r, i) => {
      if (r.played === 0) return;
      const p = podium.get(r.playerId) ?? { gold: 0, silver: 0, bronze: 0 };
      p[(["gold", "silver", "bronze"] as const)[i]]++;
      podium.set(r.playerId, p);
    });
  }
  return podium;
}

/** Ranking acumulado de todos los torneos (partidos con marcador). */
export async function globalRanking(): Promise<RankingRow[]> {
  const matches = await sql<(MatchRow & { tournamentId: string })[]>`
    select tournament_id as "tournamentId", team_a_p1 as a1, team_a_p2 as a2, team_b_p1 as b1, team_b_p2 as b2,
      score_a as "scoreA", score_b as "scoreB"
    from matches where score_a is not null and score_b is not null`;
  const players = await sql<{ id: string; name: string; avatarVersion: Date | null }[]>`
    select id, name, avatar_updated_at as "avatarVersion" from players`;
  const byId = new Map(players.map((p) => [p.id, p]));
  const tournamentsBy = new Map<string, Set<string>>();
  for (const m of matches)
    for (const p of [m.a1, m.a2, m.b1, m.b2]) {
      if (!tournamentsBy.has(p)) tournamentsBy.set(p, new Set());
      tournamentsBy.get(p)!.add(m.tournamentId);
    }
  const podiums = await finishedPodiums();
  const rows = computeStandings(
    [...tournamentsBy.keys()],
    matches.map((m) => ({ teamA: [m.a1, m.a2], teamB: [m.b1, m.b2], scoreA: m.scoreA, scoreB: m.scoreB })),
  );
  return rows.map((r) => ({
    ...r,
    name: byId.get(r.playerId)?.name ?? "—",
    avatarVersion: byId.get(r.playerId)?.avatarVersion ?? null,
    tournaments: tournamentsBy.get(r.playerId)?.size ?? 0,
    avg: r.played ? r.pointsFor / r.played : 0,
    podium: podiums.get(r.playerId) ?? { gold: 0, silver: 0, bronze: 0 },
  }));
}

export type PlayerMatch = MatchRow & { tournamentId: string; tournamentName: string; playedOn: Date };

export async function playerMatches(playerId: string) {
  return sql<PlayerMatch[]>`
    select m.id, m.round, m.court, m.team_a_p1 as a1, m.team_a_p2 as a2, m.team_b_p1 as b1, m.team_b_p2 as b2,
      m.score_a as "scoreA", m.score_b as "scoreB", t.id as "tournamentId", t.name as "tournamentName",
      t.played_on as "playedOn"
    from matches m join tournaments t on t.id = m.tournament_id
    where ${playerId} in (m.team_a_p1, m.team_a_p2, m.team_b_p1, m.team_b_p2)
    order by t.played_on desc, t.created_at desc, m.round`;
}

export async function playerNames(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const rows = await sql<{ id: string; name: string }[]>`select id, name from players where id = any(${ids})`;
  return new Map(rows.map((r) => [r.id, r.name]));
}

export type Profile = {
  id: string;
  name: string;
  nickname: string | null;
  birthDate: Date | null;
  side: "drive" | "reves" | "ambos" | null;
  category: number | null;
  avatarVersion: Date | null;
};

export async function getProfile(playerId: string) {
  const [p] = await sql<Profile[]>`
    select id, name, nickname, birth_date as "birthDate", side, category, avatar_updated_at as "avatarVersion"
    from players where id = ${playerId}`;
  return p ?? null;
}

export function ageFrom(birth: Date | null) {
  if (!birth) return null;
  const b = new Date(birth);
  const now = new Date();
  let age = now.getUTCFullYear() - b.getUTCFullYear();
  if (now.getUTCMonth() < b.getUTCMonth() || (now.getUTCMonth() === b.getUTCMonth() && now.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

export type TournamentHistory = {
  id: string;
  name: string;
  playedOn: Date;
  status: string;
  position: number | null;
  of: number;
  row: StandingRow | null;
};

/** Perfil público: datos + historial por torneo con posición. */
export async function publicProfile(playerId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(playerId)) return null;
  const profile = await getProfile(playerId);
  if (!profile) return null;
  const tournaments = await sql<{ id: string; name: string; playedOn: Date; status: string }[]>`
    select t.id, t.name, t.played_on as "playedOn", t.status
    from tournament_players tp join tournaments t on t.id = tp.tournament_id
    where tp.player_id = ${playerId} and not tp.waitlist and t.status <> 'open'
    order by t.played_on desc, t.created_at desc`;
  const ids = tournaments.map((t) => t.id);
  const matches = ids.length
    ? await sql<RawMatch[]>`
        select tournament_id as "tournamentId", team_a_p1 as a1, team_a_p2 as a2, team_b_p1 as b1, team_b_p2 as b2,
          score_a as "scoreA", score_b as "scoreB"
        from matches where tournament_id = any(${ids})`
    : [];
  const tables = standingsByTournament(matches);
  const history: TournamentHistory[] = tournaments.map((t) => {
    const rows = tables.get(t.id) ?? [];
    const idx = rows.findIndex((r) => r.playerId === playerId);
    const row = idx >= 0 ? rows[idx] : null;
    return { ...t, position: row && row.played > 0 ? idx + 1 : null, of: rows.length, row };
  });
  const podium: Podium = { gold: 0, silver: 0, bronze: 0 };
  for (const h of history) {
    if (h.status === "finished" && h.position && h.position <= 3) podium[(["gold", "silver", "bronze"] as const)[h.position - 1]]++;
  }
  const totals = history.reduce(
    (acc, h) => ({
      played: acc.played + (h.row?.played ?? 0),
      won: acc.won + (h.row?.won ?? 0),
      points: acc.points + (h.row?.pointsFor ?? 0),
    }),
    { played: 0, won: 0, points: 0 },
  );
  return { profile, history, podium, totals };
}
