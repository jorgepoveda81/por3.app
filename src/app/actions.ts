"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  createSession,
  destroySession,
  hashPassword,
  managedTournament,
  requireCreator,
  requireOrganizer,
  requireUser,
  verifyPassword,
} from "@/lib/auth";
import { generateAmericano } from "@/lib/americano";
import { sql } from "@/lib/db";
import { validateScore } from "@/lib/standings";
import { todayBogota } from "@/lib/format";
import { notifyFinished, notifyIfRoundClosed, notifyNewTournament, notifyPromoted, notifyStarted } from "@/lib/notify";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const normEmail = (e: string) => e.trim().toLowerCase();
/** Solo rutas internas, para no redirigir a otros sitios. */
const safeNext = (v: string) => (v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/");

// ---------- Cuenta ----------

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const name = str(fd, "name");
  const email = normEmail(str(fd, "email"));
  const password = String(fd.get("password") ?? "");
  if (!name) return { error: "Escribe tu nombre." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Correo inválido." };
  if (password.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };

  const [exists] = await sql`select 1 from users where email = ${email}`;
  if (exists) return { error: "Ya existe una cuenta con ese correo." };

  const hash = await hashPassword(password);
  const userId = await sql.begin(async (tx) => {
    // La primera cuenta del sistema es organizadora.
    const [{ count }] = await tx<{ count: number }[]>`select count(*)::int as count from users`;
    const role = count === 0 ? "organizer" : "player";
    const [u] = await tx<{ id: string }[]>`
      insert into users (email, name, password_hash, role) values (${email}, ${name}, ${hash}, ${role}) returning id`;
    // Vincular con un jugador ya creado por el organizador (mismo correo) o crear uno nuevo.
    const linked = await tx`update players set user_id = ${u.id} where lower(email) = ${email} and user_id is null returning id`;
    if (linked.length === 0) {
      await tx`insert into players (name, email, user_id) values (${name}, ${email}, ${u.id})`;
    }
    return u.id;
  });
  await createSession(userId);
  redirect(safeNext(str(fd, "next")));
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = normEmail(str(fd, "email"));
  const password = String(fd.get("password") ?? "");
  const [u] = await sql<{ id: string; password_hash: string }[]>`select id, password_hash from users where email = ${email}`;
  if (!u || !(await verifyPassword(password, u.password_hash))) {
    return { error: "Correo o contraseña incorrectos." };
  }
  await createSession(u.id);
  redirect(safeNext(str(fd, "next")));
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

// ---------- Jugadores ----------

export async function createPlayer(_: FormState, fd: FormData): Promise<FormState> {
  await requireOrganizer();
  const name = str(fd, "name");
  const email = str(fd, "email") ? normEmail(str(fd, "email")) : null;
  if (!name) return { error: "Escribe el nombre." };
  if (email) {
    const [dup] = await sql`select 1 from players where lower(email) = ${email}`;
    if (dup) return { error: "Ya hay un jugador con ese correo." };
  }
  const [user] = email ? await sql<{ id: string }[]>`select id from users where email = ${email}` : [];
  await sql`insert into players (name, email, user_id) values (${name}, ${email}, ${user?.id ?? null})`;
  revalidatePath("/jugadores");
  return { ok: `Se agregó a ${name}.` };
}

export async function setRole(fd: FormData) {
  const me = await requireOrganizer();
  const userId = str(fd, "userId");
  const roleRaw = str(fd, "role");
  const role = ["player", "premium", "organizer"].includes(roleRaw) ? roleRaw : "player";
  if (userId === me.id) return; // no cambiarse el rol a sí mismo
  await sql`update users set role = ${role} where id = ${userId}`;
  revalidatePath("/jugadores");
}

// ---------- Torneos ----------

const FORMATS = ["americano"];

/** "HH:MM" (hora de Colombia) o null si está vacío; false si es inválida. */
function parseTime(v: string): string | null | false {
  if (!v) return null;
  const m = v.match(/^([01]\d|2[0-3]):([0-5]\d)/);
  return m ? `${m[1]}:${m[2]}` : false;
}

/** Edita nombre, fecha, hora y lugar del torneo. */
export async function updateTournamentDetails(_: FormState, fd: FormData): Promise<FormState> {
  const m = await managedTournament(str(fd, "id"));
  if (!m) return { error: "No puedes administrar este torneo." };
  const name = str(fd, "name");
  const playedOn = str(fd, "playedOn");
  const startTime = parseTime(str(fd, "startTime"));
  const location = str(fd, "location").slice(0, 120) || null;
  if (!name) return { error: "Ponle nombre al torneo." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(playedOn)) return { error: "Fecha inválida." };
  if (startTime === false) return { error: "Hora inválida." };
  await sql`update tournaments set name = ${name}, played_on = ${playedOn}, start_time = ${startTime}, location = ${location} where id = ${m.t.id}`;
  // Antes de empezar también se pueden cambiar puntos y canchas, sin tocar los inscritos.
  if (m.t.status === "open" && fd.has("points")) {
    const pointsRaw = str(fd, "points");
    const points = pointsRaw === "" ? null : Number(pointsRaw);
    if (points != null && (!Number.isInteger(points) || points < 1 || points > 99)) return { error: "Puntos por partido inválidos." };
    const courts = Number(str(fd, "courts"));
    if (!Number.isInteger(courts) || courts < 1 || courts > 20) return { error: "Canchas: entre 1 y 20." };
    await sql`update tournaments set points_per_match = ${points}, courts = ${courts} where id = ${m.t.id}`;
  }
  revalidatePath(`/torneos/${m.t.id}`);
  revalidatePath("/");
  return { ok: "Guardado." };
} // próximos: grupos + eliminatoria, liga...

/** Crea el torneo con inscripciones abiertas. Las rondas se arman al empezar. */
export async function createTournament(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireCreator();
  const format = str(fd, "format") || "americano";
  const name = str(fd, "name");
  const playedOn = str(fd, "playedOn") || todayBogota();
  const startTime = parseTime(str(fd, "startTime"));
  const location = str(fd, "location").slice(0, 120) || null;
  if (startTime === false) return { error: "Hora inválida." };
  const maxPlayers = Number(str(fd, "maxPlayers"));
  const courts = Number(str(fd, "courts"));
  const pointsRaw = str(fd, "points");
  const pointsPerMatch = pointsRaw === "" ? null : Number(pointsRaw);

  if (!FORMATS.includes(format)) return { error: "Ese formato todavía no está disponible." };
  if (!name) return { error: "Ponle nombre al torneo." };
  if (!Number.isInteger(maxPlayers) || maxPlayers < 4 || maxPlayers > 60) return { error: "Jugadores: entre 4 y 60." };
  if (!Number.isInteger(courts) || courts < 1 || courts > 20) return { error: "Canchas: entre 1 y 20." };
  if (pointsPerMatch != null && (!Number.isInteger(pointsPerMatch) || pointsPerMatch < 1 || pointsPerMatch > 99))
    return { error: "Puntos por partido inválidos." };

  const [t] = await sql<{ id: string }[]>`
    insert into tournaments (name, played_on, start_time, location, format, points_per_match, courts, max_players, status, created_by)
    values (${name}, ${playedOn}, ${startTime}, ${location}, ${format}, ${pointsPerMatch}, ${courts}, ${maxPlayers}, 'open', ${me.id})
    returning id`;
  if (str(fd, "joinMe") === "1" && me.playerId) {
    await sql`insert into tournament_players (tournament_id, player_id) values (${t.id}, ${me.playerId}) on conflict do nothing`;
  }
  after(() => notifyNewTournament(t.id, me.id));
  revalidatePath("/");
  redirect(`/torneos/${t.id}`);
}

async function playerCount(tournamentId: string) {
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from tournament_players where tournament_id = ${tournamentId} and not waitlist`;
  return n;
}

/** Sube a los primeros de la lista de espera mientras haya cupos libres. */
async function promoteWaitlist(tournamentId: string) {
  const promoted = await sql<{ player_id: string }[]>`
    with t as (select max_players from tournaments where id = ${tournamentId} and status = 'open'),
    free as (
      select greatest(0, coalesce((select max_players from t), 0)
        - (select count(*) from tournament_players where tournament_id = ${tournamentId} and not waitlist)) as n
    ),
    nextp as (
      select player_id from tournament_players
      where tournament_id = ${tournamentId} and waitlist
      order by joined_at limit (select n from free)
    )
    update tournament_players tp set waitlist = false
    from nextp where tp.tournament_id = ${tournamentId} and tp.player_id = nextp.player_id
    returning tp.player_id`;
  const ids = promoted.map((r) => r.player_id);
  if (ids.length) after(() => notifyPromoted(tournamentId, ids));
  return ids.length;
}

export async function joinTournament(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = str(fd, "id");
  if (!user.playerId) return { error: "Tu cuenta no tiene jugador asociado." };
  const [t] = await sql<{ status: string; max_players: number | null }[]>`select status, max_players from tournaments where id = ${id}`;
  if (!t || t.status !== "open") return { error: "Las inscripciones de este torneo están cerradas." };
  const full = t.max_players != null && (await playerCount(id)) >= t.max_players;
  await sql`insert into tournament_players (tournament_id, player_id, waitlist) values (${id}, ${user.playerId}, ${full}) on conflict do nothing`;
  revalidatePath(`/torneos/${id}`);
  if (!full) return { ok: "¡Ya tienes tu cupo!" };
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from tournament_players where tournament_id = ${id} and waitlist
      and joined_at <= (select joined_at from tournament_players where tournament_id = ${id} and player_id = ${user.playerId})`;
  return { ok: `Quedaste en la lista de espera (puesto ${n}). Te avisamos si se libera un cupo.` };
}

export async function leaveTournament(fd: FormData) {
  const user = await requireUser();
  const id = str(fd, "id");
  if (!user.playerId) return;
  await sql`delete from tournament_players tp using tournaments t
            where t.id = tp.tournament_id and t.status = 'open' and tp.tournament_id = ${id} and tp.player_id = ${user.playerId}`;
  await promoteWaitlist(id);
  revalidatePath(`/torneos/${id}`);
}

export async function addPlayersToTournament(_: FormState, fd: FormData): Promise<FormState> {
  const m = await managedTournament(str(fd, "id"));
  if (!m) return { error: "No puedes administrar este torneo." };
  if (m.t.status !== "open") return { error: "El torneo ya empezó." };
  const selected = fd.getAll("players").map(String);
  const newNames = str(fd, "newPlayers").split("\n").map((x) => x.trim()).filter(Boolean);
  if (!selected.length && !newNames.length) return { error: "Elige o escribe al menos un jugador." };
  const current = await playerCount(m.t.id);
  if (m.t.max_players != null && current + selected.length + newNames.length > m.t.max_players)
    return { error: `Solo quedan ${Math.max(0, m.t.max_players - current)} cupos. Amplía los cupos o quita a alguien.` };
  await sql.begin(async (tx) => {
    const created = newNames.length ? await tx<{ id: string }[]>`insert into players ${tx(newNames.map((n) => ({ name: n })))} returning id` : [];
    const ids = [...new Set([...selected, ...created.map((r) => r.id)])];
    await tx`insert into tournament_players ${tx(ids.map((p) => ({ tournament_id: m.t.id, player_id: p })))} on conflict (tournament_id, player_id) do update set waitlist = false`;
  });
  revalidatePath(`/torneos/${m.t.id}`);
  return { ok: "Jugadores agregados." };
}

export async function removePlayerFromTournament(fd: FormData) {
  const m = await managedTournament(str(fd, "id"));
  if (!m || m.t.status !== "open") return;
  await sql`delete from tournament_players where tournament_id = ${m.t.id} and player_id = ${str(fd, "playerId")}`;
  await promoteWaitlist(m.t.id);
  revalidatePath(`/torneos/${m.t.id}`);
}

/** Cambia los cupos antes de empezar. Si sube, entran los de la lista de espera en orden. */
export async function setCapacity(_: FormState, fd: FormData): Promise<FormState> {
  const m = await managedTournament(str(fd, "id"));
  if (!m) return { error: "No puedes administrar este torneo." };
  if (m.t.status !== "open") return { error: "El torneo ya empezó." };
  const max = Number(str(fd, "maxPlayers"));
  if (!Number.isInteger(max) || max < 4 || max > 60) return { error: "Cupos: entre 4 y 60." };
  const current = await playerCount(m.t.id);
  if (max < current) return { error: `Ya hay ${current} inscritos. Quita jugadores antes de bajar a ${max}.` };
  await sql`update tournaments set max_players = ${max} where id = ${m.t.id}`;
  const n = await promoteWaitlist(m.t.id);
  revalidatePath(`/torneos/${m.t.id}`);
  return { ok: n ? `Cupos: ${max}. Entraron ${n} de la lista de espera.` : `Cupos: ${max}.` };
}

export async function startTournament(_: FormState, fd: FormData): Promise<FormState> {
  const m = await managedTournament(str(fd, "id"));
  if (!m) return { error: "No puedes administrar este torneo." };
  if (m.t.status !== "open") return { error: "El torneo ya empezó." };
  const numRounds = Number(str(fd, "rounds"));
  if (!Number.isInteger(numRounds) || numRounds < 1 || numRounds > 40) return { error: "Rondas: entre 1 y 40." };
  const players = await sql<{ player_id: string }[]>`select player_id from tournament_players where tournament_id = ${m.t.id} and not waitlist`;
  if (players.length < 4) return { error: "Se necesitan al menos 4 jugadores." };
  const courts = Number(str(fd, "courts") || m.t.courts);
  if (!Number.isInteger(courts) || courts < 1 || courts > 20) return { error: "Canchas: entre 1 y 20." };
  const usable = Math.min(courts, Math.floor(players.length / 4));
  const rounds = generateAmericano(players.map((p) => p.player_id), usable, numRounds);
  await sql.begin(async (tx) => {
    const rows = rounds.flatMap((r) =>
      r.matches.map((x) => ({
        tournament_id: m.t.id,
        round: r.round,
        court: x.court,
        team_a_p1: x.teamA[0],
        team_a_p2: x.teamA[1],
        team_b_p1: x.teamB[0],
        team_b_p2: x.teamB[1],
      })),
    );
    await tx`delete from matches where tournament_id = ${m.t.id}`;
    await tx`delete from tournament_players where tournament_id = ${m.t.id} and waitlist`;
    await tx`insert into matches ${tx(rows)}`;
    await tx`update tournaments set status = 'in_progress', num_rounds = ${numRounds}, courts = ${usable} where id = ${m.t.id}`;
  });
  after(() => notifyStarted(m.t.id));
  revalidatePath(`/torneos/${m.t.id}`);
  revalidatePath("/");
  return { ok: "¡Arrancó el torneo!" };
}

export async function saveScore(_: FormState, fd: FormData): Promise<FormState> {
  const matchId = str(fd, "matchId");
  const [match] = await sql<{ tournament_id: string }[]>`select tournament_id from matches where id = ${matchId}`;
  if (!match) return { error: "Partido no encontrado." };
  const m = await managedTournament(match.tournament_id);
  if (!m) return { error: "No puedes cargar marcadores en este torneo." };
  if (m.t.status !== "in_progress") return { error: "El torneo no está en juego." };
  const rawA = str(fd, "scoreA");
  const rawB = str(fd, "scoreB");
  if (rawA === "" && rawB === "") {
    await sql`update matches set score_a = null, score_b = null, updated_at = now() where id = ${matchId}`;
  } else {
    const a = Number(rawA);
    const b = Number(rawB);
    const err = validateScore(a, b, m.t.points_per_match);
    if (err) return { error: err };
    await sql`update matches set score_a = ${a}, score_b = ${b}, updated_at = now() where id = ${matchId}`;
    after(() => notifyIfRoundClosed(m.t.id));
  }
  revalidatePath(`/torneos/${m.t.id}`);
  return { ok: "Guardado" };
}

export async function setTournamentStatus(fd: FormData) {
  const m = await managedTournament(str(fd, "id"));
  if (!m || m.t.status === "open") return;
  const status = str(fd, "status") === "finished" ? "finished" : "in_progress";
  await sql`update tournaments set status = ${status} where id = ${m.t.id}`;
  if (status === "finished") after(() => notifyFinished(m.t.id));
  revalidatePath(`/torneos/${m.t.id}`);
  revalidatePath("/");
}

export async function deleteTournament(fd: FormData) {
  const m = await managedTournament(str(fd, "id"));
  if (!m || str(fd, "confirm") !== "1") return;
  await sql`delete from tournaments where id = ${m.t.id}`;
  revalidatePath("/");
  redirect("/");
}

// ---------- Perfil ----------

const AVATAR_TYPES = ["image/jpeg", "image/webp", "image/png"];
const AVATAR_MAX = 400 * 1024;

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!user.playerId) return { error: "Tu cuenta no tiene jugador asociado." };

  const name = str(fd, "name");
  const nickname = str(fd, "nickname") || null;
  const birthRaw = str(fd, "birthDate");
  const sideRaw = str(fd, "side");
  const side = ["drive", "reves", "ambos"].includes(sideRaw) ? sideRaw : null;
  const catRaw = Number(str(fd, "category"));
  const category = Number.isInteger(catRaw) && catRaw >= 1 && catRaw <= 8 ? catRaw : null;

  if (!name) return { error: "El nombre no puede quedar vacío." };
  if (nickname && nickname.length > 30) return { error: "El apodo es muy largo (máx. 30)." };
  let birthDate: string | null = null;
  if (birthRaw) {
    const d = new Date(birthRaw + "T00:00:00Z");
    const years = (Date.now() - d.getTime()) / (365.25 * 86400_000);
    if (Number.isNaN(d.getTime()) || years < 5 || years > 100) return { error: "Revisa la fecha de nacimiento." };
    birthDate = birthRaw;
  }

  const photo = fd.get("photo");
  const removePhoto = str(fd, "removePhoto") === "1";
  let avatar: Buffer | null = null;
  let avatarType: string | null = null;
  if (photo instanceof File && photo.size > 0) {
    if (!AVATAR_TYPES.includes(photo.type)) return { error: "La foto debe ser JPG, PNG o WebP." };
    if (photo.size > AVATAR_MAX) return { error: "La foto es muy pesada." };
    avatar = Buffer.from(await photo.arrayBuffer());
    avatarType = photo.type;
  }

  await sql.begin(async (tx) => {
    await tx`update players set name = ${name}, nickname = ${nickname}, birth_date = ${birthDate}, side = ${side}, category = ${category}
             where id = ${user.playerId}`;
    if (avatar) {
      await tx`update players set avatar = ${avatar}, avatar_type = ${avatarType}, avatar_updated_at = now() where id = ${user.playerId}`;
    } else if (removePhoto) {
      await tx`update players set avatar = null, avatar_type = null, avatar_updated_at = null where id = ${user.playerId}`;
    }
    await tx`update users set name = ${name} where id = ${user.id}`;
  });
  revalidatePath("/", "layout");
  return { ok: "Perfil guardado." };
}

