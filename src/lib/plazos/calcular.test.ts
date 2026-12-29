import { describe, expect, it } from "vitest";
import { calcularPlazo, primerDiaHabil, type EntradaPlazo } from "@/lib/plazos/calcular";
import { FESTIVOS_SEVILLA } from "@/lib/plazos/festivos-sevilla";

/**
 * CA-3.1 a CA-3.4. Los vencimientos esperados están contados a mano sobre el calendario (no con el código),
 * con las reglas leídas en el BOE el 27-12-2026 y los festivos de Sevilla de BOJA.
 */
const calcular = (e: Omit<EntradaPlazo, "festivos">) => calcularPlazo({ ...e, festivos: FESTIVOS_SEVILLA });

describe("civil, por días hábiles (LEC 130.2 y 133)", () => {
  it("cruza_agosto", () => {
    // Notificada el viernes 24-7-2026: 27-31 de julio son 5 días; agosto no cuenta; 1-4 y 7 de septiembre, 5 más.
    const r = calcular({ jurisdiccion: "civil", fechaNotificacion: "2026-07-24", duracion: 10, unidad: "dias" });
    expect(r.vencimiento).toBe("2026-09-07");
    expect(r.estado).toBe("verificado");
    expect(r.excluidos.filter((x) => x.motivo === "agosto")).toHaveLength(31);
  });

  it("cruza_navidad", () => {
    // Lunes 21-12-2026: 22 y 23 cuentan; del 24 al 6 de enero no; jueves 7, viernes 8 y lunes 11 de enero.
    const r = calcular({ jurisdiccion: "civil", fechaNotificacion: "2026-12-21", duracion: 5, unidad: "dias" });
    expect(r.vencimiento).toBe("2027-01-11");
  });

  it("salta_un_festivo_local", () => {
    // Viernes 17-4-2026: lunes 20, martes 21; el 22 es fiesta local de Sevilla; jueves 23.
    const r = calcular({ jurisdiccion: "civil", fechaNotificacion: "2026-04-17", duracion: 3, unidad: "dias" });
    expect(r.vencimiento).toBe("2026-04-23");
    expect(r.excluidos).toContainEqual({ fecha: "2026-04-22", motivo: "festivo: Fiesta local de Sevilla" });
    // CA-3.2: la explicación nombra el festivo y la fecha de vencimiento.
    expect(r.pasos.join(" ")).toContain("miércoles 22 de abril de 2026");
    expect(r.pasos.at(-1)).toBe("Vence el jueves 23 de abril de 2026.");
  });
});

describe("civil, por meses (LEC 133.3 y 133.4)", () => {
  it("dia_31_que_no_existe", () => {
    // 31-3-2026 + 1 mes: abril no tiene 31, vence el último día del mes, jueves 30.
    const r = calcular({ jurisdiccion: "civil", fechaNotificacion: "2026-03-31", duracion: 1, unidad: "meses" });
    expect(r.vencimiento).toBe("2026-04-30");
  });

  it("vencimiento_en_festivo_se_prorroga", () => {
    // 7-10-2026 + 2 meses = lunes 7-12 (Constitución, trasladada); martes 8 (Inmaculada); miércoles 9.
    const r = calcular({ jurisdiccion: "civil", fechaNotificacion: "2026-10-07", duracion: 2, unidad: "meses" });
    expect(r.vencimiento).toBe("2026-12-09");
    expect(r.excluidos.map((x) => x.fecha)).toEqual(["2026-12-07", "2026-12-08"]);
  });

  it("un_anio", () => {
    // 15-1-2026 + 1 año = viernes 15-1-2027.
    expect(calcular({ jurisdiccion: "civil", fechaNotificacion: "2026-01-15", duracion: 1, unidad: "anios" }).vencimiento).toBe("2027-01-15");
  });
});

