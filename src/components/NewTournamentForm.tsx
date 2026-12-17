"use client";

import { useActionState, useMemo, useState } from "react";
import { createTournament, type FormState } from "@/app/actions";
import { restCycle, roundCapacity, suggestedRounds } from "@/lib/americano";

type P = { id: string; name: string };

export function NewTournamentForm({ players, today }: { players: P[]; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createTournament, undefined);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [newNames, setNewNames] = useState("");
  const [filter, setFilter] = useState("");
  const [courts, setCourts] = useState(2);
  const [rounds, setRounds] = useState<number | null>(null);

  const total = selected.size + newNames.split("\n").filter((s) => s.trim()).length;
  const suggested = suggestedRounds(Math.max(total, 4), courts);
  const { playing, resting } = roundCapacity(total, courts);
  const effectiveRounds = rounds ?? suggested;
  const cycle = total >= 4 ? restCycle(total, courts) : 1;
  const uneven = total >= 4 && effectiveRounds % cycle !== 0;
  const visible = useMemo(
    () => players.filter((p) => p.name.toLowerCase().includes(filter.toLowerCase())),
    [players, filter],
  );

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <form action={action} className="grid gap-10 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-8">
        <fieldset className="grid gap-4 sm:grid-cols-[1fr_11rem]">
          <label className="space-y-1.5">
            <span className="label">Nombre</span>
            <input name="name" className="input" placeholder="Americano jueves" required />
          </label>
          <label className="space-y-1.5">
            <span className="label">Fecha</span>
            <input name="playedOn" type="date" className="input" defaultValue={today} />
          </label>
        </fieldset>

        <fieldset className="grid grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <span className="label">Canchas</span>
            <input name="courts" type="number" min={1} max={20} className="input font-mono" value={courts} onChange={(e) => setCourts(Number(e.target.value) || 1)} />
          </label>
          <label className="space-y-1.5">
            <span className="label">Rondas</span>
            <input
              name="rounds"
              type="number"
              min={1}
              max={40}
              className="input font-mono"
              value={rounds ?? suggested}
              onChange={(e) => setRounds(Number(e.target.value) || 1)}
            />
          </label>
          <label className="space-y-1.5">
            <span className="label">Suma de puntos</span>
            <input name="points" type="number" min={1} className="input font-mono" defaultValue={24} placeholder="Libre" />
          </label>
        </fieldset>
        <p className="-mt-5 text-xs text-muted">
          Suma de puntos: total entre los dos equipos por partido (24 = p. ej. 15–9). Déjalo vacío para marcador libre.
        </p>

        <div>
          <div className="mb-3 flex items-end justify-between gap-4">
            <span className="label">Jugadores registrados</span>
            {players.length > 8 && (
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar" className="input h-9 max-w-48 text-sm" />
            )}
          </div>
          {players.length === 0 ? (
            <p className="text-sm text-muted">Aún no hay jugadores. Agrégalos abajo, uno por línea.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {visible.map((p) => {
                const on = selected.has(p.id);
                return (
                  <label
                    key={p.id}
                    className={`cursor-pointer select-none rounded-md border px-3 py-1.5 text-sm transition-colors ${
                      on ? "border-navy bg-navy text-white hover:bg-court" : "border-line bg-card hover:border-ink"
                    }`}
                  >
                    <input type="checkbox" name="players" value={p.id} checked={on} onChange={() => toggle(p.id)} className="sr-only" />
                    {p.name}
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <label className="block space-y-1.5">
          <span className="label">Jugadores nuevos (uno por línea)</span>
          <textarea
            name="newPlayers"
            rows={4}
            className="input h-auto py-2"
            value={newNames}
            onChange={(e) => setNewNames(e.target.value)}
            placeholder={"Camila Rojas\nAndrés Díaz"}
          />
        </label>
      </div>

      <aside className="h-fit space-y-5 lg:sticky lg:top-6">
        <div className="panel divide-y divide-line">
          <Stat label="Jugadores" value={total} />
          <Stat label="Juegan por ronda" value={playing} />
          <Stat label="Descansan por ronda" value={resting} />
          <Stat label="Partidos en total" value={(playing / 4) * effectiveRounds} />
        </div>
        {total >= 4 && total % 4 === 0 && courts * 4 >= total && (
          <p className="text-xs text-muted">
            Con {total} jugadores y {suggested} rondas, cada jugador hace pareja una vez con todos los demás.
          </p>
        )}
        {total >= 4 && resting > 0 && !uneven && (
          <p className="text-xs text-muted">Descansan {resting} por ronda, por turnos. Con {effectiveRounds} rondas todos juegan la misma cantidad de partidos.</p>
        )}
        {uneven && (
          <p className="rounded-md border border-alert/40 px-3 py-2 text-xs text-alert">
            Con {effectiveRounds} rondas no todos juegan los mismos partidos y la tabla por puntos queda desigual. Usa un múltiplo de {cycle} (sugerido: {suggested}).
          </p>
        )}
        {state?.error && <p className="text-sm text-alert">{state.error}</p>}
        <button className="btn w-full" disabled={pending || total < 4}>
          {pending ? "Armando rondas…" : "Crear y armar rondas"}
        </button>
      </aside>
    </form>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between px-4 py-3">
      <span className="text-sm text-muted">{label}</span>
      <span className="font-mono text-lg font-bold">{value}</span>
    </div>
  );
}
