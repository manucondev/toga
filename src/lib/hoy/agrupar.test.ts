import { describe, expect, it } from "vitest";
import { agruparPorDia, destacado, etiquetaDia, fechaHoy, frase, primero, recuento, textoDias, urgencia, transcurrido, ritmo, semanaDe, type ElementoHoy } from "./agrupar";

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

describe("destacado", () => {
  it("elige el plazo vencido más antiguo y cuenta los días", () => {
    const d = destacado(
      [el({ id: "v1", tipo: "plazo", fecha: "2026-12-26" }), el({ id: "v2", tipo: "plazo", fecha: "2026-12-20" }), el({ id: "t", tipo: "tarea", fecha: "2026-12-01" })],
      HOY,
    );
    expect(d?.elemento.id).toBe("v2");
    expect(d?.dias).toBe(-8);
  });
  it("si no hay vencidos, el plazo de hoy o el próximo; nunca una tarea ni un señalamiento", () => {
    expect(destacado([el({ id: "s", tipo: "senalamiento", fecha: HOY }), el({ id: "p", tipo: "plazo", fecha: "2027-01-02" })], HOY)).toEqual({
      elemento: expect.objectContaining({ id: "p" }),
      dias: 5,
    });
    expect(destacado([el({ id: "t", tipo: "tarea", fecha: HOY })], HOY)).toBeNull();
  });
});

describe("textoDias", () => {
  it("dice cuánto falta o cuánto hace", () => {
    expect(textoDias(-1)).toBe("Vencido ayer");
    expect(textoDias(-3)).toBe("Vencido hace 3 días");
    expect(textoDias(0)).toBe("Vence hoy");
    expect(textoDias(1)).toBe("Vence mañana");
    expect(textoDias(9)).toBe("Vence en 9 días");
  });
});

describe("etiquetaDia", () => {
  it("usa hoy y mañana, y el día de la semana para el resto", () => {
    expect(etiquetaDia(HOY, HOY)).toBe("Hoy");
    expect(etiquetaDia("2026-12-29", HOY)).toBe("Mañana");
    expect(etiquetaDia("2026-12-30", HOY)).toBe("Miércoles");
    expect(etiquetaDia("2026-12-26", HOY)).toBe("Sábado");
  });
});

describe("primero", () => {
  it("da el primer elemento de un tipo desde hoy hasta dentro de 7 días", () => {
    const lista = [
      el({ id: "vencido", tipo: "plazo", fecha: "2026-12-20" }),
      el({ id: "lejos", tipo: "plazo", fecha: "2027-01-10" }),
      el({ id: "jueves", tipo: "plazo", fecha: "2026-12-31" }),
    ];
    expect(primero(lista, "plazo", HOY)?.id).toBe("jueves");
    expect(primero(lista, "senalamiento", HOY)).toBeNull();
  });
});

describe("fechaHoy", () => {
  it("da el día de la semana y la fecha sin el año", () => {
    expect(fechaHoy(HOY)).toBe("lunes, 28 de diciembre");
  });
});

describe("transcurrido", () => {
  it("la parte del plazo ya consumida, de 0 a 1", () => {
    expect(transcurrido("2026-12-01", "2026-12-21", "2026-12-11")).toBe(0.5);
    expect(transcurrido("2026-12-01", "2026-12-21", "2026-12-01")).toBe(0);
  });
  it("no pasa de 1 si ya venció, ni baja de 0 si aún no ha empezado", () => {
    expect(transcurrido("2026-12-01", "2026-12-21", "2027-01-05")).toBe(1);
    expect(transcurrido("2026-12-01", "2026-12-21", "2026-11-20")).toBe(0);
  });
  it("un plazo que empieza y vence el mismo día está consumido el día que vence", () => {
    expect(transcurrido("2026-12-21", "2026-12-21", "2026-12-21")).toBe(1);
  });
});

describe("ritmo y semana (tarjeta naranja y calendario de Hoy)", () => {
  it("el ritmo de la semana según lo que vence o se celebra en 7 días", () => {
    expect(ritmo(0)).toBe("tranquila");
    expect(ritmo(2)).toBe("tranquila");
    expect(ritmo(3)).toBe("con ritmo");
    expect(ritmo(6)).toBe("intensa");
  });
  it("la semana de lunes a domingo que contiene el día", () => {
    expect(semanaDe("2026-12-28")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(semanaDe("2027-01-03")[0]).toBe("2026-12-28");
  });
});
