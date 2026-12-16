import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { playerMatches, playerNames, type PlayerMatch } from "@/lib/queries";

export const metadata = { title: "Mis resultados" };

export default async function MyResultsPage() {
  const user = await requireUser();
  const matches: PlayerMatch[] = user.playerId ? [...(await playerMatches(user.playerId))] : [];
  const names = await playerNames([...new Set(matches.flatMap((m) => [m.a1, m.a2, m.b1, m.b2]))]);
  const me = user.playerId;

  const played = matches.filter((m) => m.scoreA != null);
  let won = 0, pts = 0;
  for (const m of played) {
    const mineA = m.a1 === me || m.a2 === me;
    const my = mineA ? m.scoreA! : m.scoreB!;
    const their = mineA ? m.scoreB! : m.scoreA!;
    pts += my;
    if (my > their) won++;
  }

  const byTournament = new Map<string, PlayerMatch[]>();
  for (const m of matches) byTournament.set(m.tournamentId, [...(byTournament.get(m.tournamentId) ?? []), m]);

  return (
    <>
      <p className="label mb-1">{user.name}</p>
      <h1 className="mb-8 text-3xl font-bold tracking-tight" style={{ fontStretch: "85%" }}>
        Mis resultados
      </h1>

      <div className="panel mb-10 grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        <Big label="Torneos" value={byTournament.size} />
        <Big label="Partidos" value={played.length} />
        <Big label="Ganados" value={won} />
        <Big label="Puntos" value={pts} />
      </div>

      {matches.length === 0 ? (
        <p className="text-sm text-muted">Aún no tienes partidos. Si el organizador te inscribió con otro correo, pídele que lo actualice.</p>
      ) : (
        <div className="space-y-8">
          {[...byTournament.values()].map((ms) => (
            <section key={ms[0].tournamentId}>
              <div className="mb-3 flex items-baseline justify-between">
                <Link href={`/torneos/${ms[0].tournamentId}`} className="font-semibold underline-offset-4 hover:underline">
                  {ms[0].tournamentName}
                </Link>
                <span className="label">{fmtDate(ms[0].playedOn)}</span>
              </div>
              <ul className="panel divide-y divide-line text-sm">
                {ms.map((m) => {
                  const mineA = m.a1 === me || m.a2 === me;
                  const partner = names.get(mineA ? (m.a1 === me ? m.a2 : m.a1) : m.b1 === me ? m.b2 : m.b1);
                  const rivals = (mineA ? [m.b1, m.b2] : [m.a1, m.a2]).map((id) => names.get(id)).join(" y ");
                  const my = mineA ? m.scoreA : m.scoreB;
                  const their = mineA ? m.scoreB : m.scoreA;
                  const result = my == null ? null : my > their! ? "G" : my < their! ? "P" : "E";
                  return (
                    <li key={m.id} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 px-4 py-3">
                      <span className="label">R{m.round}</span>
                      <span className="min-w-0">
                        Con <b className="font-semibold">{partner}</b> <span className="text-muted">vs {rivals}</span>
                      </span>
                      <span className="flex items-center gap-3 font-mono">
                        {my == null ? (
                          <span className="text-muted">pendiente</span>
                        ) : (
                          <>
                            <span className="font-bold">
                              {my}–{their}
                            </span>
                            <span
                              className={`inline-flex size-6 items-center justify-center rounded text-xs font-bold ${
                                result === "G" ? "bg-court text-paper" : result === "P" ? "border border-line text-muted" : "bg-line"
                              }`}
                            >
                              {result}
                            </span>
                          </>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function Big({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-5 py-4">
      <div className="label">{label}</div>
      <div className="mt-1 font-mono text-3xl font-bold">{value}</div>
    </div>
  );
}
