"use client";

import { useActionState, useState } from "react";
import { saveScore, type FormState } from "@/app/actions";

export function ScoreForm({
  matchId,
  scoreA,
  scoreB,
  pointsPerMatch,
}: {
  matchId: string;
  scoreA: number | null;
  scoreB: number | null;
  pointsPerMatch: number | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveScore, undefined);
  const [a, setA] = useState(scoreA?.toString() ?? "");
  const [b, setB] = useState(scoreB?.toString() ?? "");
  const dirty = a !== (scoreA?.toString() ?? "") || b !== (scoreB?.toString() ?? "");

  // Con "suma N", al escribir un lado se completa el otro.
  const fill = (value: string, set: (v: string) => void, setOther: (v: string) => void) => {
    set(value);
    const n = Number(value);
    if (pointsPerMatch != null && value !== "" && Number.isInteger(n) && n >= 0 && n <= pointsPerMatch) {
      setOther(String(pointsPerMatch - n));
    }
  };

  const box =
    "h-10 w-12 rounded-md border border-line bg-paper text-center font-mono text-lg font-bold outline-none focus:border-ink [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none";

  return (
    <form action={action} className="relative flex flex-col items-center">
      <input type="hidden" name="matchId" value={matchId} />
      <div className="flex items-center gap-1.5">
        <input aria-label="Puntos equipo A" name="scoreA" inputMode="numeric" type="number" min={0} className={box} value={a} onChange={(e) => fill(e.target.value, setA, setB)} />
        <span className="text-muted">–</span>
        <input aria-label="Puntos equipo B" name="scoreB" inputMode="numeric" type="number" min={0} className={box} value={b} onChange={(e) => fill(e.target.value, setB, setA)} />
      </div>
      {dirty && (
        <button className="mt-1.5 h-7 w-full rounded bg-ink px-2 text-[11px] font-semibold uppercase tracking-wider text-paper disabled:opacity-50" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
      )}
      {state?.error && <span className="mt-1 max-w-32 text-center text-[11px] leading-tight text-alert">{state.error}</span>}
    </form>
  );
}
