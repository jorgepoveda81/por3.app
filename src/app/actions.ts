"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSession, destroySession, hashPassword, requireOrganizer, requireUser, verifyPassword } from "@/lib/auth";
import { generateAmericano } from "@/lib/americano";
import { sql } from "@/lib/db";
import { validateScore } from "@/lib/standings";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const normEmail = (e: string) => e.trim().toLowerCase();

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
  redirect("/");
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = normEmail(str(fd, "email"));
  const password = String(fd.get("password") ?? "");
  const [u] = await sql<{ id: string; password_hash: string }[]>`select id, password_hash from users where email = ${email}`;
  if (!u || !(await verifyPassword(password, u.password_hash))) {
    return { error: "Correo o contraseña incorrectos." };
  }
  await createSession(u.id);
  redirect("/");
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
  return { ok: `${name} agregado.` };
}

export async function setRole(fd: FormData) {
  const me = await requireOrganizer();
  const userId = str(fd, "userId");
  const role = str(fd, "role") === "organizer" ? "organizer" : "player";
  if (userId === me.id) return; // no quitarse el rol a sí mismo
  await sql`update users set role = ${role} where id = ${userId}`;
  revalidatePath("/jugadores");
}

// ---------- Torneos ----------

export async function createTournament(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireOrganizer();
  const name = str(fd, "name");
  const playedOn = str(fd, "playedOn") || new Date().toISOString().slice(0, 10);
  const courts = Number(str(fd, "courts"));
  const numRounds = Number(str(fd, "rounds"));
  const pointsRaw = str(fd, "points");
  const pointsPerMatch = pointsRaw === "" ? null : Number(pointsRaw);
  const selected = fd.getAll("players").map(String);
  const newNames = str(fd, "newPlayers")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  if (!name) return { error: "Ponle nombre al torneo." };
  if (!Number.isInteger(courts) || courts < 1 || courts > 20) return { error: "Canchas: entre 1 y 20." };
  if (!Number.isInteger(numRounds) || numRounds < 1 || numRounds > 40) return { error: "Rondas: entre 1 y 40." };
  if (pointsPerMatch != null && (!Number.isInteger(pointsPerMatch) || pointsPerMatch < 1))
    return { error: "Puntos por partido inválidos." };
  if (selected.length + newNames.length < 4) return { error: "Se necesitan al menos 4 jugadores." };

  const id = await sql.begin(async (tx) => {
    const created = newNames.length
      ? await tx<{ id: string }[]>`insert into players ${tx(newNames.map((n) => ({ name: n })))} returning id`
      : [];
    const playerIds = [...new Set([...selected, ...created.map((r) => r.id)])];
    const rounds = generateAmericano(playerIds, courts, numRounds);
    const [t] = await tx<{ id: string }[]>`
      insert into tournaments (name, played_on, points_per_match, courts, num_rounds, created_by)
      values (${name}, ${playedOn}, ${pointsPerMatch}, ${courts}, ${numRounds}, ${me.id}) returning id`;
    await tx`insert into tournament_players ${tx(playerIds.map((p) => ({ tournament_id: t.id, player_id: p })))}`;
    const rows = rounds.flatMap((r) =>
      r.matches.map((m) => ({
        tournament_id: t.id,
        round: r.round,
        court: m.court,
        team_a_p1: m.teamA[0],
        team_a_p2: m.teamA[1],
        team_b_p1: m.teamB[0],
        team_b_p2: m.teamB[1],
      })),
    );
    await tx`insert into matches ${tx(rows)}`;
    return t.id;
  });
  revalidatePath("/");
  redirect(`/torneos/${id}`);
}

export async function saveScore(_: FormState, fd: FormData): Promise<FormState> {
  await requireOrganizer();
  const matchId = str(fd, "matchId");
  const rawA = str(fd, "scoreA");
  const rawB = str(fd, "scoreB");
  const [m] = await sql<{ tournament_id: string; points_per_match: number | null; status: string }[]>`
    select m.tournament_id, t.points_per_match, t.status
    from matches m join tournaments t on t.id = m.tournament_id where m.id = ${matchId}`;
  if (!m) return { error: "Partido no encontrado." };
  if (m.status === "finished") return { error: "El torneo está cerrado." };
  if (rawA === "" && rawB === "") {
    await sql`update matches set score_a = null, score_b = null, updated_at = now() where id = ${matchId}`;
  } else {
    const a = Number(rawA);
    const b = Number(rawB);
    const err = validateScore(a, b, m.points_per_match);
    if (err) return { error: err };
    await sql`update matches set score_a = ${a}, score_b = ${b}, updated_at = now() where id = ${matchId}`;
  }
  revalidatePath(`/torneos/${m.tournament_id}`);
  return { ok: "Guardado" };
}

export async function setTournamentStatus(fd: FormData) {
  await requireOrganizer();
  const id = str(fd, "id");
  const status = str(fd, "status") === "finished" ? "finished" : "in_progress";
  await sql`update tournaments set status = ${status} where id = ${id}`;
  revalidatePath(`/torneos/${id}`);
  revalidatePath("/");
}

export async function deleteTournament(fd: FormData) {
  await requireOrganizer();
  const id = str(fd, "id");
  await sql`delete from tournaments where id = ${id}`;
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
    await tx`update players set name = ${name}, nickname = ${nickname}, birth_date = ${birthDate}, side = ${side}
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
