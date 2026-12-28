import { describe, expect, it } from "vitest";
import { diaCorto, diaLargo, horaMadrid, instanteMadrid, lunesDe, mayusculaInicial } from "./fechas";

describe("fechas de Madrid", () => {
  it("cambio_de_hora_de_2026", () => {
    // En 2026 la hora cambia el 29 de marzo y el 25 de octubre.
    expect(instanteMadrid("2026-03-28", "10:00")).toBe("2026-03-28T10:00:00+01:00");
    expect(instanteMadrid("2026-03-29", "10:00")).toBe("2026-03-29T10:00:00+02:00");
    expect(instanteMadrid("2026-10-24", "10:00")).toBe("2026-10-24T10:00:00+02:00");
    expect(instanteMadrid("2026-10-25", "10:00")).toBe("2026-10-25T10:00:00+01:00");
    expect(horaMadrid(instanteMadrid("2026-07-15", "09:30"))).toBe("09:30");
  });

  it("lunes_de_la_semana", () => {
    expect(lunesDe("2026-12-27")).toBe("2026-12-21"); // domingo
    expect(lunesDe("2026-12-21")).toBe("2026-12-21");
  });
});

describe("mayúsculas en las fechas (V-2)", () => {
  it("pone en mayúscula solo la primera letra", () => {
    expect(mayusculaInicial("semana del 28 dic al 3 ene")).toBe("Semana del 28 dic al 3 ene");
    expect(mayusculaInicial("")).toBe("");
  });
  it("el encabezado del día no lleva mayúsculas inglesas", () => {
    expect(diaLargo("2026-12-28")).toBe("Lunes, 28 de diciembre");
    expect(diaLargo("2027-01-03")).toBe("Domingo, 3 de enero");
  });
});

describe("fecha corta de las listas (V-8)", () => {
  it("sin año si es el actual, con año si no", () => {
    expect(diaCorto("2026-12-29", "2026-12-28")).toBe("29 dic");
    expect(diaCorto("2027-03-04", "2026-12-28")).toBe("4 mar 2027");
  });
});
