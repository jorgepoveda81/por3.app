export function StatusBadge({ status }: { status: "open" | "in_progress" | "finished" }) {
  if (status === "finished") return <span className="label rounded-sm border border-line px-1.5 py-0.5">Finalizado</span>;
  if (status === "open")
    return <span className="label rounded-sm border border-navy px-1.5 py-0.5 text-navy">Inscripciones abiertas</span>;
  return (
    <span className="label inline-flex items-center gap-1.5 rounded-sm bg-lime px-1.5 py-0.5 text-navy">
      <span className="size-1.5 rounded-full bg-navy" />
      En juego
    </span>
  );
}
