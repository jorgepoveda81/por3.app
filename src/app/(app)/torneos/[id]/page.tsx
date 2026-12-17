import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { leaveTournament, removePlayerFromTournament, setTournamentStatus } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { DeleteTournament } from "@/components/DeleteTournament";
import { AddPlayersForm, CapacityForm, JoinForm, ShareBox, StartForm } from "@/components/OpenTournament";
import { ReplacePlayerForm } from "@/components/ReplacePlayerForm";
import { ScoreForm } from "@/components/ScoreForm";
import { StandingsTable } from "@/components/StandingsTable";
import { StatusBadge } from "@/components/StatusBadge";
import { canManage, requireUser } from "@/lib/auth";
import { fmtDate, pointsLabel } from "@/lib/format";
import { getTournament, listPlayers, type MatchRow } from "@/lib/queries";

export default async function TournamentPage({ params }: PageProps<"/torneos/[id]">) {
  const { id } = await params;
  const [user, data] = await Promise.all([requireUser(), getTournament(id)]);
  if (!data) notFound();
  const { tournament: t, players, waitlist, matches, standings } = data;
  const name = new Map(players.map((p) => [p.id, p.name]));
  const avatars = new Map(players.map((p) => [p.id, p.avatarVersion]));
  const manager = canManage(user, t.createdBy);
  const canEdit = manager && t.status === "in_progress";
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
            {t.status === "open" ? (
              <>
                <span className="font-mono text-ink">
                  {players.length}/{t.maxPlayers ?? "?"}
                </span>{" "}
                inscritos · {t.courts} {t.courts === 1 ? "cancha" : "canchas"} · {pointsLabel(t.pointsPerMatch)}
              </>
            ) : (
              <>
                {players.length} jugadores · {t.courts} {t.courts === 1 ? "cancha" : "canchas"} · {t.numRounds} rondas · {pointsLabel(t.pointsPerMatch)} ·{" "}
                <span className="font-mono text-ink">
                  {played}/{matches.length}
                </span>{" "}
                partidos jugados
              </>
            )}
          </p>
        </div>
        {manager && t.status === "open" && <DeleteTournament id={t.id} name={t.name} played={0} />}
        {manager && t.status !== "open" && (
          <div className="flex flex-wrap items-start gap-2">
            <form action={setTournamentStatus}>
              <input type="hidden" name="id" value={t.id} />
              <input type="hidden" name="status" value={t.status === "finished" ? "in_progress" : "finished"} />
              <button className={t.status === "finished" ? "btn-ghost" : "btn"}>{t.status === "finished" ? "Reabrir" : "Finalizar torneo"}</button>
            </form>
            <DeleteTournament id={t.id} name={t.name} played={played} />
          </div>
        )}
      </header>

      {t.status === "open" ? (
        <OpenSection
          t={t}
          players={players}
          waitlist={waitlist}
          manager={manager}
          myPlayerId={user.playerId}
        />
      ) : (
        <section className="mb-12">
          <h2 className="label mb-3">Tabla</h2>
          <StandingsTable
            rows={standings.map((s) => ({ ...s, name: name.get(s.playerId) ?? "—", avatarVersion: avatars.get(s.playerId) }))}
            highlightId={user.playerId}
            crowns={t.status === "finished"}
          />
        </section>
      )}

      {canEdit && (
        <ReplacePlayerForm
          id={t.id}
          current={players.filter((p) => p.activeUntil == null).map((p) => ({ id: p.id, name: p.name }))}
          available={(await listPlayers()).filter((p) => !players.some((x) => x.id === p.id)).map((p) => ({ id: p.id, name: p.name }))}
        />
      )}

      {rounds.size > 0 && <section>
        <h2 className="label mb-3">Rondas</h2>
        <div className="space-y-6">
          {[...rounds.entries()].map(([round, ms]) => {
            const inRound = new Set(ms.flatMap((m) => [m.a1, m.a2, m.b1, m.b2]));
            const resting = players.filter(
              (p) => !inRound.has(p.id) && (p.activeFrom == null || round >= p.activeFrom) && (p.activeUntil == null || round < p.activeUntil),
            );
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
      </section>}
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

async function OpenSection({
  t,
  players,
  waitlist,
  manager,
  myPlayerId,
}: {
  t: { id: string; name: string; courts: number; maxPlayers: number | null };
  players: { id: string; name: string; avatarVersion: Date | null }[];
  waitlist: { id: string; name: string; avatarVersion: Date | null }[];
  manager: boolean;
  myPlayerId: string | null;
}) {
  const joined = myPlayerId != null && players.some((p) => p.id === myPlayerId);
  const full = t.maxPlayers != null && players.length >= t.maxPlayers;
  const waitPos = myPlayerId ? waitlist.findIndex((p) => p.id === myPlayerId) + 1 : 0;
  const inT = new Set(players.map((p) => p.id));
  const available = manager ? (await listPlayers()).filter((p) => !inT.has(p.id)).map((p) => ({ id: p.id, name: p.name })) : [];
  const free = t.maxPlayers != null ? Math.max(0, t.maxPlayers - players.length) : 0;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  return (
    <div className="mb-12 space-y-8">
      <div className="flex flex-wrap items-center gap-4">
        {joined ? (
          <>
            <span className="label rounded-sm bg-lime px-2 py-1 text-navy">Estás inscrito</span>
            <form action={leaveTournament}>
              <input type="hidden" name="id" value={t.id} />
              <button className="text-sm text-muted underline underline-offset-4 hover:text-alert">Salirme del torneo</button>
            </form>
          </>
        ) : waitPos ? (
          <>
            <span className="label rounded-sm border border-navy px-2 py-1">Lista de espera · puesto {waitPos}</span>
            <form action={leaveTournament}>
              <input type="hidden" name="id" value={t.id} />
              <button className="text-sm text-muted underline underline-offset-4 hover:text-alert">Salir de la lista</button>
            </form>
          </>
        ) : (
          <JoinForm id={t.id} full={full} />
        )}
      </div>

      <ShareBox url={`${origin}/torneos/${t.id}`} name={t.name} />

      <section>
        <h2 className="label mb-3">
          Inscritos · {players.length}
          {t.maxPlayers ? `/${t.maxPlayers}` : ""}
        </h2>
        <ul className="panel grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
          {players.map((p, i) => (
            <li key={p.id} className="flex items-center justify-between gap-3 border-line px-4 py-2.5 sm:border-b">
              <Link href={`/perfil/${p.id}`} className="flex min-w-0 items-center gap-3">
                <span className="w-5 font-mono text-xs text-muted">{i + 1}</span>
                <Avatar player={p} size={30} />
                <span className="truncate text-sm font-medium">{p.name}</span>
              </Link>
              {manager && (
                <form action={removePlayerFromTournament}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="playerId" value={p.id} />
                  <button className="rounded px-2 py-1 text-xs text-muted hover:bg-paper hover:text-alert" aria-label={`Quitar a ${p.name}`}>
                    Quitar
                  </button>
                </form>
              )}
            </li>
          ))}
          {Array.from({ length: Math.min(free, 24) }).map((_, i) => (
            <li key={`free-${i}`} className="flex items-center gap-3 border-line px-4 py-2.5 sm:border-b">
              <span className="w-5 font-mono text-xs text-muted">{players.length + i + 1}</span>
              <span className="size-[30px] rounded-full border border-dashed border-line" />
              <span className="text-sm text-muted/70">Cupo libre</span>
            </li>
          ))}
        </ul>
      </section>

      {waitlist.length > 0 && (
        <section>
          <h2 className="label mb-3">Lista de espera · {waitlist.length}</h2>
          <ul className="panel divide-y divide-line">
            {waitlist.map((p, i) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <Link href={`/perfil/${p.id}`} className="flex min-w-0 items-center gap-3">
                  <span className="w-5 font-mono text-xs text-muted">{i + 1}</span>
                  <Avatar player={p} size={30} />
                  <span className="truncate text-sm font-medium">{p.name}</span>
                </Link>
                {manager && (
                  <form action={removePlayerFromTournament}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="playerId" value={p.id} />
                    <button className="rounded px-2 py-1 text-xs text-muted hover:bg-paper hover:text-alert" aria-label={`Quitar a ${p.name}`}>
                      Quitar
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {manager && (
        <>
          <section className="panel p-4 sm:p-5">
            <h2 className="mb-1 font-semibold">Cupos</h2>
            <p className="mb-4 text-sm text-muted">
              Si llegan más, amplía los cupos: entran los de la lista de espera en orden. ¿Alguien no llegó? Quítalo: entra el primero de la
              lista, o agrega abajo a un invitado sin cuenta.
            </p>
            <CapacityForm id={t.id} max={t.maxPlayers} current={players.length} />
          </section>
          <section className="panel p-4 sm:p-5">
            <h2 className="mb-4 font-semibold">Agregar jugadores a mano</h2>
            <AddPlayersForm id={t.id} available={available} />
          </section>
          <section className="panel border-navy p-4 sm:p-5">
            <h2 className="mb-1 font-semibold">Empezar el torneo</h2>
            <p className="mb-4 text-sm text-muted">Se cierran las inscripciones y la app arma las rondas con los inscritos.</p>
            <StartForm id={t.id} players={players.length} courts={t.courts} max={t.maxPlayers} />
          </section>
        </>
      )}
    </div>
  );
}
