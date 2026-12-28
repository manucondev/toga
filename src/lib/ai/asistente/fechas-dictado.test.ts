import { describe, expect, it } from "vitest";
import { fechaHoraLegible, validarFechaDictada } from "@/lib/ai/asistente/fechas-dictado";

/** Hoy, en todos los casos: lunes 28 de diciembre de 2026 (Madrid). */
const HOY = "2026-12-28";
const v = (fecha: string, texto: string, hora?: string, exigirHora = false) => validarFechaDictada({ fecha, hora, texto, hoy: HOY, exigirHora });

describe("fechas dictadas (el modelo da ISO; el servidor comprueba que encaja con lo dicho)", () => {
  it("el_15_de_febrero_a_las_diez_es_el_15_02_del_año_que_viene_a_las_10", () => {
    expect(v("2027-02-15", "el 15 de febrero a las diez", "10:00", true)).toEqual({ ok: true });
    expect(v("2027-02-15", "el quince de febrero a las 10", "10:00", true)).toEqual({ ok: true });
  });

  it("rechaza_un_dia_o_un_mes_que_no_es_el_dicho", () => {
    expect(v("2027-02-16", "el 15 de febrero a las diez", "10:00", true).ok).toBe(false);
    expect(v("2027-03-15", "el 15 de febrero a las diez", "10:00", true).ok).toBe(false);
  });

  it("rechaza_una_hora_que_no_es_la_dicha", () => {
    const r = v("2027-02-15", "el 15 de febrero a las diez", "11:00", true);
    expect(r).toMatchObject({ ok: false });
    expect(v("2027-02-15", "el 15 de febrero a las diez y media", "10:30", true)).toEqual({ ok: true });
    expect(v("2027-02-15", "el 15 de febrero a las diez y media", "10:00", true).ok).toBe(false);
    expect(v("2027-02-15", "el 15 de febrero a las 9:45", "09:45", true)).toEqual({ ok: true });
  });

  it("si_hace_falta_hora_y_no_se_dijo_es_ambigua", () => {
    const r = v("2027-02-15", "el 15 de febrero", "10:00", true);
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.motivo).toMatch(/hora/);
  });

  it("antes_del_dia_5_sin_mes_vale_el_proximo_dia_5", () => {
    expect(v("2027-01-05", "antes del día 5")).toEqual({ ok: true });
    expect(v("2027-02-05", "antes del día 5").ok).toBe(false); // el próximo día 5 es en enero
  });

  it("antes_del_dia_5_dicho_junto_a_febrero_acepta_el_5_de_febrero", () => {
    expect(v("2027-02-05", "antes del día 5 de febrero")).toEqual({ ok: true });
  });

  it("rechaza_fechas_pasadas", () => {
    const r = v("2026-12-27", "el 27 de diciembre");
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.motivo).toMatch(/pasad/);
  });

  it("rechaza_una_hora_ya_pasada_hoy", () => {
    const ahora = new Date("2026-12-28T12:00:00+01:00");
    expect(validarFechaDictada({ fecha: HOY, hora: "10:00", texto: "hoy a las diez", hoy: HOY, exigirHora: true, ahora }).ok).toBe(false);
    expect(validarFechaDictada({ fecha: HOY, hora: "17:00", texto: "hoy a las cinco", hoy: HOY, exigirHora: true, ahora })).toEqual({ ok: true });
  });

  it("rechaza_lo_que_no_dice_un_dia_concreto", () => {
    for (const texto of ["la semana que viene", "en unos días", "pronto", "a primeros de mes"]) {
      const r = v("2027-01-04", texto);
      expect(r, texto).toMatchObject({ ok: false });
      if (!r.ok) expect(r.motivo).toMatch(/ambigu/);
    }
  });

  it("mañana_pasado_mañana_y_dias_de_la_semana", () => {
    expect(v("2026-12-29", "mañana")).toEqual({ ok: true });
    expect(v("2026-12-30", "mañana").ok).toBe(false);
    expect(v("2026-12-30", "pasado mañana")).toEqual({ ok: true });
    expect(v("2027-01-01", "el viernes")).toEqual({ ok: true });
    expect(v("2027-01-02", "el viernes").ok).toBe(false);
    expect(v("2027-01-08", "el viernes 8")).toEqual({ ok: true });
    expect(v("2027-01-09", "el viernes 9").ok).toBe(false); // el 9 es sábado
  });

  it("los_numeros_de_expediente_y_los_años_no_cuentan_como_dia", () => {
    expect(v("2027-02-15", "vista del 2026/0007 el 15 de febrero de 2027 a las 10", "10:00", true)).toEqual({ ok: true });
  });

  it("rechaza_fechas_imposibles_o_demasiado_lejanas", () => {
    expect(v("2027-02-30", "el 30 de febrero").ok).toBe(false);
    expect(v("2029-02-15", "el 15 de febrero de 2029").ok).toBe(false);
  });

  it("la_fecha_se_muestra_en_español", () => {
    expect(fechaHoraLegible("2027-02-15", "10:00")).toBe("lunes 15 de febrero de 2027, a las 10:00");
    expect(fechaHoraLegible("2027-01-05")).toBe("martes 5 de enero de 2027");
  });
});
