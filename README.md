# POR3

App web para torneos de pádel en formato **Americano**: las parejas rotan cada ronda y los puntos son individuales.

- El organizador crea el torneo (jugadores, canchas, rondas, suma de puntos por partido) y la app arma las rondas.
- El organizador carga los marcadores; con "suma 24", al escribir un lado se completa el otro.
- Los jugadores entran con su cuenta y ven la tabla del torneo, sus resultados y el ranking acumulado.

## Identidad visual

Kit oficial en `brand/` (colores en `brand/colores.css`). Los SVG e íconos que usa la app se sirven desde `public/brand/`.

## Stack

Next.js 16 (App Router, Server Actions) · Postgres (driver `postgres`) · login propio con correo y contraseña (scrypt, sesiones en BD) · Tailwind CSS 4.

Sin servicios de pago: funciona con cualquier Postgres gratis (Neon recomendado) y se publica en Vercel (plan Hobby).

## Correr en local

```bash
npm install
cp .env.example .env.local   # pon tu DATABASE_URL
npm run db:migrate           # crea las tablas (se puede correr varias veces)
npm run dev
```

La **primera cuenta** que se registre queda como organizadora. Desde *Jugadores* puede volver organizador a otro usuario.

Si el organizador agrega un jugador con correo, cuando esa persona se registre con el mismo correo se vincula a su historial.

## Publicar gratis (Vercel + Neon)

1. Entra a [vercel.com](https://vercel.com) con tu cuenta de GitHub y crea un proyecto importando este repo.
2. En el proyecto de Vercel: **Storage → Create Database → Neon (Postgres)**, plan gratis. Vercel agrega `DATABASE_URL` a las variables del proyecto.
3. Redeploy. El build crea/actualiza las tablas solo (`scripts/migrate.mjs`, idempotente).
4. Regístrate primero para quedar como organizador.

### Dominio por3.app

1. En Vercel: **Settings → Domains → Add** y escribe `por3.app` (y `www.por3.app` si lo quieres, redirigiendo al principal).
2. Vercel muestra los registros DNS a crear. En el proveedor donde compraste el dominio:
   - Si Vercel te pide un registro `A` para `por3.app`, créalo con el valor que muestre.
   - Para `www`, un `CNAME` con el valor que muestre.
   - Alternativa: cambiar los nameservers del dominio a los de Vercel.
3. Espera a que Vercel marque el dominio como válido. El certificado HTTPS es automático (los dominios `.app` exigen HTTPS).

## Pruebas

```bash
npm test
```

Cubren el generador de rondas (parejas sin repetir con 8 y 16 jugadores, descansos repartidos) y el cálculo de la tabla.

## Estructura

- `db/schema.sql`: tablas. `matches.stage` y `tournaments.format` quedan listos para el formato grupos + eliminatoria.
- `src/lib/americano.ts`: generador de rondas.
- `src/lib/standings.ts`: tabla y validación de marcador.
- `src/app/actions.ts`: acciones del servidor (login, torneos, marcadores, jugadores).
