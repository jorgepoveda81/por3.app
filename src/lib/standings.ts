// Cálculo de tabla individual a partir de partidos (puntos de equipo = puntos de cada jugador).

export type MatchResult = {
  teamA: [string, string];
  teamB: [string, string];
  scoreA: number | null;
  scoreB: number | null;
};

export type StandingRow = {
  playerId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  pointsFor: number;
  pointsAgainst: number;
  diff: number;
};

export function computeStandings(playerIds: string[], matches: MatchResult[]): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    playerIds.map((id) => [
      id,
      { playerId: id, played: 0, won: 0, drawn: 0, lost: 0, pointsFor: 0, pointsAgainst: 0, diff: 0 },
    ]),
  );
  const row = (id: string) => {
    if (!rows.has(id)) {
      rows.set(id, { playerId: id, played: 0, won: 0, drawn: 0, lost: 0, pointsFor: 0, pointsAgainst: 0, diff: 0 });
    }
    return rows.get(id)!;
  };
  for (const m of matches) {
    if (m.scoreA == null || m.scoreB == null) continue;
    const sides: [[string, string], number, number][] = [
      [m.teamA, m.scoreA, m.scoreB],
      [m.teamB, m.scoreB, m.scoreA],
    ];
    for (const [team, mine, theirs] of sides) {
      for (const p of team) {
        const r = row(p);
        r.played++;
        r.pointsFor += mine;
        r.pointsAgainst += theirs;
        if (mine > theirs) r.won++;
        else if (mine < theirs) r.lost++;
        else r.drawn++;
      }
    }
  }
  const out = [...rows.values()];
  for (const r of out) r.diff = r.pointsFor - r.pointsAgainst;
  // Orden: puntos, luego partidos ganados, luego diferencia.
  out.sort((a, b) => b.pointsFor - a.pointsFor || b.won - a.won || b.diff - a.diff);
  return out;
}

/** Valida un marcador contra la configuración del torneo. Devuelve mensaje de error o null. */
export function validateScore(a: number, b: number, pointsPerMatch: number | null): string | null {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return "Marcador inválido";
  if (pointsPerMatch != null && a + b !== pointsPerMatch) {
    return `La suma debe ser ${pointsPerMatch} (va ${a + b})`;
  }
  return null;
}
