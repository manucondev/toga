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

  it("resumen_en_un_parrafo_se_parte_en_frases", () => {
    // El modelo a veces no separa las líneas: se reparte por frases, sin cambiar el texto (CA-2.2).
    const parrafo = "Sentencia del Juzgado n.º 3 de Sevilla. Estima la demanda contra Obras Ficticias, S.L. por impago. Condena en costas a la demandada.";
    const r = validarExtraccion(extraccion({ resumen: parrafo }));
    expect(r.ok && r.datos.resumen).toBe(
      "Sentencia del Juzgado n.º 3 de Sevilla.\nEstima la demanda contra Obras Ficticias, S.L. por impago.\nCondena en costas a la demandada.",
    );
  });

  it("resumen_de_mas_de_cinco_lineas_se_junta", () => {
    const siete = ["Uno.", "Dos.", "Tres.", "Cuatro.", "Cinco.", "Seis.", "Siete."].join("\n");
    const r = validarExtraccion(extraccion({ resumen: siete }));
    expect(r.ok && r.datos.resumen.split("\n")).toHaveLength(5);
    expect(r.ok && r.datos.resumen.replace(/\n/g, " ")).toBe("Uno. Dos. Tres. Cuatro. Cinco. Seis. Siete.");
  });

  it("resumen_fuera_de_rango", () => {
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

  it("plazo_detectado_se_normaliza", () => {
    const r = validarExtraccion(extraccion({ plazo: { descripcion: "Recurso de apelación", duracion: 20, unidad: "Días hábiles" } }));
    expect(r.ok && r.datos.plazo).toEqual({ descripcion: "Recurso de apelación", duracion: 20, unidad: "dias" });
  });

  it("plazo_dudoso_no_se_propone", () => {
    for (const plazo of [
      { descripcion: "Recurso", duracion: 0, unidad: "dias" },
      { descripcion: "Recurso", duracion: 2.5, unidad: "meses" },
      { descripcion: "Recurso", duracion: 5, unidad: "semanas" },
      { descripcion: "", duracion: 5, unidad: "dias" },
      "cinco días",
    ]) {
      const r = validarExtraccion(extraccion({ plazo }));
      expect(r.ok && r.datos.plazo).toBeNull();
    }
  });

  it("lectura_anterior_sin_plazo_sigue_valiendo", () => {
    const r = validarExtraccion(extraccion());
    expect(r.ok).toBe(true);
    expect(r.ok && r.datos.plazo).toBeNull();
  });
});
