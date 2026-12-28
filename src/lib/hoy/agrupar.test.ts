import { describe, expect, it } from "vitest";
import { agruparPorDia, frase, recuento, urgencia, type ElementoHoy } from "./agrupar";

const HOY = "2026-12-28";
const exp = { id: "e1", numero: "2026/0001", titulo: "Reclamación" };
const el = (p: Partial<ElementoHoy> & Pick<ElementoHoy, "id" | "tipo" | "fecha">): ElementoHoy => ({
  hora: null, titulo: p.id, detalle: null, expediente: exp, responsable: null, prioridad: null, ...p,
});

describe("urgencia", () => {
  it("separa vencido, hoy, esta semana (7 días) y después", () => {
    expect(urgencia("2026-12-27", HOY)).toBe("vencido");
    expect(urgencia(HOY, HOY)).toBe("hoy");
    expect(urgencia("2027-01-04", HOY)).toBe("semana");
    expect(urgencia("2027-01-05", HOY)).toBe("despues");
  });
});

describe("agruparPorDia", () => {
  it("ordena por día y, dentro del día, plazos primero, luego por hora y las tareas al final por prioridad", () => {
    const dias = agruparPorDia(
      [
        el({ id: "tarea-baja", tipo: "tarea", fecha: HOY, prioridad: "baja" }),
        el({ id: "cita-17", tipo: "cita", fecha: HOY, hora: "17:00" }),
        el({ id: "manana", tipo: "plazo", fecha: "2026-12-29" }),
        el({ id: "tarea-alta", tipo: "tarea", fecha: HOY, prioridad: "alta" }),
        el({ id: "senal-10", tipo: "senalamiento", fecha: HOY, hora: "10:00" }),
        el({ id: "plazo-hoy", tipo: "plazo", fecha: HOY }),
        el({ id: "vencido", tipo: "plazo", fecha: "2026-12-23" }),
      ],
      HOY,
    );
    expect(dias.map((d) => [d.fecha, d.urgencia])).toEqual([
      ["2026-12-23", "vencido"],
      [HOY, "hoy"],
      ["2026-12-29", "semana"],
    ]);
    expect(dias[1].elementos.map((e) => e.id)).toEqual(["plazo-hoy", "senal-10", "cita-17", "tarea-alta", "tarea-baja"]);
  });

  it("sin elementos, sin días", () => {
    expect(agruparPorDia([], HOY)).toEqual([]);
  });
});

describe("recuento y frase", () => {
  const elementos = [
    el({ id: "v", tipo: "plazo", fecha: "2026-12-23" }),
    el({ id: "p1", tipo: "plazo", fecha: HOY }),
    el({ id: "p2", tipo: "plazo", fecha: "2026-12-30" }),
    el({ id: "p-lejos", tipo: "plazo", fecha: "2027-01-20" }),
    el({ id: "s1", tipo: "senalamiento", fecha: "2026-12-30", hora: "10:00" }),
    el({ id: "c1", tipo: "cita", fecha: "2026-12-29", hora: "17:00" }),
    el({ id: "t1", tipo: "tarea", fecha: HOY }),
    el({ id: "t-vencida", tipo: "tarea", fecha: "2026-12-20" }),
  ];

  it("cuenta plazos vencidos, plazos de la semana (hoy incluido), señalamientos de la semana y tareas", () => {
    expect(recuento(elementos, HOY)).toEqual({ plazosVencidos: 1, plazosSemana: 2, senalamientosSemana: 1, tareas: 2 });
  });

  it("dice primero lo vencido, en singular o plural, y omite lo que es cero", () => {
    expect(frase({ plazosVencidos: 1, plazosSemana: 3, senalamientosSemana: 2, tareas: 4 })).toBe(
      "1 plazo vencido, 3 plazos esta semana, 2 señalamientos y 4 tareas tuyas.",
    );
    expect(frase({ plazosVencidos: 0, plazosSemana: 1, senalamientosSemana: 0, tareas: 1 })).toBe("1 plazo esta semana y 1 tarea tuya.");
    expect(frase({ plazosVencidos: 0, plazosSemana: 0, senalamientosSemana: 0, tareas: 0 })).toBe("Nada vence esta semana.");
  });
});
