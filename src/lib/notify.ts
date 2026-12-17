import "server-only";
import { sql } from "./db";
import { notifyUsers, subscribedUsers } from "./push";
import { fmtWhen } from "./format";
import { computeStandings } from "./standings";

// Las 4 notificaciones de POR3:
// 1. Torneo nuevo con inscripciones abiertas (a todos, menos quien lo crea).
// 2. El torneo empezó: tu cancha y pareja de la ronda 1 (a los inscritos).
// 3. Te toca jugar: al cerrarse una ronda, tu cancha y pareja de la siguiente.
// 4. Torneo finalizado: tu posición (y corona si quedaste en el podio).

type M = { round: number; court: number; a1: string; a2: string; b1: string; b2: string; scoreA: number | null; scoreB: number | null };

async function load(tid: string) {
  const [t] = await sql<{ name: string }[]>`select name from tournaments where id = ${tid}`;
  const matches = await sql<M[]>`
    select round, court, team_a_p1 as a1, team_a_p2 as a2, team_b_p1 as b1, team_b_p2 as b2, score_a as "scoreA", score_b as "scoreB"
    from matches where tournament_id = ${tid} and stage = 'round' order by round, court`;
  const people = await sql<{ playerId: string; userId: string | null; name: string; nickname: string | null; from: number | null; until: number | null }[]>`
    select p.id as "playerId", p.user_id as "userId", p.name, p.nickname, tp.active_from as "from", tp.active_until as "until"
    from tournament_players tp join players p on p.id = tp.player_id where tp.tournament_id = ${tid} and not tp.waitlist`;
  return { name: t?.name ?? "Torneo", matches, people };
}

const short = (p?: { name: string; nickname: string | null }) => (p ? p.nickname || p.name.split(" ")[0] : "?");

async function sendRound(tid: string, round: number, title: string) {
  const { name, matches, people } = await load(tid);
  const byPlayer = new Map(people.map((p) => [p.playerId, p]));
  const inRound = matches.filter((m) => m.round === round);
  const targets = people.filter((p) => p.userId && (p.from == null || round >= p.from) && (p.until == null || round < p.until));
  await notifyUsers(
    targets.map((p) => p.userId!),
    (userId) => {
      const me = targets.find((p) => p.userId === userId)!;
      const m = inRound.find((x) => [x.a1, x.a2, x.b1, x.b2].includes(me.playerId));
      if (!m) return { title, body: `${name}: descansas en la ronda ${round}.`, url: `/torneos/${tid}` };
      const mine = [m.a1, m.a2].includes(me.playerId) ? [m.a1, m.a2] : [m.b1, m.b2];
      const rivals = mine[0] === m.a1 ? [m.b1, m.b2] : [m.a1, m.a2];
      const partner = mine.find((x) => x !== me.playerId)!;
      return {
        title,
        body: `Ronda ${round}, cancha ${m.court}. Juegas con ${short(byPlayer.get(partner))} contra ${rivals.map((r) => short(byPlayer.get(r))).join(" y ")}.`,
        url: `/torneos/${tid}`,
      };
    },
  );
}

/** 1. Torneo nuevo. */
export async function notifyNewTournament(tid: string, creatorId: string) {
  const [t] = await sql<{ name: string; max_players: number | null; played_on: Date; start_time: string | null; location: string | null }[]>`
    select name, max_players, played_on, start_time, location from tournaments where id = ${tid}`;
  if (!t) return;
  const users = await subscribedUsers([creatorId]);
  await notifyUsers(users, {
    title: "Nuevo torneo en POR3",
    body: `${t.name} · ${fmtWhen(t.played_on, t.start_time)}${t.location ? ` · ${t.location}` : ""}. ${t.max_players ? `${t.max_players} cupos. ` : ""}¡Únete!`,
    url: `/torneos/${tid}`,
  });
}

/** 2. El torneo empezó. */
export async function notifyStarted(tid: string) {
  await sql`update tournaments set notified_round = 1 where id = ${tid}`;
  await sendRound(tid, 1, "¡Arrancó el torneo!");
}

/** 3. Si con este marcador se cerró una ronda, avisa la siguiente (una sola vez). */
export async function notifyIfRoundClosed(tid: string) {
  const rows = await sql<{ round: number; pending: number }[]>`
    select round, count(*) filter (where score_a is null or score_b is null)::int as pending
    from matches where tournament_id = ${tid} and stage = 'round' group by round order by round`;
  const next = rows.find((r) => r.pending > 0);
  if (!next || next.round === 1) return;
  if (rows.some((r) => r.round < next.round && r.pending > 0)) return;
  const claimed = await sql`
    update tournaments set notified_round = ${next.round}
    where id = ${tid} and status = 'in_progress' and notified_round < ${next.round} returning id`;
  if (!claimed.length) return;
  await sendRound(tid, next.round, "Te toca jugar");
}

/** 4. Torneo finalizado (una sola vez). */
export async function notifyFinished(tid: string) {
  const claimed = await sql`update tournaments set notified_finished = true where id = ${tid} and not notified_finished returning id`;
  if (!claimed.length) return;
  const { name, matches, people } = await load(tid);
  const standings = computeStandings(
    people.map((p) => p.playerId),
    matches.map((m) => ({ teamA: [m.a1, m.a2], teamB: [m.b1, m.b2], scoreA: m.scoreA, scoreB: m.scoreB })),
  );
  const pos = new Map(standings.map((s, i) => [s.playerId, { i, s }]));
  const medals = ["🥇 Corona de oro", "🥈 Corona de plata", "🥉 Corona de bronce"];
  const targets = people.filter((p) => p.userId);
  await notifyUsers(
    targets.map((p) => p.userId!),
    (userId) => {
      const me = targets.find((p) => p.userId === userId)!;
      const r = pos.get(me.playerId);
      if (!r || r.s.played === 0) return null;
      const lead = r.i < 3 ? `${medals[r.i]}. ` : "";
      return {
        title: `${name} terminó`,
        body: `${lead}Quedaste ${r.i + 1}º de ${standings.length} con ${r.s.pointsFor} puntos.`,
        url: `/torneos/${tid}`,
      };
    },
  );
}

/** Avisa a quienes pasaron de la lista de espera a inscritos. */
export async function notifyPromoted(tid: string, playerIds: string[]) {
  if (!playerIds.length) return;
  const [t] = await sql<{ name: string }[]>`select name from tournaments where id = ${tid}`;
  const users = await sql<{ user_id: string }[]>`select user_id from players where id = any(${playerIds}) and user_id is not null`;
  await notifyUsers(
    users.map((u) => u.user_id),
    { title: "¡Tienes cupo!", body: `Saliste de la lista de espera de ${t?.name ?? "el torneo"}. Ya tienes tu cupo.`, url: `/torneos/${tid}` },
  );
}
