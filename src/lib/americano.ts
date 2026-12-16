// Generador de rondas para formato Americano.
// Cada ronda: los jugadores cambian de pareja; los puntos son individuales.
// Objetivo: que cada jugador sea pareja de todos los demás lo más parejo posible,
// repartir los descansos y variar los rivales.

export type Pair = [string, string];
export type ScheduledMatch = { court: number; teamA: Pair; teamB: Pair };
export type ScheduledRound = { round: number; matches: ScheduledMatch[]; resting: string[] };

type Counter = Map<string, number>;
const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const get = (m: Counter, a: string, b: string) => m.get(key(a, b)) ?? 0;
const inc = (m: Counter, a: string, b: string) => m.set(key(a, b), get(m, a, b) + 1);

// RNG con semilla (mulberry32) para que los cuadros sean reproducibles en pruebas.
export function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Jugadores que juegan y descansan en cada ronda. */
export function roundCapacity(players: number, courts: number) {
  const playing = Math.min(courts, Math.floor(players / 4)) * 4;
  return { playing, resting: players - playing };
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Cada cuántas rondas todos han descansado lo mismo (1 si nadie descansa). */
export function restCycle(players: number, courts: number) {
  const { resting } = roundCapacity(players, courts);
  return resting === 0 ? 1 : players / gcd(players, resting);
}

/**
 * Rondas sugeridas: cerca de n-1 (todos hacen pareja con todos), ajustado a un múltiplo
 * del ciclo de descansos para que todos jueguen la misma cantidad de partidos.
 */
export function suggestedRounds(players: number, courts: number): number {
  const target = Math.max(1, players - 1);
  const cycle = restCycle(players, courts);
  return Math.max(cycle, Math.round(target / cycle) * cycle);
}

export function generateAmericano(
  playerIds: string[],
  courts: number,
  numRounds: number,
  seed = Date.now(),
): ScheduledRound[] {
  const n = playerIds.length;
  if (new Set(playerIds).size !== n) throw new Error("Jugadores repetidos");
  if (n < 4) throw new Error("Se necesitan al menos 4 jugadores");
  if (courts < 1) throw new Error("Se necesita al menos 1 cancha");
  if (numRounds < 1) throw new Error("Se necesita al menos 1 ronda");

  const rand = rng(seed);
  const players = shuffle(playerIds, rand);
  const activeCourts = Math.min(courts, Math.floor(n / 4));
  const partners: Counter = new Map();
  const opponents: Counter = new Map();
  const rests = new Map(players.map((p) => [p, 0]));
  const rounds: ScheduledRound[] = [];

  // Caso ideal: todos juegan cada ronda y n es múltiplo de 4 -> método del círculo,
  // garantiza que cada jugador sea pareja de cada otro exactamente una vez cada n-1 rondas.
  const useCircle = n % 4 === 0 && activeCourts * 4 === n;

  for (let r = 0; r < numRounds; r++) {
    let active: string[];
    let resting: string[] = [];
    if (activeCourts * 4 < n) {
      const restCount = n - activeCourts * 4;
      // Descansan los que menos han descansado (desempate aleatorio).
      const order = shuffle(players, rand).sort((a, b) => rests.get(a)! - rests.get(b)!);
      resting = order.slice(0, restCount);
      active = players.filter((p) => !resting.includes(p));
    } else {
      active = players;
    }

    let pairs: Pair[];
    if (useCircle) {
      pairs = circlePairs(players, r % (n - 1));
    } else {
      pairs = bestPairs(active, partners, rand);
    }
    const matches = bestMatchups(pairs, opponents, rand);

    for (const m of matches) {
      inc(partners, m.teamA[0], m.teamA[1]);
      inc(partners, m.teamB[0], m.teamB[1]);
      for (const a of m.teamA) for (const b of m.teamB) inc(opponents, a, b);
    }
    for (const p of resting) rests.set(p, rests.get(p)! + 1);
    rounds.push({ round: r + 1, matches, resting });
  }
  return rounds;
}

function circlePairs(players: string[], r: number): Pair[] {
  const n = players.length;
  const m = n - 1;
  const pairs: Pair[] = [[players[n - 1], players[r]]];
  for (let i = 1; i < n / 2; i++) {
    pairs.push([players[(r + i) % m], players[(r - i + m) % m]]);
  }
  return pairs;
}

// Empareja jugadores activos minimizando parejas repetidas (búsqueda aleatoria + mejora local).
function bestPairs(active: string[], partners: Counter, rand: () => number): Pair[] {
  const cost = (ps: Pair[]) => ps.reduce((s, [a, b]) => s + get(partners, a, b) ** 2, 0);
  let best: Pair[] = [];
  let bestCost = Infinity;
  for (let attempt = 0; attempt < 60 && bestCost > 0; attempt++) {
    const s = shuffle(active, rand);
    const ps: Pair[] = [];
    for (let i = 0; i < s.length; i += 2) ps.push([s[i], s[i + 1]]);
    // Mejora local: intercambiar miembros entre parejas mientras baje el costo.
    let improved = true;
    while (improved) {
      improved = false;
      for (let i = 0; i < ps.length; i++) {
        for (let j = i + 1; j < ps.length; j++) {
          const [a, b] = ps[i];
          const [c, d] = ps[j];
          const now = get(partners, a, b) ** 2 + get(partners, c, d) ** 2;
          const alt1 = get(partners, a, c) ** 2 + get(partners, b, d) ** 2;
          const alt2 = get(partners, a, d) ** 2 + get(partners, b, c) ** 2;
          if (alt1 < now && alt1 <= alt2) {
            ps[i] = [a, c];
            ps[j] = [b, d];
            improved = true;
          } else if (alt2 < now) {
            ps[i] = [a, d];
            ps[j] = [b, c];
            improved = true;
          }
        }
      }
    }
    const c = cost(ps);
    if (c < bestCost) {
      best = ps;
      bestCost = c;
    }
  }
  return best;
}

// Junta parejas en partidos minimizando rivales repetidos.
function bestMatchups(pairs: Pair[], opponents: Counter, rand: () => number): ScheduledMatch[] {
  const vs = (x: Pair, y: Pair) =>
    get(opponents, x[0], y[0]) + get(opponents, x[0], y[1]) + get(opponents, x[1], y[0]) + get(opponents, x[1], y[1]);
  let best: Pair[] = pairs;
  let bestCost = Infinity;
  for (let attempt = 0; attempt < 200 && bestCost > 0; attempt++) {
    const s = shuffle(pairs, rand);
    let c = 0;
    for (let i = 0; i < s.length; i += 2) c += vs(s[i], s[i + 1]) ** 2;
    if (c < bestCost) {
      best = s;
      bestCost = c;
    }
  }
  const matches: ScheduledMatch[] = [];
  for (let i = 0; i < best.length; i += 2) {
    matches.push({ court: i / 2 + 1, teamA: best[i], teamB: best[i + 1] });
  }
  return matches;
}
