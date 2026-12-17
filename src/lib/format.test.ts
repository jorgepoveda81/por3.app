import { describe, expect, it } from "vitest";
import { fmtTime, fmtWhen } from "./format";

describe("formato de hora Colombia", () => {
  it("convierte HH:MM a 12 horas", () => {
    expect(fmtTime("19:30")).toBe("7:30 p. m.");
    expect(fmtTime("07:05")).toBe("7:05 a. m.");
    expect(fmtTime("00:00")).toBe("12:00 a. m.");
    expect(fmtTime("12:00")).toBe("12:00 p. m.");
    expect(fmtTime(null)).toBeNull();
  });
  it("arma fecha y hora sin correr el día", () => {
    expect(fmtWhen(new Date("2026-12-18T00:00:00Z"), "19:00")).toBe("Viernes, 18 de diciembre · 7:00 p. m.");
  });
});
