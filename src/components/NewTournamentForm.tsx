"use client";

import { useActionState, useState } from "react";
import { createTournament, type FormState } from "@/app/actions";
import { restCycle, roundCapacity, suggestedRounds } from "@/lib/americano";

const FORMATS = [
  { id: "americano", name: "Americano", desc: "Las parejas cambian cada ronda. Cada jugador suma sus propios puntos.", available: true },
  { id: "grupos", name: "Grupos + eliminatoria", desc: "Parejas fijas, fase de grupos y cuadro final.", available: false },
  { id: "liga", name: "Liga", desc: "Todos contra todos a lo largo de varias fechas.", available: false },
];
const POINT_PRESETS = [16, 21, 24, 32];
const STEPS = ["Formato", "Jugadores", "Canchas", "Puntos", "Detalles"];

function Stepper({ value, set, min, max }: { value: number; set: (n: number) => void; min: number; max: number }) {
  const btn = "flex size-14 items-center justify-center rounded-md border border-line bg-card text-2xl font-bold hover:border-ink disabled:opacity-30";
  return (
    <div className="flex items-center gap-4">
      <button type="button" className={btn} onClick={() => set(Math.max(min, value - 1))} disabled={value <= min} aria-label="Menos">
        −
      </button>
      <span className="w-20 text-center font-mono text-5xl font-bold">{value}</span>
      <button type="button" className={btn} onClick={() => set(Math.min(max, value + 1))} disabled={value >= max} aria-label="Más">
        +
      </button>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-11 min-w-14 rounded-md border px-4 font-mono text-base font-bold transition-colors ${
        on ? "border-navy bg-navy text-white" : "border-line bg-card hover:border-ink"
      }`}
    >
      {children}
    </button>
  );
}

export function NewTournamentForm({ today, canJoin }: { today: string; canJoin: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createTournament, undefined);
  const [step, setStep] = useState(0);
  const [format] = useState("americano");
  const [players, setPlayers] = useState(8);
  const [courts, setCourts] = useState(2);
  const [courtsTouched, setCourtsTouched] = useState(false);
  const [points, setPoints] = useState<number | null>(24);
  const [custom, setCustom] = useState("");
  const [name, setName] = useState("");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [joinMe, setJoinMe] = useState(true);

  const maxCourts = Math.max(1, Math.floor(players / 4));
  const effCourts = Math.min(courts, maxCourts);
  const { playing, resting } = roundCapacity(players, effCourts);
  const rounds = suggestedRounds(players, effCourts);
  const cycle = restCycle(players, effCourts);

  const setPlayersAndCourts = (n: number) => {
    setPlayers(n);
    if (!courtsTouched) setCourts(Math.max(1, Math.floor(n / 4)));
  };

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <form action={action} className="max-w-2xl">
      <input type="hidden" name="format" value={format} />
      <input type="hidden" name="maxPlayers" value={players} />
      <input type="hidden" name="courts" value={effCourts} />
      <input type="hidden" name="points" value={points ?? ""} />
      <input type="hidden" name="joinMe" value={joinMe ? "1" : "0"} />

      <ol className="mb-8 grid grid-cols-5 gap-1.5">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" onClick={() => i < step && setStep(i)} className="w-full text-left" disabled={i > step}>
              <span className={`block h-1 rounded-full ${i <= step ? "bg-navy" : "bg-line"}`} />
              <span className={`label mt-2 hidden sm:block ${i === step ? "text-ink" : ""}`}>{s}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="panel p-5 sm:p-8">
        {step === 0 && (
          <section>
            <h2 className="mb-1 text-xl font-bold">¿Qué tipo de torneo?</h2>
            <p className="mb-6 text-sm text-muted">Por ahora está disponible el Americano.</p>
            <div className="space-y-3">
              {FORMATS.map((f) => (
                <div
                  key={f.id}
                  className={`flex items-start justify-between gap-4 rounded-md border p-4 ${
                    f.id === format ? "border-navy bg-white ring-1 ring-navy" : "border-line opacity-60"
                  }`}
                >
                  <div>
                    <div className="font-semibold">{f.name}</div>
                    <div className="text-sm text-muted">{f.desc}</div>
                  </div>
                  {f.available ? (
                    <span className="label shrink-0 rounded-sm bg-lime px-1.5 py-0.5 text-navy">Elegido</span>
                  ) : (
                    <span className="label shrink-0">Próximamente</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {step === 1 && (
          <section>
            <h2 className="mb-1 text-xl font-bold">¿Cuántos jugadores?</h2>
            <p className="mb-6 text-sm text-muted">Es el cupo del torneo. Podrás empezar aunque no se llene.</p>
            <Stepper value={players} set={setPlayersAndCourts} min={4} max={60} />
            <div className="mt-6 flex flex-wrap gap-2">
              {[8, 12, 16, 20, 24].map((n) => (
                <Chip key={n} on={players === n} onClick={() => setPlayersAndCourts(n)}>
                  {n}
                </Chip>
              ))}
            </div>
          </section>
        )}

        {step === 2 && (
          <section>
            <h2 className="mb-1 text-xl font-bold">¿Cuántas canchas?</h2>
            <p className="mb-6 text-sm text-muted">Con {players} jugadores se pueden usar hasta {maxCourts}.</p>
            <Stepper
              value={effCourts}
              set={(n) => {
                setCourts(n);
                setCourtsTouched(true);
              }}
              min={1}
              max={maxCourts}
            />
            <p className="mt-6 text-sm text-muted">
              Juegan {playing} por ronda{resting > 0 ? `, descansan ${resting} por turnos` : ", nadie descansa"}.
            </p>
          </section>
        )}

        {step === 3 && (
          <section>
            <h2 className="mb-1 text-xl font-bold">¿A cuántos puntos sumados?</h2>
            <p className="mb-6 text-sm text-muted">Total entre los dos equipos en cada partido. Con 24, un resultado puede ser 15–9.</p>
            <div className="flex flex-wrap gap-2">
              {POINT_PRESETS.map((n) => (
                <Chip
                  key={n}
                  on={points === n && custom === ""}
                  onClick={() => {
                    setPoints(n);
                    setCustom("");
                  }}
                >
                  {n}
                </Chip>
              ))}
              <Chip
                on={points === null}
                onClick={() => {
                  setPoints(null);
                  setCustom("");
                }}
              >
                Libre
              </Chip>
            </div>
            <label className="mt-6 block max-w-40 space-y-1.5">
              <span className="label">Otro número</span>
              <input
                type="number"
                min={1}
                max={99}
                className="input font-mono"
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value);
                  const n = Number(e.target.value);
                  if (Number.isInteger(n) && n > 0) setPoints(n);
                }}
              />
            </label>
          </section>
        )}

        {step === 4 && (
          <section className="space-y-5">
            <h2 className="text-xl font-bold">Últimos detalles</h2>
            <label className="block space-y-1.5">
              <span className="label">Nombre del torneo</span>
              <input name="name" className="input" placeholder="Americano del jueves" value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <div className="grid grid-cols-2 gap-3 sm:max-w-md">
              <label className="block space-y-1.5">
                <span className="label">Fecha</span>
                <input name="playedOn" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label className="block space-y-1.5">
                <span className="label">Hora de inicio</span>
                <input name="startTime" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="label">Lugar</span>
              <input
                name="location"
                className="input"
                placeholder="Club, sede o dirección"
                maxLength={120}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
              <span className="block text-xs text-muted">Hora de Colombia. El lugar abre en Google Maps.</span>
            </label>
            {canJoin && (
              <label className="flex cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" checked={joinMe} onChange={(e) => setJoinMe(e.target.checked)} className="size-5 accent-navy" />
                Yo también juego
              </label>
            )}
            <dl className="divide-y divide-line rounded-md border border-line text-sm">
              {[
                ["Formato", "Americano"],
                ["Cupo", `${players} jugadores`],
                ["Canchas", String(effCourts)],
                ["Puntos", points == null ? "Libre" : `Suma ${points}`],
                ["Rondas sugeridas", `${rounds}${cycle > 1 ? " (todos juegan lo mismo)" : ""}`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between px-4 py-2.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted">
              Al crear, el torneo queda con inscripciones abiertas y un link para compartir. Las rondas se arman cuando tú lo empieces.
            </p>
          </section>
        )}

        {state?.error && <p className="mt-6 text-sm text-alert">{state.error}</p>}

        <div className="mt-8 flex items-center justify-between gap-3">
          {step > 0 ? (
            <button type="button" className="btn-ghost h-12 px-5" onClick={back}>
              Atrás
            </button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <button type="button" className="btn h-12 px-8" onClick={next}>
              Siguiente
            </button>
          ) : (
            <button className="btn h-12 px-8" disabled={pending || !name.trim()}>
              {pending ? "Creando…" : "Crear torneo"}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
