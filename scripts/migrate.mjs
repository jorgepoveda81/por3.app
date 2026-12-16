// Aplica db/schema.sql a DATABASE_URL. Uso: npm run db:migrate
import { readFileSync } from "node:fs";
import postgres from "postgres";

// Se ejecuta en cada build (el esquema es idempotente). Sin BD configurada, se omite.
const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
if (!url) {
  console.warn("Sin DATABASE_URL: se omite la migración.");
  process.exit(0);
}
const sql = postgres(url, { max: 1, ssl: url.includes("localhost") ? false : "require", onnotice: () => {} });
const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
await sql.unsafe(schema);
await sql.end();
console.log("Esquema aplicado.");
