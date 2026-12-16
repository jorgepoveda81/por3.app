import { describe, expect, it } from "vitest";
import { computeStandings, validateScore } from "./standings";

describe("computeStandings", () => {
  it("suma puntos individuales y ordena", () => {
    const s = computeStandings(["a", "b", "c", "d"], [
      { teamA: ["a", "b"], teamB: ["c", "d"], scoreA: 15, scoreB: 9 },
      { teamA: ["a", "c"], teamB: ["b", "d"], scoreA: 10, scoreB: 14 },
      { teamA: ["a", "d"], teamB: ["b", "c"], scoreA: null, scoreB: null },
    ]);
    expect(s.map((r) => r.playerId)).toEqual(["b", "a", "d", "c"]);
    expect(s[0]).toMatchObject({ pointsFor: 29, won: 2, played: 2, diff: 10 });
  });
  it("valida suma 24", () => {
    expect(validateScore(15, 9, 24)).toBeNull();
    expect(validateScore(15, 8, 24)).toMatch(/24/);
    expect(validateScore(6, 3, null)).toBeNull();
  });
});
