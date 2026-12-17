import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { canCreateTournaments, getUser } from "@/lib/auth";
import { fmtDate, fmtTime, pointsLabel } from "@/lib/format";
import { listTournaments } from "@/lib/queries";

export default async function Home() {
  const [user, tournaments] = await Promise.all([getUser(), listTournaments()]);
  const isOrganizer = !!user && canCreateTournaments(user);
  return (
    <>
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="label mb-1">Formato Americano</p>
          <h1 className="text-3xl font-bold tracking-tight" style={{ fontStretch: "85%" }}>
            Torneos
          </h1>
        </div>
        {isOrganizer && (
          <Link href="/torneos/nuevo" className="btn">
            Nuevo torneo
          </Link>
        )}
      </div>

      {tournaments.length === 0 ? (
        <div className="panel px-6 py-14 text-center">
          <p className="font-semibold">Todavía no hay torneos.</p>
          <p className="mt-1 text-sm text-muted">
            {isOrganizer ? "Crea el primero y la app arma las rondas." : "Cuando el organizador cree uno, aparecerá aquí."}
          </p>
        </div>
      ) : (
        <ul className="panel divide-y divide-line">
          {tournaments.map((t) => {
            const pct = t.matchesTotal ? Math.round((t.matchesPlayed / t.matchesTotal) * 100) : 0;
            return (
              <li key={t.id}>
                <Link href={`/torneos/${t.id}`} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-4 px-5 py-4 transition-colors hover:bg-paper">
                  <div className="text-center font-mono leading-none">
                    <div className="text-xl font-bold">{fmtDate(t.playedOn, { day: "2-digit" })}</div>
                    <div className="mt-1 text-[11px] uppercase text-muted">{fmtDate(t.playedOn, { month: "short" }).replace(".", "")}</div>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{t.name}</div>
                    {(t.startTime || t.location) && (
                      <div className="mt-0.5 truncate text-sm text-ink">
                        {[fmtTime(t.startTime), t.location].filter(Boolean).join(" · ")}
                      </div>
                    )}
                    <div className="mt-0.5 text-sm text-muted">
                      {t.status === "open" ? `${t.players}/${t.maxPlayers ?? "?"} inscritos${t.waitlist ? ` + ${t.waitlist} en espera` : ""}` : `${t.players} jugadores`} · {t.courts}{" "}
                      {t.courts === 1 ? "cancha" : "canchas"}
                      {t.numRounds ? ` · ${t.numRounds} rondas` : ""} · {pointsLabel(t.pointsPerMatch)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={t.status} />
                    {t.status !== "open" && <div className="flex items-center gap-2 text-xs text-muted">
                      <span className="hidden h-1 w-20 overflow-hidden rounded-full bg-line sm:block">
                        <span className="block h-full bg-ink" style={{ width: `${pct}%` }} />
                      </span>
                      <span className="font-mono">
                        {t.matchesPlayed}/{t.matchesTotal}
                      </span>
                    </div>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
