import type { StandingRow } from "@/lib/standings";
import { Avatar } from "./Avatar";

type Row = StandingRow & { name: string; avatarVersion?: Date | null; extra?: React.ReactNode };

export function StandingsTable({
  rows,
  highlightId,
  extraHeader,
}: {
  rows: Row[];
  highlightId?: string | null;
  extraHeader?: { label: string; title: string }[];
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
                  {i === 0 && r.played > 0 ? (
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-lime text-[11px] font-bold text-navy ring-1 ring-navy">1</span>
                  ) : (
                    i + 1
                  )}
                </td>
                <td className="px-2 py-2 font-medium">
                  <span className="flex items-center gap-2.5">
                    <Avatar player={{ id: r.playerId, name: r.name, avatarVersion: r.avatarVersion }} size={26} />
                    <span className="truncate">{r.name}</span>
                    {me && <span className="label">Tú</span>}
                  </span>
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
