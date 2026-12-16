import "server-only";
import postgres from "postgres";

const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

export const sql =
  globalForDb.sql ??
  postgres(process.env.DATABASE_URL ?? "postgres://localhost/padelmania", {
    max: 5,
    idle_timeout: 20,
    // Neon y la mayoría de proveedores gratis piden SSL; local no.
    ssl: process.env.DATABASE_URL?.includes("localhost") ? false : "require",
    prepare: false,
  });

if (process.env.NODE_ENV !== "production") globalForDb.sql = sql;
