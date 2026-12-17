import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { Crown, MEDALS } from "@/components/Crown";
import { requireUser } from "@/lib/auth";
import { categoryLabel, fmtDate } from "@/lib/format";
import { ageFrom, publicProfile } from "@/lib/queries";

const SIDE_LABEL = { drive: "Drive", reves: "Revés", ambos: "Drive y revés" } as const;

export default async function PublicProfilePage({ params }: PageProps<"/perfil/[id]">) {
  const { id } = await params;
  const [user, data] = await Promise.all([requireUser(), publicProfile(id)]);
  if (!data) notFound();
  const { profile: p, history, podium, totals } = data;
  const age = ageFrom(p.birthDate);
  const facts = [categoryLabel(p.category), p.side && SIDE_LABEL[p.side], age != null && `${age} años`].filter(Boolean) as string[];
  const isMe = user.playerId === p.id;

  return (
    <div className="max-w-3xl">
      <header className="mb-8 flex items-center gap-5">
        <Avatar player={p} size={96} className="text-3xl ring-2 ring-navy" />
        <div className="min-w-0">
          {p.nickname && <p className="label mb-1">“{p.nickname}”</p>}
          <h1 className="truncate text-3xl font-bold tracking-tight" style={{ fontStretch: "85%" }}>
            {p.name}
          </h1>
          {facts.length > 0 && <p className="mt-1 text-sm text-muted">{facts.join(" · ")}</p>}
          {isMe && (
            <Link href="/perfil" className="mt-2 inline-block text-sm font-semibold underline underline-offset-4">
              Editar mi perfil
            </Link>
          )}
        </div>
      </header>

      <div className="panel mb-10 grid grid-cols-2 sm:grid-cols-4 sm:divide-x sm:divide-line">
        <Stat label="Torneos" value={history.length} />
        <Stat label="Partidos" value={totals.played} />
        <Stat label="Ganados" value={totals.won} />
        <Stat label="Puntos" value={totals.points} />
      </div>

      <section className="mb-10">
        <h2 className="label mb-3">Podios</h2>
        <div className="grid grid-cols-3 gap-3">
          {MEDALS.map((m, i) => (
            <div key={m} className="panel flex items-center gap-3 px-4 py-3">
              <Crown medal={m} size={28} />
              <div>
                <div className="font-mono text-2xl font-bold leading-none">{podium[m]}</div>
                <div className="mt-1 text-xs text-muted">{["1.º", "2.º", "3.º"][i]}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="label mb-3">Torneos</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted">Todavía no ha jugado torneos.</p>
        ) : (
          <ul className="panel divide-y divide-line">
            {history.map((h) => {
              const medal = h.status === "finished" && h.position && h.position <= 3 ? MEDALS[h.position - 1] : null;
              return (
                <li key={h.id}>
                  <Link href={`/torneos/${h.id}`} className="grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 px-4 py-3 hover:bg-paper">
                    <span className="flex justify-center">
                      {medal ? <Crown medal={medal} size={24} /> : <span className="font-mono text-sm text-muted">{h.position ?? "–"}</span>}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{h.name}</span>
                      <span className="text-xs text-muted">
                        {fmtDate(h.playedOn)} · {h.position ? `${h.position}.º de ${h.of}` : "sin partidos"}
                        {h.status === "in_progress" && " · en juego"}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-mono text-lg font-bold leading-none">{h.row?.pointsFor ?? 0}</span>
                      <span className="text-[11px] text-muted">
                        {h.row?.won ?? 0}G {h.row?.lost ?? 0}P
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-5 py-4">
      <div className="label">{label}</div>
      <div className="mt-1 font-mono text-3xl font-bold">{value}</div>
    </div>
  );
}
