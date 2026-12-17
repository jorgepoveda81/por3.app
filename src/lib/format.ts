export function fmtDate(d: Date | string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return new Intl.DateTimeFormat("es-CO", { ...opts, timeZone: "UTC" }).format(new Date(d));
}

export function pointsLabel(p: number | null) {
  return p == null ? "Marcador libre" : `Suma ${p}`;
}

/** 3 -> "3.ª categoría" */
export function categoryLabel(c: number | null | undefined) {
  return c ? `${c}.ª categoría` : null;
}
