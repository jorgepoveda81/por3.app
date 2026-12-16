import { describe, expect, it } from "vitest";
import { generateAmericano, suggestedRounds } from "./americano";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

function partnerCounts(rounds: ReturnType<typeof generateAmericano>) {
  const c = new Map<string, number>();
  for (const r of rounds)
    for (const m of r.matches)
      for (const [a, b] of [m.teamA, m.teamB]) {
        const k = [a, b].sort().join("|");
        c.set(k, (c.get(k) ?? 0) + 1);
      }
  return c;
}

function checkRoundsValid(rounds: ReturnType<typeof generateAmericano>, players: string[]) {
  for (const r of rounds) {
    const seen = [...r.resting];
    for (const m of r.matches) seen.push(...m.teamA, ...m.teamB);
    expect(seen.sort()).toEqual([...players].sort());
  }
}

describe("generateAmericano", () => {
  it("8 jugadores, 2 canchas, 7 rondas: cada uno es pareja de todos exactamente una vez", () => {
    const p = ids(8);
    const rounds = generateAmericano(p, 2, 7, 42);
    checkRoundsValid(rounds, p);
    const c = partnerCounts(rounds);
    expect(c.size).toBe(28);
    expect([...c.values()].every((v) => v === 1)).toBe(true);
  });

  it("16 jugadores, 4 canchas, 15 rondas: parejas sin repetir", () => {
    const p = ids(16);
    const rounds = generateAmericano(p, 4, 15, 7);
    checkRoundsValid(rounds, p);
    expect([...partnerCounts(rounds).values()].every((v) => v === 1)).toBe(true);
  });

  it("10 jugadores, 2 canchas: descansos repartidos (diferencia máx. 1)", () => {
    const p = ids(10);
    const rounds = generateAmericano(p, 2, 10, 3);
    checkRoundsValid(rounds, p);
    const rests = new Map(p.map((x) => [x, 0]));
    for (const r of rounds) {
      expect(r.resting).toHaveLength(2);
      for (const x of r.resting) rests.set(x, rests.get(x)! + 1);
    }
    const v = [...rests.values()];
    expect(Math.max(...v) - Math.min(...v)).toBeLessThanOrEqual(1);
  });

  it("12 jugadores con solo 2 canchas: 4 descansan por ronda y pocas parejas repetidas", () => {
    const p = ids(12);
    const rounds = generateAmericano(p, 2, 11, 9);
    checkRoundsValid(rounds, p);
    const c = partnerCounts(rounds);
    expect(Math.max(...c.values())).toBeLessThanOrEqual(2);
  });

  it("rechaza menos de 4 jugadores", () => {
    expect(() => generateAmericano(ids(3), 1, 3)).toThrow();
  });
});

describe("suggestedRounds", () => {
  it("todos juegan: n-1", () => {
    expect(suggestedRounds(8, 2)).toBe(7);
    expect(suggestedRounds(16, 4)).toBe(15);
  });
  it("con descansos: múltiplo del ciclo para igualar partidos", () => {
    expect(suggestedRounds(10, 2)).toBe(10); // descansan 2, ciclo 5
    expect(suggestedRounds(9, 2)).toBe(9); // descansa 1, ciclo 9
    expect(suggestedRounds(12, 2)).toBe(12); // descansan 4, ciclo 3
  });
});