// ---- Notificaciones push

export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const user = await requireUser();
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return { error: "Suscripción inválida." };
  await sql`insert into push_subscriptions (endpoint, user_id, p256dh, auth)
            values (${sub.endpoint}, ${user.id}, ${sub.keys.p256dh}, ${sub.keys.auth})
            on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`;
  return { ok: true };
}

export async function removePushSubscription(endpoint: string) {
  const user = await requireUser();
  await sql`delete from push_subscriptions where endpoint = ${endpoint} and user_id = ${user.id}`;
  return { ok: true };
}

export async function sendTestPush() {
  const user = await requireUser();
  const { notifyUsers } = await import("@/lib/push");
  await notifyUsers([user.id], { title: "POR3", body: "Las notificaciones están activas. 🎾", url: "/perfil" });
  return { ok: true };
}

/** Reemplaza a un jugador en todas sus rondas pendientes (torneo empezado). Lo jugado queda para cada uno. */
export async function replacePlayer(_: FormState, fd: FormData): Promise<FormState> {
  const m = await managedTournament(str(fd, "id"));
  if (!m) return { error: "No puedes administrar este torneo." };
  if (m.t.status !== "in_progress") return { error: "Solo se puede reemplazar con el torneo en juego." };
  const outId = str(fd, "out");
  let inId = str(fd, "in");
  const newName = str(fd, "newName");
  if (!outId) return { error: "Elige quién sale." };
  if (!inId && !newName) return { error: "Elige o escribe quién entra." };

  const [played] = await sql<{ last: number | null }[]>`
    select max(round) as last from matches
    where tournament_id = ${m.t.id} and score_a is not null and ${outId} in (team_a_p1, team_a_p2, team_b_p1, team_b_p2)`;
  const from = (played?.last ?? 0) + 1;
  const [pending] = await sql<{ n: number }[]>`
    select count(*)::int as n from matches
    where tournament_id = ${m.t.id} and round >= ${from} and ${outId} in (team_a_p1, team_a_p2, team_b_p1, team_b_p2)`;
  const [{ max }] = await sql<{ max: number | null }[]>`select max(round) as max from matches where tournament_id = ${m.t.id}`;
  if (!pending.n && from > (max ?? 0)) return { error: "Ese jugador ya no tiene partidos pendientes." };

  try {
    await sql.begin(async (tx) => {
      if (!inId) {
        const [p] = await tx<{ id: string }[]>`insert into players (name) values (${newName}) returning id`;
        inId = p.id;
      }
      const [already] = await tx`select 1 from tournament_players where tournament_id = ${m.t.id} and player_id = ${inId} and not waitlist`;
      if (already) throw new Error("ya-esta");
      for (const col of ["team_a_p1", "team_a_p2", "team_b_p1", "team_b_p2"]) {
        await tx`update matches set ${tx(col)} = ${inId}, updated_at = now()
                 where tournament_id = ${m.t.id} and round >= ${from} and ${tx(col)} = ${outId}`;
      }
      await tx`update tournament_players set active_until = ${from} where tournament_id = ${m.t.id} and player_id = ${outId}`;
      await tx`insert into tournament_players (tournament_id, player_id, active_from) values (${m.t.id}, ${inId}, ${from})
               on conflict (tournament_id, player_id) do update set waitlist = false, active_from = ${from}, active_until = null`;
    });
  } catch (e) {
    if ((e as Error).message === "ya-esta") return { error: "Quien entra ya está jugando este torneo." };
    throw e;
  }
  revalidatePath(`/torneos/${m.t.id}`);
  return { ok: `Listo: entra desde la ronda ${from}.` };
}

