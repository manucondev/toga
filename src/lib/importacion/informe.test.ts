import { describe, expect, it } from "vitest";
import { textoInforme } from "@/lib/importacion/informe";

describe("textoInforme (CA-5.4)", () => {
  it("resume_como_en_la_spec", () => {
    expect(textoInforme({ filas: 32, clientes_nuevos: 20, duplicados: 3, expedientes: 28, sin_cliente: 1, errores: 0 })).toBe(
      "32 filas · 20 clientes nuevos · 28 expedientes · 3 duplicados que se fusionarán · 1 expediente sin cliente que no se importará",
    );
  });

  it("singulares_y_errores", () => {
    expect(textoInforme({ filas: 1, clientes_nuevos: 1, duplicados: 1, expedientes: 1, sin_cliente: 0, errores: 2 })).toBe(
      "1 fila · 1 cliente nuevo · 1 expediente · 1 duplicado que se fusionará · 2 filas con errores que no se importarán",
    );
  });
});
