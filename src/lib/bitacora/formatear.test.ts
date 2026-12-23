import { describe, expect, it } from "vitest";
import { formatearCambio, type Cambio } from "@/lib/bitacora/formatear";

const ANA = "u-ana";
const JAVIER = "u-javier";
const nombres = { [ANA]: "Ana Ruiz", [JAVIER]: "Javier Morales" };

const expediente = { id: "e1", numero: "2026/0005", titulo: "Despido disciplinario", estado: "abierto", responsable_id: JAVIER, confidencial: false, deleted_at: null };

function cambio(parcial: Partial<Cambio>): Cambio {
  return { tabla: "expedientes", operacion: "UPDATE", antes: expediente, despues: expediente, usuario_id: ANA, ...parcial };
}

describe("formatearCambio (CA-1.15)", () => {
  it("formatea_cambio_de_estado", () => {
    expect(formatearCambio(cambio({ despues: { ...expediente, estado: "en_tramite" } }), nombres)).toBe(
      "Ana Ruiz cambió el estado a En trámite",
    );
  });

  it("varios cambios a la vez se describen juntos", () => {
    expect(formatearCambio(cambio({ despues: { ...expediente, estado: "cerrado", responsable_id: ANA } }), nombres)).toBe(
      "Ana Ruiz cambió el estado a Cerrado y asignó el expediente a Ana Ruiz",
    );
  });

  it("apertura, responsable y confidencialidad del expediente", () => {
    expect(formatearCambio(cambio({ operacion: "INSERT", antes: null }), nombres)).toBe("Ana Ruiz abrió el expediente");
    expect(formatearCambio(cambio({ despues: { ...expediente, responsable_id: null } }), nombres)).toBe(
      "Ana Ruiz dejó el expediente sin responsable",
    );
    expect(formatearCambio(cambio({ despues: { ...expediente, confidencial: true } }), nombres)).toBe(
      "Ana Ruiz marcó el expediente como confidencial",
    );
    expect(formatearCambio(cambio({ despues: { ...expediente, titulo: "Despido improcedente" } }), nombres)).toBe(
      "Ana Ruiz cambió el título a «Despido improcedente»",
    );
  });

  it("partes y documentos", () => {
    const parte = { id: "p1", nombre: "Hostelería Giralda Grupo, S.A.", rol: "contrario", deleted_at: null };
    expect(formatearCambio({ tabla: "partes", operacion: "INSERT", antes: null, despues: parte, usuario_id: JAVIER }, nombres)).toBe(
      "Javier Morales añadió a Hostelería Giralda Grupo, S.A. como parte contraria",
    );
    expect(
      formatearCambio({ tabla: "partes", operacion: "UPDATE", antes: parte, despues: { ...parte, deleted_at: "2026-12-23" }, usuario_id: JAVIER }, nombres),
    ).toBe("Javier Morales quitó a Hostelería Giralda Grupo, S.A. de las partes");
    const doc = { id: "d1", nombre: "carta-despido.pdf", deleted_at: null };
    expect(formatearCambio({ tabla: "documentos", operacion: "INSERT", antes: null, despues: doc, usuario_id: null }, nombres)).toBe(
      "El sistema subió el documento carta-despido.pdf",
    );
    expect(
      formatearCambio({ tabla: "documentos", operacion: "UPDATE", antes: doc, despues: { ...doc, deleted_at: "2026-12-23" }, usuario_id: ANA }, nombres),
    ).toBe("Ana Ruiz borró el documento carta-despido.pdf");
  });

  it("lo que no es relevante no aparece", () => {
    expect(formatearCambio(cambio({ despues: { ...expediente, memoria: "otra" } }), nombres)).toBeNull();
    expect(formatearCambio({ tabla: "actuaciones", operacion: "INSERT", antes: null, despues: {}, usuario_id: ANA }, nombres)).toBeNull();
    expect(formatearCambio({ tabla: "documentos", operacion: "UPDATE", antes: { nombre: "a" }, despues: { nombre: "a", estado_lectura: "leido" }, usuario_id: null }, nombres)).toBeNull();
  });
});
