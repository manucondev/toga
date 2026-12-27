import { describe, expect, it } from "vitest";
import type { Extraccion } from "@/lib/ai/extraccion/esquema";
import { codigoSalida, puntuarCaso, resumir, type Esperado, type PuntuacionCaso } from "./puntuar";

// Datos ficticios.
const OBTENIDO: Extraccion = {
  tipo_documental: "sentencia",
  resumen: "a\nb\nc",
  fechas: [
    { fecha: "2026-12-01", significado: "Juicio" },
    { fecha: "2026-11-14", significado: "Sentencia" },
  ],
  partes: [{ nombre: "CONSTRUCCIONES FICTICIAS, S.L.", rol: "demandada", documento: null }],
  importes: [{ cantidad: 12450.5, concepto: "Principal" }],
  organo: "Juzgado de Primera Instancia n.º 5 de Sevilla",
  numero_autos: "Procedimiento ordinario 812/2026",
  cliente_detectado: { nombre: null, documento: null, email: null, telefono: null, direccion: null },
};

const ESPERADO: Esperado = {
  tipo_documental: "sentencia",
  fechas: ["2026-11-14", "2026-12-01"],
  partes: ["Construcciones Ficticias, S.L."],
  organo: "Juzgado de Primera Instancia nº 5 de Sevilla",
  numero_autos: "Ordinario 812/2026",
  importes: [12450.5],
};

describe("puntuarCaso", () => {
  it("puntuar_fechas_por_conjunto", () => {
    expect(puntuarCaso(ESPERADO, OBTENIDO).fechas).toBe(1);
    expect(puntuarCaso({ ...ESPERADO, fechas: ["2026-11-14", "2027-01-10"] }, OBTENIDO).fechas).toBe(0.5);
    expect(puntuarCaso({ ...ESPERADO, fechas: [] }, OBTENIDO).fechas).toBeNull();
    expect(puntuarCaso(ESPERADO, null).fechas).toBe(0);
  });

  it("fechas_inventadas_restan", () => {
    // Una fecha que no está en el documento (en ningún formato) es inventada y resta (CA-2.7: acierto, no solo cobertura).
    const texto = "En Sevilla, a 14 de noviembre de 2026. Juicio señalado para el 01/12/2026.";
    expect(puntuarCaso(ESPERADO, OBTENIDO, texto).fechas).toBe(1);
    const conInventada = { ...OBTENIDO, fechas: [...OBTENIDO.fechas, { fecha: "2026-10-03", significado: "Inventada" }] };
    expect(puntuarCaso(ESPERADO, conInventada, texto).fechas).toBeCloseTo(2 / 3);
    // Una fecha extra que sí está en el texto no resta: el caso solo lista lo que el generador escribe seguro.
    const conExtraReal = { ...OBTENIDO, fechas: [...OBTENIDO.fechas, { fecha: "2026-03-05", significado: "Hecho" }] };
    expect(puntuarCaso(ESPERADO, conExtraReal, `${texto} Los hechos ocurrieron el 5 de marzo de 2026.`).fechas).toBe(1);
  });

  it("puntuar_tipo_exacto", () => {
    expect(puntuarCaso(ESPERADO, OBTENIDO).tipo_documental).toBe(1);
    expect(puntuarCaso({ ...ESPERADO, tipo_documental: "auto" }, OBTENIDO).tipo_documental).toBe(0);
    expect(puntuarCaso(ESPERADO, null).tipo_documental).toBe(0);
  });

  it("el resto de campos, normalizados", () => {
    expect(puntuarCaso(ESPERADO, OBTENIDO)).toEqual({ tipo_documental: 1, fechas: 1, partes: 1, organo: 1, numero_autos: 1, importes: 1, plazo: null });
    const otro = { ...ESPERADO, partes: ["Otra Parte Ficticia"], organo: "Juzgado de lo Social nº 1 de Sevilla", numero_autos: "Despido 156/2026", importes: [100] };
    expect(puntuarCaso(otro, OBTENIDO)).toEqual({ tipo_documental: 1, fechas: 1, partes: 0, organo: 0, numero_autos: 0, importes: 0, plazo: null });
    const sinDatos = { ...ESPERADO, partes: [], organo: null, numero_autos: null, importes: [] };
    expect(puntuarCaso(sinDatos, OBTENIDO)).toMatchObject({ partes: null, organo: null, numero_autos: null, importes: null });
  });
});

describe("umbral (CA-2.7)", () => {
  const caso = (tipo: number, fechas: number | null): PuntuacionCaso => ({ tipo_documental: tipo, fechas, partes: null, organo: null, numero_autos: null, importes: null, plazo: null });

  it("umbral_devuelve_codigo", () => {
    // 89 % en tipo documental (89 de 100) → código 1; 90 % → 0.
    const tipo89 = [...Array(89).fill(caso(1, 1)), ...Array(11).fill(caso(0, 1))];
    expect(resumir(tipo89).tipo_documental).toBeCloseTo(0.89);
    expect(codigoSalida(resumir(tipo89))).toBe(1);
    const tipo90 = [...Array(90).fill(caso(1, 1)), ...Array(10).fill(caso(0, 1))];
    expect(codigoSalida(resumir(tipo90))).toBe(0);
    // Fechas por debajo del 85 % → código 1. Los casos donde no aplica no cuentan.
    const fechas = [caso(1, 1), caso(1, 0.5), caso(1, null)];
    expect(resumir(fechas).fechas).toBeCloseTo(0.75);
    expect(codigoSalida(resumir(fechas))).toBe(1);
  });
});

describe("plazo (CA-3.6)", () => {
  const base = { tipo_documental: "auto" as const, fechas: [], partes: [], organo: null, numero_autos: null, importes: [] };
  const con = (plazo: unknown) => ({ ...base, resumen: "", cliente_detectado: { nombre: null, documento: null, email: null, telefono: null, direccion: null }, plazo }) as never;

  it("plazo_acierta_con_duracion_y_unidad", () => {
    expect(puntuarCaso({ ...base, plazo: { duracion: 3, unidad: "dias" } }, con({ descripcion: "Reforma", duracion: 3, unidad: "dias" })).plazo).toBe(1);
    expect(puntuarCaso({ ...base, plazo: { duracion: 3, unidad: "dias" } }, con({ descripcion: "Reforma", duracion: 3, unidad: "meses" })).plazo).toBe(0);
  });

  it("plazo_inventado_resta", () => {
    expect(puntuarCaso({ ...base, plazo: "ninguno" }, con({ descripcion: "x", duracion: 5, unidad: "dias" })).plazo).toBe(0);
    expect(puntuarCaso({ ...base, plazo: "ninguno" }, con(null)).plazo).toBe(1);
  });
});
