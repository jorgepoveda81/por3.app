"use client";

import { useActionState, useState } from "react";
import { replacePlayer, type FormState } from "@/app/actions";

type P = { id: string; name: string };

export function ReplacePlayerForm({ id, current, available }: { id: string; current: P[]; available: P[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(replacePlayer, undefined);
  const [inId, setInId] = useState("");
  return (
    <details className="panel group mb-8">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-semibold sm:px-5">
        Reemplazar jugador
        <span className="text-muted transition-transform group-open:rotate-45">+</span>
      </summary>
      <form action={action} className="space-y-4 border-t border-line p-4 sm:p-5">
        <p className="text-sm text-muted">
          Quien entra toma todos los partidos pendientes de quien sale. Los puntos ya jugados quedan para cada uno.
        </p>
        <input type="hidden" name="id" value={id} />
        <label className="block space-y-1.5">
          <span className="label">Sale</span>
          <select name="out" className="input" required defaultValue="">
            <option value="" disabled>
              Elige un jugador
            </option>
            {current.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="label">Entra</span>
          <select name="in" className="input" value={inId} onChange={(e) => setInId(e.target.value)}>
            <option value="">Invitado sin cuenta (escribe el nombre)</option>
            {available.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {!inId && (
          <label className="block space-y-1.5">
            <span className="label">Nombre del invitado</span>
            <input name="newName" className="input" placeholder="Ej: Daniel Ortiz" maxLength={60} />
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn h-11 px-6" disabled={pending}>
            {pending ? "Reemplazando…" : "Reemplazar"}
          </button>
          {state?.error && <p className="text-sm text-alert">{state.error}</p>}
          {state?.ok && <p className="text-sm text-muted">{state.ok}</p>}
        </div>
      </form>
    </details>
  );
}
