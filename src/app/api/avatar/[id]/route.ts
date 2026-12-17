import { getUser } from "@/lib/auth";
import { sql } from "@/lib/db";

// Sirve la foto de perfil guardada en la BD. La URL lleva ?v=<fecha> para invalidar caché.
export async function GET(_req: Request, ctx: RouteContext<"/api/avatar/[id]">) {
  const { id } = await ctx.params;
  if (!(await getUser())) return new Response(null, { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const [row] = await sql<{ avatar: Buffer | null; avatar_type: string | null }[]>`
    select avatar, avatar_type from players where id = ${id}`;
  if (!row?.avatar) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.avatar), {
    headers: {
      "Content-Type": row.avatar_type ?? "image/jpeg",
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