// ---- Invitados sin cuenta

/** Une un invitado (sin cuenta) con un jugador registrado: le pasa torneos y partidos, y borra al invitado. */
export async function mergeGuest(_: FormState, fd: FormData): Promise<FormState> {
  await requireOrganizer();
  const guestId = str(fd, "guestId");
  const targetId = str(fd, "targetId");
  if (!guestId || !targetId || guestId === targetId) return { error: "Elige con quién unirlo." };
  const [g] = await sql<{ user_id: string | null; name: string }[]>`select user_id, name from players where id = ${guestId}`;
  const [t] = await sql<{ user_id: string | null; name: string }[]>`select user_id, name from players where id = ${targetId}`;
  if (!g || !t) return { error: "Jugador no encontrado." };
  if (g.user_id) return { error: "Solo se pueden unir invitados sin cuenta." };
  const shared = await sql<{ name: string }[]>`
    select t.name from tournament_players a join tournament_players b on a.tournament_id = b.tournament_id
    join tournaments t on t.id = a.tournament_id
    where a.player_id = ${guestId} and b.player_id = ${targetId}`;
  if (shared.length) return { error: `No se puede: los dos jugaron en ${shared[0].name}.` };
  await sql.begin(async (tx) => {
    await tx`update tournament_players set player_id = ${targetId} where player_id = ${guestId}`;
    for (const col of ["team_a_p1", "team_a_p2", "team_b_p1", "team_b_p2"]) {
      await tx`update matches set ${tx(col)} = ${targetId} where ${tx(col)} = ${guestId}`;
    }
    await tx`delete from players where id = ${guestId}`;
  });
  revalidatePath("/jugadores");
  revalidatePath("/ranking");
  return { ok: `${g.name} quedó unido a ${t.name}.` };
}

/** Borra un invitado sin cuenta que no está en ningún torneo. */
export async function deleteGuest(fd: FormData) {
  await requireOrganizer();
  const id = str(fd, "guestId");
  await sql`delete from players p where p.id = ${id} and p.user_id is null
            and not exists (select 1 from tournament_players tp where tp.player_id = p.id)
            and not exists (select 1 from matches m where p.id in (m.team_a_p1, m.team_a_p2, m.team_b_p1, m.team_b_p2))`;
  revalidatePath("/jugadores");
}
