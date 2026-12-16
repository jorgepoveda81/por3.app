"use client";

import { useActionState, useRef, useEffect } from "react";
import { createPlayer, type FormState } from "@/app/actions";

export function AddPlayerForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createPlayer, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="panel grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="space-y-1.5">
        <span className="label">Nombre</span>
        <input name="name" className="input" required />
      </label>
      <label className="space-y-1.5">
        <span className="label">Correo (opcional)</span>
        <input name="email" type="email" className="input" placeholder="Para vincular su cuenta" />
      </label>
      <button className="btn h-11" disabled={pending}>
        Agregar
      </button>
      {(state?.error || state?.ok) && (
        <p className={`text-sm sm:col-span-3 ${state.error ? "text-alert" : "text-court"}`}>{state.error ?? state.ok}</p>
      )}
    </form>
  );
}
