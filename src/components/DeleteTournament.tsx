"use client";

import { useState } from "react";
import { deleteTournament } from "@/app/actions";

export function DeleteTournament({ id, name, played }: { id: string; name: string; played: number }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className="btn-ghost text-alert hover:border-alert" onClick={() => setAsking(true)}>
        Eliminar torneo
      </button>
    );
  return (
    <form action={deleteTournament} className="w-full rounded-md border border-alert/50 bg-card p-4 sm:w-80">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="confirm" value="1" />
      <p className="text-sm">
        ¿Eliminar <b>{name}</b>?{" "}
        {played > 0 ? `Se borran las rondas y ${played} resultados; también salen del ranking.` : "Se borran las inscripciones y rondas."} No se puede deshacer.
      </p>
      <div className="mt-3 flex gap-2">
        <button className="h-10 rounded-md bg-alert px-4 text-sm font-semibold text-white">Sí, eliminar</button>
        <button type="button" className="btn-ghost" onClick={() => setAsking(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