describe("otras jurisdicciones", () => {
  it("penal_instruccion_todos_los_dias_habiles", () => {
    // Miércoles 23-12-2026, 3 días: 24, 25 (Navidad) y sábado 26 cuentan.
    const r = calcular({ jurisdiccion: "penal", variante: "instruccion", fechaNotificacion: "2026-12-23", duracion: 3, unidad: "dias" });
    expect(r.vencimiento).toBe("2026-12-26");
    expect(r.avisos.join(" ")).toMatch(/instrucción/);
  });

  it("penal_fuera_de_instruccion_avisa", () => {
    const r = calcular({ jurisdiccion: "penal", fechaNotificacion: "2026-07-24", duracion: 10, unidad: "dias" });
    expect(r.vencimiento).toBe("2026-09-07");
    expect(r.avisos).toHaveLength(1);
  });

  it("administrativo_agosto_habil", () => {
    // Viernes 31-7-2026, 10 días: del 3 al 7 y del 10 al 14 de agosto.
    expect(calcular({ jurisdiccion: "administrativo", fechaNotificacion: "2026-07-31", duracion: 10, unidad: "dias" }).vencimiento).toBe("2026-08-14");
  });

  it("administrativo_navidad_habil_pero_festivo_no", () => {
    // Miércoles 23-12-2026, 3 días: jueves 24; 25 festivo; lunes 28; martes 29.
    expect(calcular({ jurisdiccion: "administrativo", fechaNotificacion: "2026-12-23", duracion: 3, unidad: "dias" }).vencimiento).toBe("2026-12-29");
  });

  it("contencioso_meses_agosto_no_corre", () => {
    // 10-6-2026 + 2 meses = 10-8; agosto no corre (LJCA 128.2): un mes más, jueves 10-9.
    const r = calcular({ jurisdiccion: "contencioso", fechaNotificacion: "2026-06-10", duracion: 2, unidad: "meses" });
    expect(r.vencimiento).toBe("2026-09-10");
    expect(r.pasos.join(" ")).toMatch(/LJCA 128\.2/);
  });

  it("contencioso_derechos_fundamentales_agosto_habil", () => {
    // Jueves 30-7-2026, 10 días: viernes 31 y del 3 al 13 de agosto.
    const r = calcular({ jurisdiccion: "contencioso", variante: "derechos_fundamentales", fechaNotificacion: "2026-07-30", duracion: 10, unidad: "dias" });
    expect(r.vencimiento).toBe("2026-08-13");
    expect(r.avisos).toHaveLength(1);
  });

  it("social_despido_agosto_habil", () => {
    // Lunes 27-7-2026, 20 días: 28-31 julio (4), 3-7 (9), 10-14 (14), 17-21 (19), lunes 24 (20).
    const r = calcular({ jurisdiccion: "social", variante: "agosto_habil", fechaNotificacion: "2026-07-27", duracion: 20, unidad: "dias" });
    expect(r.vencimiento).toBe("2026-08-24");
  });

  it("social_ordinario_agosto_inhabil", () => {
    // Miércoles 29-7-2026, 5 días: 30, 31 de julio; 1, 2 y 3 de septiembre.
    expect(calcular({ jurisdiccion: "social", fechaNotificacion: "2026-07-29", duracion: 5, unidad: "dias" }).vencimiento).toBe("2026-09-03");
  });
});

