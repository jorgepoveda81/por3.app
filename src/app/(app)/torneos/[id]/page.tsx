import { notFound } from "next/navigation";
import { deleteTournament, setTournamentStatus } from "@/app/actions";
import { ScoreForm } from "@/components/ScoreForm";
import { StandingsTable } from "@/components/StandingsTable";
import { StatusBadge } from "@/components/StatusBadge";
import { requireUser } from "@/lib/auth";
import { fmtDate, pointsLabel } from "@/lib/format";
import { getTournament, type MatchRow } from "@/lib/queries";

export default async function TournamentPage({ params }: PageProps<"/torneos/[id]">) {
  const { id } = await params;
  const [user, data] = await Promise.all([requireUser(), getTournament(id)]);
  if (!data) notFound();
  const { tournament: t, players, matches, standings } = data;
  const name = new Map(players.map((p) => [p.id, p.name]));
  const avatars = new Map(players.map((p) => [p.id, p.avatarVersion]));
  const canEdit = user.role === "organizer" && t.status === "in_progress";
  const played = matches.filter((m) => m.scoreA != null).length;

  const rounds = new Map<number, MatchRow[]>();
  for (const m of matches) rounds.set(m.round, [...(rounds.get(m.round) ?? []), m]);
  const currentRound = matches.find((m) => m.scoreA == null)?.round;

  return (
    <>
      <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <StatusBadge status={t.status} />
            <span className="label">{fmtDate(t.playedOn)}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl" style={{ fontStretch: "85%" }}>
            {t.name}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {players.length} jugadores · {t.courts} {t.courts === 1 ? "cancha" : "canchas"} · {t.numRounds} rondas · {pointsLabel(t.pointsPerMatch)} ·{" "}
            <span className="font-mono text-ink">
              {played}/{matches.length}
            </span>{" "}
            partidos jugados
          </p>
        </div>
        {user.role === "organizer" && (
          <div className="flex gap-2">
            <form action={setTournamentStatus}>
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="status" value={t.status === "finished" ? "in_progress" : "finished"} />
              <button className={t.status === "finished" ? "btn-ghost" : "btn"}>{t.status === "finished" ? "Reabrir" : "Finalizar torneo"}</button>
            </form>
            {played === 0 && (
              <form action={deleteTournament}>
                <input type="hidden" name="id" value={t.id} />
                <button className="btn-ghost text-alert hover:border-alert">Eliminar</button>
              </form>
            )}
          </div>
        )}
      </header>

      <section className="mb-12">
        <h2 className="label mb-3">Tabla</h2>
        <StandingsTable rows={standings.map((s) => ({ ...s, name: name.get(s.playerId) ?? "—", avatarVersion: avatars.get(s.playerId) }))} highlightId={user.playerId} />
      </section>

      <section>
        <h2 className="label mb-3">Rondas</h2>
        <div className="space-y-6">
          {[...rounds.entries()].map(([round, ms]) => {
            const inRound = new Set(ms.flatMap((m) => [m.a1, m.a2, m.b1, m.b2]));
            const resting = players.filter((p) => !inRound.has(p.id));
            const isCurrent = round === currentRound && t.status === "in_progress";
            return (
              <div key={round} id={`ronda-${round}`} className={`panel ${isCurrent ? "border-ink" : ""}`}>
                <div className="flex flex-col gap-1 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <span className="flex items-center gap-3 font-semibold">
                    Ronda {round}
                    {isCurrent && <span className="label rounded-sm bg-lime px-1.5 py-0.5 text-navy">En curso</span>}
                  </span>
                  {resting.length > 0 && (
                    <span className="text-xs text-muted">Descansan: {resting.map((p) => p.name).join(", ")}</span>
                  )}
                </div>
                <ul className="divide-y divide-line">
                  {ms.map((m) => {
                    const mine = user.playerId != null && [m.a1, m.a2, m.b1, m.b2].includes(user.playerId);
                    const done = m.scoreA != null && m.scoreB != null;
                    const aWin = done && m.scoreA! > m.scoreB!;
                    const bWin = done && m.scoreB! > m.scoreA!;
                    return (
                      <li
                        key={m.id}
                        className={`grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3 sm:grid-cols-[4.5rem_1fr_auto_1fr] sm:px-5 ${
                          mine ? "shadow-[inset_3px_0_0_var(--color-ball)]" : ""
                        }`}
                      >
                        <span className="label hidden sm:block">Cancha {m.court}</span>
                        <Team names={[name.get(m.a1)!, name.get(m.a2)!]} win={aWin} align="right" />
                        {canEdit ? (
                          <ScoreForm matchId={m.id} scoreA={m.scoreA} scoreB={m.scoreB} pointsPerMatch={t.pointsPerMatch} />
                        ) : (
                          <div className="min-w-[5.5rem] text-center font-mono text-lg font-bold">
                            {done ? (
                              <>
                                <span className={aWin ? "" : "text-muted"}>{m.scoreA}</span>
                                <span className="mx-1.5 text-muted">–</span>
                                <span className={bWin ? "" : "text-muted"}>{m.scoreB}</span>
                              </>
                            ) : (
                              <span className="text-sm font-normal text-muted">vs</span>
                            )}
                          </div>
                        )}
                        <Team names={[name.get(m.b1)!, name.get(m.b2)!]} win={bWin} align="left" />
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function Team({ names, win, align }: { names: [string, string]; win: boolean; align: "left" | "right" }) {
  return (
    <div className={`min-w-0 text-sm leading-snug ${align === "right" ? "text-right" : "text-left"} ${win ? "font-semibold" : ""}`}>
      <div className="truncate">{names[0]}</div>
      <div className="truncate">{names[1]}</div>
    </div>
  );
}
