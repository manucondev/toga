import { describe, expect, it } from "vitest";
import { fechaRelativa, historial } from "./historial";

const ahora = new Date("2026-12-28T11:00:00Z"); // lunes, 12:00 en Madrid

describe("historial del asistente (B10)", () => {
  it("fecha corta y relativa", () => {
    expect(fechaRelativa("2026-12-28T09:24:00Z", ahora)).toBe("10:24");
    expect(fechaRelativa("2026-12-27T20:00:00Z", ahora)).toBe("ayer");
    expect(fechaRelativa("2026-12-23T10:00:00Z", ahora)).toBe("mié 23");
    expect(fechaRelativa("2026-12-10T10:00:00Z", ahora)).toBe("10 dic");
    expect(fechaRelativa("2025-11-10T10:00:00Z", ahora)).toBe("10 nov 2025");
  });

  it("las que tienen propuestas pendientes van primero; luego, la más reciente", () => {
    const filas = historial(
      [
        { id: "a", titulo: "Reciente", updated_at: "2026-12-28T10:00:00Z", expedientes: null },
        { id: "b", titulo: "Con propuesta", updated_at: "2026-12-20T10:00:00Z", expedientes: { numero: "2025/0003" } },
        { id: "c", titulo: "Antigua", updated_at: "2026-12-01T10:00:00Z", expedientes: [{ numero: "2025/0001" }] },
      ],
      new Map([["b", 2]]),
      ahora,
    );
    expect(filas.map((f) => f.id)).toEqual(["b", "a", "c"]);
    expect(filas[0]).toMatchObject({ numero: "2025/0003", pendientes: 2 });
    expect(filas[1]).toMatchObject({ numero: null, pendientes: 0 });
    expect(filas[2].numero).toBe("2025/0001");
  });
});
