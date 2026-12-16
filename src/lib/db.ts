import "server-only";
import postgres from "postgres";

const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL ?? "postgres://localhost/por3";

export const sql =
  globalForDb.sql ??
  postgres(url, {
    max: 5,
    idle_timeout: 20,
    // Neon y la mayoría de proveedores gratis piden SSL; local no.
    ssl: url.includes("localhost") ? false : "require",
    prepare: false,
  });

if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;
