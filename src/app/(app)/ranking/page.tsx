import { PodiumCount } from "@/components/Crown";
import { StandingsTable } from "@/components/StandingsTable";
import { requireUser } from "@/lib/auth";
import { globalRanking } from "@/lib/queries";

export const metadata = { title: "Ranking" };

export default async function RankingPage() {
  const [user, rows] = await Promise.all([requireUser(), globalRanking()]);
  return (
    <>
      <p className="label mb-1">Acumulado de todos los torneos</p>
      <h1 className="mb-8 text-3xl font-bold tracking-tight" style={{ fontStretch: "85%" }}>
        Ranking
      </h1>
      {rows.length === 0 ? (
        <div className="panel px-6 py-14 text-center text-sm text-muted">El ranking aparece cuando haya partidos con marcador.</div>
      ) : (
        <StandingsTable
          highlightId={user.playerId}
          extraHeader={[
            { label: "T", title: "Torneos jugados" },
            { label: "Prom", title: "Promedio de puntos por partido" },
          ]}
          rows={rows.map((r) => ({
            ...r,
            badge: <PodiumCount {...r.podium} />,
            extra: (
              <>
                <td className="hidden px-2 py-2.5 text-right font-mono text-muted sm:table-cell">{r.tournaments}</td>
                <td className="hidden px-2 py-2.5 text-right font-mono text-muted sm:table-cell">{r.avg.toFixed(1)}</td>
              </>
            ),
          }))}
        />
      )}
      <p className="mt-4 text-xs text-muted">Orden: puntos totales, luego partidos ganados, luego diferencia. Las coronas son podios en torneos finalizados.</p>
    </>
  );
}
