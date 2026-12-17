import "server-only";
import * as webpush from "web-push";
import { sql } from "./db";

// Notificaciones Web Push (estándar del navegador, gratis). Las llaves VAPID se generan
// una sola vez y se guardan en la BD, así no hay que configurar variables de entorno.

let vapid: { publicKey: string; privateKey: string } | null = null;

export async function getVapid() {
  if (vapid) return vapid;
  const rows = await sql<{ key: string; value: string }[]>`
    select key, value from app_settings where key in ('vapid_public', 'vapid_private')`;
  let pub = rows.find((r) => r.key === "vapid_public")?.value;
  let priv = rows.find((r) => r.key === "vapid_private")?.value;
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    // Si dos instancias generan a la vez, gana la primera.
    await sql`insert into app_settings (key, value) values ('vapid_public', ${k.publicKey}), ('vapid_private', ${k.privateKey})
              on conflict (key) do nothing`;
    const again = await sql<{ key: string; value: string }[]>`
      select key, value from app_settings where key in ('vapid_public', 'vapid_private')`;
    pub = again.find((r) => r.key === "vapid_public")!.value;
    priv = again.find((r) => r.key === "vapid_private")!.value;
  }
  vapid = { publicKey: pub, privateKey: priv };
  return vapid;
}

export type PushPayload = { title: string; body: string; url?: string };

/** Envía a usuarios concretos. Borra suscripciones vencidas. Nunca lanza error. */
export async function notifyUsers(userIds: string[], payload: PushPayload | ((userId: string) => PushPayload | null)) {
  if (!userIds.length) return;
  try {
    const { publicKey, privateKey } = await getVapid();
    const subs = await sql<{ endpoint: string; user_id: string; p256dh: string; auth: string }[]>`
      select endpoint, user_id, p256dh, auth from push_subscriptions where user_id = any(${userIds})`;
    await Promise.all(
      subs.map(async (s) => {
        const p = typeof payload === "function" ? payload(s.user_id) : payload;
        if (!p) return;
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(p), {
            vapidDetails: { subject: "https://www.por3.app", publicKey, privateKey },
            TTL: 60 * 60 * 12,
          });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await sql`delete from push_subscriptions where endpoint = ${s.endpoint}`;
        }
      }),
    );
  } catch (e) {
    console.error("push", e);
  }
}

/** Todos los usuarios con notificaciones activas, menos los excluidos. */
export async function subscribedUsers(exclude: string[] = []) {
  const rows = await sql<{ user_id: string }[]>`
    select distinct user_id from push_subscriptions where not (user_id = any(${exclude}))`;
  return rows.map((r) => r.user_id);
}
