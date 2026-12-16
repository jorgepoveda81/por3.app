import "server-only";
import { sql } from "./db";
import { computeStandings, type StandingRow } from "./standings";

export type Player = { id: string; name: string; email: string | null; userId: string | null; role: string | null };
export type TournamentSummary = {
  id: string;
  name: string;
  playedOn: Date;
  status: "in_progress" | "finished";
  courts: number;
  numRounds: number;
  pointsPerMatch: number | null;
  players: number;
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

export async function listPlayers() {
  return sql<Player[]>`
    select p.id, p.name, p.email, p.user_id as "userId", u.role
    from players p left join users u on u.id = p.user_id
    order by lower(p.name)`;
}

export async function listTournaments() {
  return sql<TournamentSummary[]>`
    select t.id, t.name, t.played_on as "playedOn", t.status, t.courts, t.num_rounds as "numRounds",
      t.points_per_match as "pointsPerMatch",
      (select count(*)::int from tournament_players tp where tp.tournament_id = t.id) as players,
      (select count(*)::int from matches m where m.tournament_id = t.id) as "matchesTotal",
      (select count(*)::int from matches m where m.tournament_id = t.id and m.score_a is not null) as "matchesPlayed"
    from tournaments t
    order by t.played_on desc, t.created_at desc`;
}

export async function getTournament(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [t] = await sql<TournamentSummary[]>`
    select t.id, t.name, t.played_on as "playedOn", t.status, t.courts, t.num_rounds as "numRounds",
      t.points_per_match as "pointsPerMatch", 0 as players, 0 as "matchesTotal", 0 as "matchesPlayed"
    from tournaments t where t.id = ${id}`;
  if (!t) return null;
  const players = await sql<{ id: string; name: string }[]>`
    select p.id, p.name from tournament_players tp join players p on p.id = tp.player_id
    where tp.tournament_id = ${id} order by lower(p.name)`;
  const matches = await sql<MatchRow[]>`
    select id, round, court, team_a_p1 as a1, team_a_p2 as a2, team_b_p1 as b1, team_b_p2 as b2,
      score_a as "scoreA", score_b as "scoreB"
    from matches where tournament_id = ${id} order by round, court`;
  const standings = computeStandings(
    players.map((p) => p.id),
    matches.map((m) => ({ teamA: [m.a1, m.a2], teamB: [m.b1, m.b2], scoreA: m.scoreA, scoreB: m.scoreB })),
  );
  return { tournament: t, players, matches, standings };
}

export type RankingRow = StandingRow & { name: string; tournaments: number; avg: number };

/** Ranking acumulado de todos los torneos (partidos con marcador). */
export async function globalRanking(): Promise<RankingRow[]> {
  const matches = await sql<(MatchRow & { tournamentId: string })[]>`
    select tournament_id as "tournamentId", team_a_p1 as a1, team_a_p2 as a2, team_b_p1 as b1, team_b_p2 as b2,
      score_a as "scoreA", score_b as "scoreB"
    from matches where score_a is not null and score_b is not null`;
  const players = await sql<{ id: string; name: string }[]>`select id, name from players`;
  const names = new Map(players.map((p) => [p.id, p.name]));
  const tournamentsBy = new Map<string, Set<string>>();
  for (const m of matches)
    for (const p of [m.a1, m.a2, m.b1, m.b2]) {
      if (!tournamentsBy.has(p)) tournamentsBy.set(p, new Set());
      tournamentsBy.get(p)!.add(m.tournamentId);
    }
  const rows = computeStandings(
    [...tournamentsBy.keys()],
    matches.map((m) => ({ teamA: [m.a1, m.a2], teamB: [m.b1, m.b2], scoreA: m.scoreA, scoreB: m.scoreB })),
  );
  return rows.map((r) => ({
    ...r,
    name: names.get(r.playerId) ?? "—",
    tournaments: tournamentsBy.get(r.playerId)?.size ?? 0,
    avg: r.played ? r.pointsFor / r.played : 0,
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
