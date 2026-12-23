import { describe, expect, it } from "vitest";
import { validarDocumentoIdentidad } from "@/lib/dni";
import { CLIENTES, EXPEDIENTES, todosLosDocumentos } from "./datos";

describe("datos de ejemplo (CA-0.11)", () => {
  it("recuentos: unos 12 clientes, 20 expedientes y 40 documentos", () => {
    expect(CLIENTES.length).toBe(12);
    expect(CLIENTES.filter((c) => c.tipo === "juridica").length).toBeGreaterThanOrEqual(3);
    expect(EXPEDIENTES.length).toBe(20);
    expect(todosLosDocumentos().length).toBeGreaterThanOrEqual(38);
  });

  it("seed_incluye_conflicto: alguien es cliente en un asunto y parte contraria en otro", () => {
    const conflictos = CLIENTES.filter((c) =>
      EXPEDIENTES.some(
        (e) =>
          e.cliente !== c.clave &&
          e.partes.some(
            (p) => p.rol === "contrario" && (p.documento_identidad === c.documento_identidad || p.nombre === c.nombre),
          ),
      ),
    );
    expect(conflictos.length).toBeGreaterThanOrEqual(1);
  });

  it("seed_cubre_jurisdicciones", () => {
    const jurisdicciones = new Set(EXPEDIENTES.map((e) => e.jurisdiccion));
    expect([...jurisdicciones].sort()).toEqual(["administrativo", "civil", "contencioso", "penal", "social"]);
  });

  it("seed_dni_validos: todo DNI/NIE/CIF del seed pasa la validación", () => {
    const documentos = [
      ...CLIENTES.map((c) => c.documento_identidad),
      ...EXPEDIENTES.flatMap((e) => e.partes.map((p) => p.documento_identidad)),
    ].filter((d): d is string => Boolean(d));
    expect(documentos.length).toBeGreaterThanOrEqual(12);
    for (const d of documentos) expect(validarDocumentoIdentidad(d), d).toMatchObject({ valido: true });
  });

  it("cada expediente apunta a un cliente que existe y hay un expediente confidencial", () => {
    const claves = new Set(CLIENTES.map((c) => c.clave));
    for (const e of EXPEDIENTES) expect(claves.has(e.cliente), e.clave).toBe(true);
    expect(EXPEDIENTES.some((e) => e.confidencial)).toBe(true);
  });
});
