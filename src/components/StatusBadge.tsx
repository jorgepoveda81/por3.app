export function StatusBadge({ status }: { status: "in_progress" | "finished" }) {
  return status === "finished" ? (
    <span className="label rounded-sm border border-line px-1.5 py-0.5">Finalizado</span>
  ) : (
    <span className="label inline-flex items-center gap-1.5 rounded-sm bg-court-soft px-1.5 py-0.5 text-court">
      <span className="size-1.5 rounded-full bg-court" />
      En juego
    </span>
  );
}
