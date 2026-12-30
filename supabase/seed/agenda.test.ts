import { describe, expect, it } from "vitest";
import { FESTIVOS_SEVILLA } from "@/lib/plazos/festivos-sevilla";
import { EXPEDIENTES } from "./datos";
import { eventosDemo, plazosDemo, tareasDemo } from "./agenda";

/**
 * La agenda de demo se calcula respecto al día en que se ejecuta el seed. Se prueba con cada día de 2026 y 2027
 * (los años con festivos cargados) como día de ejecución: ningún señalamiento, cita, tarea ni vencimiento cae en
 * sábado, domingo o festivo, y cada señalamiento está en el juzgado de su propio expediente, que sigue vivo.
 * La comprobación es independiente del calculador: mira el día de la semana y la lista de festivos.
 */
const festivos = new Set(FESTIVOS_SEVILLA.map((f) => f.fecha));
const diaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const esLaborable = (iso: string) => diaSemana(iso) !== 0 && diaSemana(iso) !== 6 && !festivos.has(iso);
const enNavidad = (iso: string) => (iso.slice(5, 7) === "12" && iso.slice(8) >= "24") || (iso.slice(5, 7) === "01" && iso.slice(8) <= "06");

const bases: Date[] = [];
for (let d = new Date(Date.UTC(2026, 0, 1, 12)); d < new Date(Date.UTC(2027, 11, 1, 12)); d.setUTCDate(d.getUTCDate() + 1)) bases.push(new Date(d));

describe("agenda de demo (seed)", () => {
  it("ningún señalamiento, cita o tarea cae en día no laborable, sea cual sea el día del seed", () => {
    for (const base of bases) {
      for (const e of eventosDemo(base)) expect(esLaborable(e.fecha), `${e.clave} el ${e.fecha} (seed del ${base.toISOString().slice(0, 10)})`).toBe(true);
      for (const t of tareasDemo(base)) if (t.fechaLimite) expect(esLaborable(t.fechaLimite), `${t.clave} el ${t.fechaLimite}`).toBe(true);
      for (const p of plazosDemo(base)) expect(esLaborable(p.resultado.vencimiento), `${p.clave} vence el ${p.resultado.vencimiento}`).toBe(true);
    }
  });

  it("los señalamientos respetan agosto y Navidad salvo en despido (LRJS 43.4)", () => {
    for (const base of bases) {
      for (const e of eventosDemo(base).filter((x) => x.tipo === "senalamiento")) {
        const exp = EXPEDIENTES.find((x) => x.clave === e.expediente)!;
        if (exp.materia === "Despido") continue;
        expect(e.fecha.slice(5, 7), `${e.clave} el ${e.fecha}`).not.toBe("08");
        expect(enNavidad(e.fecha), `${e.clave} el ${e.fecha}`).toBe(false);
      }
    }
  });

  it("cada señalamiento está en el órgano judicial de su expediente, y el expediente no está cerrado", () => {
    for (const e of eventosDemo().filter((x) => x.tipo === "senalamiento")) {
      const exp = EXPEDIENTES.find((x) => x.clave === e.expediente);
      expect(exp, e.clave).toBeDefined();
      expect(exp!.organo_judicial, e.clave).toBeTruthy();
      expect(e.lugar.startsWith(exp!.organo_judicial!), `${e.clave}: ${e.lugar}`).toBe(true);
      expect(exp!.estado, e.clave).not.toBe("cerrado");
    }
  });

  it("ningún plazo pendiente está en un expediente cerrado (lo primero que enseña Hoy)", () => {
    for (const p of plazosDemo().filter((x) => !x.cumplido)) {
      const exp = EXPEDIENTES.find((x) => x.clave === p.expediente);
      expect(exp, p.clave).toBeDefined();
      expect(exp!.estado, p.clave).not.toBe("cerrado");
    }
  });

  it("el juicio de despido de Jiménez: en su Juzgado de lo Social nº 1 y, con el seed del 27-12-2026, el lunes 4 de enero", () => {
    const juicio = eventosDemo(new Date(Date.UTC(2026, 11, 27, 12))).find((e) => e.clave === "V02")!;
    expect(juicio.lugar).toBe("Juzgado de lo Social nº 1 de Sevilla");
    expect(juicio.fecha).toBe("2027-01-04");
  });
});
