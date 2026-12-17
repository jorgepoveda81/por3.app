"use client";

import { useActionState } from "react";
import { deleteGuest, mergeGuest, type FormState } from "@/app/actions";

type P = { id: string; name: string };

export function GuestRow({ guest, registered }: { guest: P & { tournaments: number }; registered: P[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mergeGuest, undefined);
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium">{guest.name}</div>
          <div className="text-xs text-muted">
            {guest.tournaments ? `${guest.tournaments} ${guest.tournaments === 1 ? "torneo" : "torneos"}` : "Sin torneos"}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form action={action} className="flex items-center gap-2">
            <input type="hidden" name="guestId" value={guest.id} />
            <select name="targetId" defaultValue="" required className="input h-9 w-auto max-w-44 py-0 text-sm">
              <option value="" disabled>
                Es la cuenta de…
              </option>
              {registered.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <button className="btn-ghost h-9 px-3 text-xs" disabled={pending}>
              {pending ? "Uniendo…" : "Unir"}
            </button>
          </form>
          {guest.tournaments === 0 && (
            <form action={deleteGuest}>
              <input type="hidden" name="guestId" value={guest.id} />
              <button className="h-9 rounded px-3 text-xs text-muted hover:bg-paper hover:text-alert">Borrar</button>
            </form>
          )}
        </div>
      </div>
      {state?.error && <p className="text-xs text-alert">{state.error}</p>}
      {state?.ok && <p className="text-xs text-muted">{state.ok}</p>}
    </li>
  );
}
