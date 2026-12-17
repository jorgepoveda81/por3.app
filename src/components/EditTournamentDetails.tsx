"use client";

import { useActionState } from "react";
import { updateTournamentDetails, type FormState } from "@/app/actions";

type T = { id: string; name: string; playedOn: string; startTime: string | null; location: string | null };

export function EditTournamentDetails({ t }: { t: T }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateTournamentDetails, undefined);
  return (
    <details className="group">
      <summary className="btn-ghost inline-flex h-10 cursor-pointer list-none items-center">Editar datos</summary>
      <form action={action} className="panel mt-3 space-y-4 p-4 sm:max-w-md">
        <input type="hidden" name="id" value={t.id} />
        <label className="block space-y-1.5">
          <span className="label">Nombre</span>
          <input name="name" className="input" defaultValue={t.name} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="label">Fecha</span>
            <input name="playedOn" type="date" className="input" defaultValue={t.playedOn} required />
          </label>
          <label className="block space-y-1.5">
            <span className="label">Hora</span>
            <input name="startTime" type="time" className="input" defaultValue={t.startTime ?? ""} />
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className="label">Lugar</span>
          <input name="location" className="input" maxLength={120} defaultValue={t.location ?? ""} placeholder="Club, sede o dirección" />
          <span className="block text-xs text-muted">Hora de Colombia.</span>
        </label>
        <div className="flex items-center gap-3">
          <button className="btn h-11 px-6" disabled={pending}>
            {pending ? "Guardando…" : "Guardar"}
          </button>
          {state?.error && <p className="text-sm text-alert">{state.error}</p>}
          {state?.ok && <p className="text-sm text-muted">{state.ok}</p>}
        </div>
      </form>
    </details>
  );
}