describe("límites", () => {
  it("navidad_incluye_el_6_de_enero_aunque_falten_los_festivos", () => {
    // Sin festivos cargados, la regla de Navidad sola: del 24-12 al 6-1 inhábiles; vence el jueves 7-1-2027.
    const r = calcularPlazo({ jurisdiccion: "civil", fechaNotificacion: "2026-12-23", duracion: 1, unidad: "dias", festivos: [] });
    expect(r.vencimiento).toBe("2027-01-07");
  });

  it("sin_festivos_del_anio_queda_en_revision", () => {
    const r = calcular({ jurisdiccion: "civil", fechaNotificacion: "2028-03-01", duracion: 5, unidad: "dias" });
    expect(r.estado).toBe("en_revision");
    expect(r.avisos.join(" ")).toMatch(/2028/);
  });

  it("contencioso_meses_desde_el_31_que_cruza_agosto_sigue_de_fecha_a_fecha", () => {
    // 31-07 + 2 meses, más uno por agosto: 31-10 (no 30-10 por partir del 30-09 ya ajustado).
    const r = calcular({ jurisdiccion: "contencioso", fechaNotificacion: "2026-07-31", duracion: 2, unidad: "meses" });
    expect(r.vencimiento).toBe("2026-11-03"); // 31-10 sábado, 1-11 domingo, 2-11 festivo (Todos los Santos trasladado)
  });

  it("contencioso_que_cruza_dos_agostos_suma_dos_meses", () => {
    // 10-06-2026 + 14 meses = 10-08-2027; cruza agosto de 2026 y de 2027 → 10-10-2027 (domingo) → 11-10-2027.
    const r = calcular({ jurisdiccion: "contencioso", fechaNotificacion: "2026-06-10", duracion: 14, unidad: "meses" });
    expect(r.vencimiento).toBe("2027-10-11");
  });

  it("regla_general_que_salta_agosto_avisa_de_la_especial (CA-3.3)", () => {
    const social = calcular({ jurisdiccion: "social", fechaNotificacion: "2026-07-29", duracion: 5, unidad: "dias" });
    expect(social.avisos.join(" ")).toMatch(/43\.4/);
    const contencioso = calcular({ jurisdiccion: "contencioso", fechaNotificacion: "2026-06-10", duracion: 2, unidad: "meses" });
    expect(contencioso.avisos.join(" ")).toMatch(/derechos fundamentales/);
    const civil = calcular({ jurisdiccion: "civil", fechaNotificacion: "2026-07-24", duracion: 10, unidad: "dias" });
    expect(civil.avisos.join(" ")).toMatch(/urgente/);
    // En civil, lo urgente solo hace hábil agosto (LEC 131.3): saltar la Navidad no da aviso.
    expect(calcular({ jurisdiccion: "civil", fechaNotificacion: "2026-12-21", duracion: 5, unidad: "dias" }).avisos).toEqual([]);
    // Sin agosto ni Navidad de por medio, nada que avisar.
    expect(calcular({ jurisdiccion: "social", fechaNotificacion: "2026-04-17", duracion: 3, unidad: "dias" }).avisos).toEqual([]);
  });

  it("el_aviso_dice_que_periodo_se_ha_descontado (M7)", () => {
    const agosto = calcular({ jurisdiccion: "social", fechaNotificacion: "2026-07-29", duracion: 5, unidad: "dias" });
    expect(agosto.avisos[0]).toMatch(/^Se ha descontado agosto\./);
    const navidad = calcular({ jurisdiccion: "social", fechaNotificacion: "2026-12-21", duracion: 5, unidad: "dias" });
    expect(navidad.avisos[0]).toMatch(/^Se ha descontado del 24 de diciembre al 6 de enero\./);
    const ambos = calcular({ jurisdiccion: "social", fechaNotificacion: "2026-07-29", duracion: 120, unidad: "dias" });
    expect(ambos.avisos[0]).toMatch(/^Se han descontado agosto y del 24 de diciembre al 6 de enero\./);
    expect(agosto.avisos.join(" ")).not.toMatch(/ o del 24/);
  });
});

describe("primerDiaHabil (señalamientos y citas del seed)", () => {
  const habil = (iso: string, j: EntradaPlazo["jurisdiccion"], v?: EntradaPlazo["variante"]) => primerDiaHabil(iso, j, v, FESTIVOS_SEVILLA);

  it("un día hábil se queda como está", () => {
    expect(habil("2026-12-22", "civil")).toBe("2026-12-22");
  });

  it("un sábado pasa al lunes; si el lunes es festivo, al martes", () => {
    // Sábado 2-1-2027 en un despido (LRJS 43.4: Navidad hábil): lunes 4.
    expect(habil("2027-01-02", "social", "agosto_habil")).toBe("2027-01-04");
    // Sábado 27-2-2027: el domingo 28 no, el lunes 1-3 es el Día de Andalucía trasladado: martes 2.
    expect(habil("2027-02-27", "administrativo")).toBe("2027-03-02");
  });

  it("en civil, penal y social ordinario, Navidad es inhábil: hasta el 7 de enero", () => {
    expect(habil("2026-12-29", "civil")).toBe("2027-01-07");
    expect(habil("2027-01-05", "penal")).toBe("2027-01-07");
    expect(habil("2027-01-05", "social")).toBe("2027-01-07");
    // Una cita en el despacho (regla administrativa: sin sábados, domingos ni festivos) sí puede ser el 5.
    expect(habil("2027-01-05", "administrativo")).toBe("2027-01-05");
  });
});
