import "server-only";
import { sql } from "./db";

/** Nombre del torneo al que apunta un link de invitación (?next=/torneos/<id>). */
export async function inviteFor(next?: string) {
  const id = next?.match(/^\/torneos\/([0-9a-f-]{36})$/i)?.[1];
  if (!id) return null;
  const [t] = await sql<{ name: string }[]>`select name from tournaments where id = ${id}`;
  return t?.name ?? null;
}
