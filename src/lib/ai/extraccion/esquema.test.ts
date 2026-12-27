import { describe, expect, it } from "vitest";
import { TIPOS_DOCUMENTALES, validarExtraccion } from "@/lib/ai/extraccion/esquema";

/** Extracción válida de referencia. Datos ficticios. */
function extraccion(cambios: Record<string, unknown> = {}) {
  return {
    tipo_documental: "sentencia",
    resumen: "Sentencia del Juzgado de Primera Instancia n.º 3 de Sevilla.\nEstima la demanda de reclamación de cantidad.\nCondena en costas a la demandada.",
    fechas: [{ fecha: "2026-11-14", significado: "Fecha de la sentencia" }],
    partes: [{ nombre: "Construcciones Ficticias del Sur, S.L.", rol: "demandada", documento: null }],
    importes: [{ cantidad: 12450.5, concepto: "Principal reclamado" }],
    organo: "Juzgado de Primera Instancia n.º 3 de Sevilla",
    numero_autos: "Procedimiento ordinario 1234/2026",
    cliente_detectado: { nombre: "Elena Popescu", documento: null, email: null, telefono: null, direccion: null },
    ...cambios,
  };
}

describe("validarExtraccion", () => {
  it("esquema_acepta_extraccion_completa", () => {
    for (const tipo of TIPOS_DOCUMENTALES) {
      const r = validarExtraccion(extraccion({ tipo_documental: tipo }));
      expect(r.ok, tipo).toBe(true);
    }
  });

  it("normalizar_enum_sin_mayusculas", () => {
    const r = validarExtraccion(extraccion({ tipo_documental: "Sentencia" }));
    expect(r.ok && r.datos.tipo_documental).toBe("sentencia");
    const c = validarExtraccion(extraccion({ tipo_documental: " Contestación " }));
    expect(c.ok && c.datos.tipo_documental).toBe("contestacion");
  });

  it("rechaza_tipo_desconocido", () => {
    expect(validarExtraccion(extraccion({ tipo_documental: "recurso de casación" })).ok).toBe(false);
  });

  it("rechaza_fecha_imposible", () => {
    const fechas = (fecha: string) => extraccion({ fechas: [{ fecha, significado: "Señalamiento" }] });
    expect(validarExtraccion(fechas("2026-02-30")).ok).toBe(false);
    expect(validarExtraccion(fechas("14/11/2026")).ok).toBe(false);
    expect(validarExtraccion(fechas("2028-02-29")).ok).toBe(true);
  });

  it("resumen_fuera_de_rango", () => {
    const seis = ["Uno.", "Dos.", "Tres.", "Cuatro.", "Cinco.", "Seis."].join("\n");
    expect(validarExtraccion(extraccion({ resumen: seis })).ok).toBe(false);
    expect(validarExtraccion(extraccion({ resumen: "   " })).ok).toBe(false);
    // CA-2.2: de 3 a 5 líneas.
    expect(validarExtraccion(extraccion({ resumen: "Uno.\nDos." })).ok).toBe(false);
    expect(validarExtraccion(extraccion({ resumen: "Uno.\n\nDos.\nTres." })).ok).toBe(true);
  });

  it("documento_detectado_se_normaliza", () => {
    const cliente = (documento: string) =>
      extraccion({ cliente_detectado: { nombre: "Elena Popescu", documento, email: null, telefono: null, direccion: null } });
    const bueno = validarExtraccion(cliente("12.345.678-z"));
    expect(bueno.ok && bueno.datos.cliente_detectado.documento).toBe("12345678Z");
    const malo = validarExtraccion(cliente("12345678A"));
    expect(malo.ok && malo.datos.cliente_detectado.documento).toBeNull();

    const parte = validarExtraccion(extraccion({ partes: [{ nombre: "Parte Ficticia", rol: "demandada", documento: "x-1234567-l" }] }));
    expect(parte.ok && parte.datos.partes[0].documento).toBe("X1234567L");
  });
});
