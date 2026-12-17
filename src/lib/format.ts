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

/** Las horas de POR3 son hora de Colombia. "19:30" -> "7:30 p. m." */
export function fmtTime(t: string | null | undefined) {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`;
}

/** Fecha de hoy en Colombia (YYYY-MM-DD). */
export function todayBogota() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
}

export function mapsUrl(location: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}

/** "Miércoles 17 de diciembre · 7:30 p. m." */
export function fmtWhen(date: Date | string, time: string | null | undefined) {
  const d = fmtDate(date, { weekday: "long", day: "numeric", month: "long" });
  const day = d.charAt(0).toUpperCase() + d.slice(1);
  const t = fmtTime(time);
  return t ? `${day} · ${t}` : day;
}
