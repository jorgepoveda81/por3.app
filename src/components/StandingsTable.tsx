import type { StandingRow } from "@/lib/standings";
import Link from "next/link";
import { Avatar } from "./Avatar";
import { Crown, MEDALS } from "./Crown";

type Row = StandingRow & { name: string; avatarVersion?: Date | null; extra?: React.ReactNode; badge?: React.ReactNode };

export function StandingsTable({
  rows,
  highlightId,
  extraHeader,
  crowns = false,
}: {
  rows: Row[];
  highlightId?: string | null;
  extraHeader?: { label: string; title: string }[];
  /** Torneo finalizado: coronas a los 3 primeros. */
  crowns?: boolean;
}) {
  const th = "px-2 py-2.5 text-right font-semibold";
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="label border-b border-line">
          <tr>
            <th className="w-10 py-2.5 pl-4 text-left font-semibold">#</th>
            <th className="px-2 py-2.5 text-left font-semibold">Jugador</th>
            {extraHeader?.map((h) => (
              <th key={h.label} className={`${th} hidden sm:table-cell`} title={h.title}>
                {h.label}
              </th>
            ))}
            <th className={th} title="Partidos jugados">PJ</th>
            <th className={th} title="Ganados">G</th>
            <th className={`${th} hidden sm:table-cell`} title="Perdidos">P</th>
            <th className={`${th} hidden sm:table-cell`} title="Diferencia de puntos">Dif</th>
            <th className="py-2.5 pl-2 pr-4 text-right font-semibold" title="Puntos">Pts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => {
            const me = r.playerId === highlightId;
            return (
              <tr key={r.playerId} className={me ? "bg-lime/30" : undefined}>
                <td className="py-2.5 pl-4 font-mono text-muted">
                  {crowns && i < 3 && r.played > 0 ? (
                    <Crown medal={MEDALS[i]} size={20} />
                  ) : i === 0 && r.played > 0 ? (
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-lime text-[11px] font-bold text-navy ring-1 ring-navy">1</span>
                  ) : (
                    i + 1
                  )}
                </td>
                <td className="px-2 py-2 font-medium">
                  <Link href={`/perfil/${r.playerId}`} className="group flex items-center gap-2.5">
                    <Avatar player={{ id: r.playerId, name: r.name, avatarVersion: r.avatarVersion }} size={26} />
                    <span className="truncate underline-offset-4 group-hover:underline">{r.name}</span>
                    {me && <span className="label">Tú</span>}
                    {r.badge}
                  </Link>
                </td>
                {r.extra}
                <td className="px-2 py-2.5 text-right font-mono text-muted">{r.played}</td>
                <td className="px-2 py-2.5 text-right font-mono">{r.won}</td>
                <td className="hidden px-2 py-2.5 text-right font-mono text-muted sm:table-cell">{r.lost}</td>
                <td className="hidden px-2 py-2.5 text-right font-mono text-muted sm:table-cell">{r.diff > 0 ? `+${r.diff}` : r.diff}</td>
                <td className="py-2.5 pl-2 pr-4 text-right font-mono text-base font-bold">{r.pointsFor}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
