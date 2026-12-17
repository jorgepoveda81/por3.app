import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cache } from "react";
import { sql } from "./db";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const COOKIE = "por3_session";
const SESSION_DAYS = 60;

export type User = {
  id: string;
  email: string;
  name: string;
  role: "player" | "premium" | "organizer";
  playerId: string | null;
  avatarVersion: Date | null;
};

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [, saltB64, hashB64] = stored.split("$");
  if (!saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${sha256(token)}, ${userId}, ${expires})`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await sql`delete from sessions where token_hash = ${sha256(token)}`;
  jar.delete(COOKIE);
}

export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const rows = await sql<User[]>`
    select u.id, u.email, u.name, u.role, p.id as "playerId", p.avatar_updated_at as "avatarVersion"
    from sessions s
    join users u on u.id = s.user_id
    left join players p on p.user_id = u.id
    where s.token_hash = ${sha256(token)} and s.expires_at > now()`;
  return rows[0] ?? null;
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireOrganizer() {
  const user = await requireUser();
  if (user.role !== "organizer") redirect("/");
  return user;
}

export const canCreateTournaments = (u: Pick<User, "role">) => u.role === "organizer" || u.role === "premium";
export const canManage = (u: Pick<User, "id" | "role">, createdBy: string | null) => u.role === "organizer" || createdBy === u.id;

export async function requireCreator() {
  const user = await requireUser();
  if (!canCreateTournaments(user)) redirect("/");
  return user;
}

/** Devuelve el torneo si el usuario puede administrarlo (organizador o quien lo creó); si no, null. */
export async function managedTournament(id: string) {
  const user = await requireUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [t] = await sql<
    { id: string; created_by: string | null; status: string; courts: number; max_players: number | null; points_per_match: number | null }[]
  >`select id, created_by, status, courts, max_players, points_per_match from tournaments where id = ${id}`;
  if (!t || !canManage(user, t.created_by)) return null;
  return { user, t };
}
