import { describe, expect, it } from "vitest";
import { generarIcs } from "./ics";

const AHORA = new Date("2026-12-27T10:00:00Z");

describe("generarIcs", () => {
  it("vencimiento_es_evento_de_dia_completo", () => {
    const ics = generarIcs([{ uid: "p1", tipo: "dia", fecha: "2026-12-31", resumen: "Vence: recurso" }], AHORA);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270101\r\n");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("senalamiento_con_hora_en_utc_y_una_hora_por_defecto", () => {
    const ics = generarIcs([{ uid: "e1", tipo: "hora", inicio: "2026-09-15T10:00:00+02:00", resumen: "Audiencia previa", lugar: "Juzgado n.º 5, sala 3" }], AHORA);
    expect(ics).toContain("DTSTART:20260915T080000Z\r\n");
    expect(ics).toContain("DTEND:20260915T090000Z\r\n");
    expect(ics).toContain("LOCATION:Juzgado n.º 5\\, sala 3\r\n");
  });

  it("lineas_largas_se_pliegan_sin_pasar_de_75_octetos", () => {
    const ics = generarIcs([{ uid: "t", tipo: "dia", fecha: "2026-12-31", resumen: "Contestación ".repeat(20) }], AHORA);
    for (const linea of ics.split("\r\n")) expect(new TextEncoder().encode(linea).length).toBeLessThanOrEqual(75);
    expect(ics).toContain("\r\n Contestación");
  });
});
