"use client";

import { useActionState, useState } from "react";
import { addPlayersToTournament, joinTournament, setCapacity, startTournament, type FormState } from "@/app/actions";
import { restCycle, suggestedRounds } from "@/lib/americano";

export function ShareBox({ url, name, details }: { url: string; name: string; details?: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Únete a "${name}" en POR3${details ? ` (${details})` : ""}: ${url}`;
  return (
    <div className="panel p-4 sm:p-5">
      <div className="label mb-2">Invita con este link</div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input readOnly value={url} className="input font-mono text-sm" onFocus={(e) => e.target.select()} />
        <div className="flex gap-2">
          <button
            type="button"
            className="btn-ghost h-11 flex-1 sm:flex-none"
            onClick={async () => {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Copiado" : "Copiar"}
          </button>
          <a className="btn h-11 flex-1 sm:flex-none" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}

export function JoinForm({ id, full }: { id: string; full: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinTournament, undefined);
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <input type="hidden" name="id" value={id} />
      <button className={`${full ? "btn-ghost" : "btn"} h-12 px-8 text-base`} disabled={pending}>
        {pending ? "Inscribiendo…" : full ? "Unirme a la lista de espera" : "Unirme al torneo"}
      </button>
      {full && <p className="text-xs text-muted">Los cupos están llenos. Si alguien sale o se amplían, entras en orden.</p>}
      {state?.error && <p className="text-sm text-alert">{state.error}</p>}
    </form>
  );
}

export function AddPlayersForm({ id, available }: { id: string; available: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addPlayersToTournament, undefined);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [names, setNames] = useState("");
  const [filter, setFilter] = useState("");
  // Al agregar con éxito, limpia la selección (ajuste de estado durante el render).
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state?.ok) {
      setSelected(new Set());
      setNames("");
    }
  }
  const visible = available.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()));
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      {available.length > 0 && (
        <div>
          <div className="mb-2 flex items-end justify-between gap-3">
            <span className="label">Jugadores registrados</span>
            {available.length > 8 && (
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar" className="input h-9 max-w-44 text-sm" />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {visible.map((p) => {
              const on = selected.has(p.id);
              return (
                <label
                  key={p.id}
                  className={`cursor-pointer select-none rounded-md border px-3 py-1.5 text-sm transition-colors ${
                    on ? "border-navy bg-navy text-white" : "border-line bg-card hover:border-ink"
                  }`}
                >
                  <input
                    type="checkbox"
                    name="players"
                    value={p.id}
                    checked={on}
                    className="sr-only"
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s);
                        if (n.has(p.id)) n.delete(p.id);
                        else n.add(p.id);
                        return n;
                      })
                    }
                  />
                  {p.name}
                </label>
              );
            })}
          </div>
        </div>
      )}
      <label className="block space-y-1.5">
        <span className="label">Sin cuenta (uno por línea)</span>
        <textarea name="newPlayers" rows={3} className="input h-auto py-2" value={names} onChange={(e) => setNames(e.target.value)} placeholder={"Camila Rojas\nAndrés Díaz"} />
      </label>
      <div className="flex items-center gap-3">
        <button className="btn-ghost h-11" disabled={pending || (!selected.size && !names.trim())}>
          {pending ? "Agregando…" : "Agregar al torneo"}
        </button>
        {state?.error && <p className="text-sm text-alert">{state.error}</p>}
      </div>
    </form>
  );
}

export function StartForm({ id, players, courts, max }: { id: string; players: number; courts: number; max: number | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(startTournament, undefined);
  const maxCourts = Math.max(1, Math.floor(players / 4));
  const [courtsIn, setCourtsIn] = useState<number | null>(null);
  const effCourts = Math.min(courtsIn ?? courts, maxCourts);
  const suggested = players >= 4 ? suggestedRounds(players, effCourts) : 0;
  const [rounds, setRounds] = useState<number | null>(null);
  const [roundsFor, setRoundsFor] = useState(effCourts);
  // Si cambian las canchas, vuelve a la sugerencia de rondas (ajuste durante el render).
  if (roundsFor !== effCourts) {
    setRoundsFor(effCourts);
    setRounds(null);
  }
  const r = rounds ?? suggested;
  const cycle = players >= 4 ? restCycle(players, effCourts) : 1;
  const resting = players - effCourts * 4;
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-end gap-4">
        <label className="space-y-1.5">
          <span className="label">Canchas</span>
          <input
            name="courts"
            type="number"
            min={1}
            max={maxCourts}
            className="input w-24 font-mono"
            value={effCourts}
            onChange={(e) => setCourtsIn(Math.max(1, Number(e.target.value) || 1))}
          />
        </label>
        <label className="space-y-1.5">
          <span className="label">Rondas</span>
          <input name="rounds" type="number" min={1} max={40} className="input w-24 font-mono" value={r || ""} onChange={(e) => setRounds(Number(e.target.value) || 1)} />
        </label>
        <button className="btn h-11 px-6" disabled={pending || players < 4}>
          {pending ? "Armando rondas…" : "Empezar torneo"}
        </button>
      </div>
      <p className="text-xs text-muted">
        {players < 4
          ? "Se necesitan al menos 4 inscritos."
          : `${players} jugadores en ${effCourts} ${effCourts === 1 ? "cancha" : "canchas"}${
              resting > 0 ? `, descansan ${resting} por ronda` : ", juegan todos cada ronda"
            }. Sugerido: ${suggested} rondas.`}
        {max != null && players < max && players >= 4 ? ` Aún hay ${max - players} cupos libres; puedes empezar igual.` : ""}
      </p>
      {players >= 4 && effCourts < maxCourts && (
        <p className="text-xs text-ink">
          Con {players} jugadores caben hasta {maxCourts} canchas. Súbelas si las tienes disponibles.
        </p>
      )}
      {players >= 4 && r % cycle !== 0 && (
        <p className="text-xs text-alert">Con {r} rondas no todos juegan la misma cantidad de partidos. Usa un múltiplo de {cycle}.</p>
      )}
      {state?.error && <p className="text-sm text-alert">{state.error}</p>}
    </form>
  );
}

export function CapacityForm({ id, max, current }: { id: string; max: number | null; current: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setCapacity, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="id" value={id} />
      <label className="space-y-1.5">
        <span className="label">Cupos</span>
        <input name="maxPlayers" type="number" min={Math.max(4, current)} max={60} defaultValue={max ?? current} className="input w-24 font-mono" />
      </label>
      <button className="btn-ghost h-11" disabled={pending}>
        {pending ? "Guardando…" : "Cambiar cupos"}
      </button>
      {state?.error && <p className="w-full text-sm text-alert">{state.error}</p>}
      {state?.ok && <p className="w-full text-sm text-muted">{state.ok}</p>}
    </form>
  );
}
