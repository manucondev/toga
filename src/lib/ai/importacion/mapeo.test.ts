import { describe, expect, it } from "vitest";
import { z } from "zod";
import { CAMPOS_IMPORTACION, esquemaMapeo, muestraSegura, sanearMapeo } from "@/lib/ai/importacion/mapeo";

/** Datos ficticios. */
describe("muestra para el modelo (CA-5.1: seudonimizada)", () => {
  it("no_lleva_nombres_documentos_telefonos_ni_direcciones", () => {
    const filas = [
      { Cliente: "ROCÍO MARÍN SOTO", NIF: "12345678-z", Tfno: "+34 612 345 678", Email: "rocio@correo.test", Domicilio: "C/ Feria 12, Sevilla", Jurisdicción: "Laboral", Alta: "14/03/2025" },
      { Cliente: "Construcciones Guadalquivir, S.L.", NIF: "B99001018", Tfno: "954123456", Email: "", Domicilio: "Avda. de la Paz 3", Jurisdicción: "Civil", Alta: "2025-01-02" },
    ];
    const conocidos = [{ tipo: "CLIENTE" as const, valor: "Rafael Jiménez Soto" }];
    const texto = JSON.stringify(muestraSegura(filas, conocidos));
    for (const dato of ["ROCÍO", "MARÍN", "12345678", "612", "rocio@", "Feria", "Guadalquivir", "954123456", "Paz"]) {
      expect(texto).not.toContain(dato);
    }
    // Lo que no es personal se mantiene: ayuda al modelo a reconocer la columna.
    expect(texto).toContain("Laboral");
    expect(texto).toContain("99/99/9999");
  });
});

describe("muestra: lo que no es una categoría conocida se enmascara", () => {
  it("nombres_en_minusculas_o_de_una_palabra_tambien", () => {
    const filas = [{ Cliente: "manuel ortega lópez", Alias: "Rocío", Situación: "En trámite", Orden: "Contencioso-Administrativo" }];
    const texto = JSON.stringify(muestraSegura(filas, []));
    for (const dato of ["manuel", "ortega", "Rocío"]) expect(texto).not.toContain(dato);
    expect(texto).toContain("En trámite");
    expect(texto).toContain("Contencioso-Administrativo");
  });
});

describe("mapeo propuesto", () => {
  it("el_modelo_tiene_que_decidir_cada_campo (no puede devolver {})", () => {
    const esquema = z.toJSONSchema(esquemaMapeo) as { required?: string[] };
    expect(esquema.required?.sort()).toEqual(Object.keys(CAMPOS_IMPORTACION).sort());
    expect(esquemaMapeo.safeParse({}).success).toBe(false);
  });

  it("solo_columnas_que_existen_y_cada_una_una_vez", () => {
    const propuesto = { cliente_nombre: "Cliente", cliente_documento: "NIF", expediente_titulo: "Inventada", cliente_email: "Cliente", cliente_telefono: null };
    expect(sanearMapeo(propuesto, ["Cliente", "NIF", "Asunto"])).toEqual({ cliente_nombre: "Cliente", cliente_documento: "NIF" });
  });
});
