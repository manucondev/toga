import { describe, expect, it } from "vitest";
import type { Extraccion } from "@/lib/ai/extraccion/esquema";
import { datosPendientes, datosQueCoinciden, validarResolucion, type ValoresActuales } from "@/lib/ai/extraccion/revision";
import type { PropuestaGuardada } from "@/lib/ai/extraccion/leer";

// Datos ficticios.
const DATOS: Extraccion = {
  tipo_documental: "sentencia",
  resumen: "Sentencia.\nEstima la demanda.\nCondena en costas.",
  fechas: [{ fecha: "2026-11-14", significado: "Fecha de la sentencia" }],
  partes: [
    { nombre: "Construcciones Inventadas del Sur, S.L.", rol: "demandada", documento: "B12345674" },
    { nombre: "Perito Ficticio", rol: "perito", documento: null },
  ],
  importes: [{ cantidad: 12450.5, concepto: "Principal" }],
  organo: "Juzgado de Primera Instancia n.º 5 de Sevilla",
  numero_autos: "Procedimiento ordinario 812/2026",
  cliente_detectado: { nombre: "Elena Popescu", documento: null, email: null, telefono: null, direccion: null },
};

describe("datosPendientes", () => {
  it("fechas_e_importes_solo_se_muestran", () => {
    const claves = datosPendientes(DATOS, true);
    expect(claves).toEqual(["tipo_documental", "organo", "numero_autos", "cliente_detectado", "partes.0", "partes.1"]);
    expect(claves.some((c: string) => c.startsWith("fechas") || c.startsWith("importes") || c === "resumen")).toBe(false);
  });

  it("sin expediente, solo se revisa lo que va al documento y al cliente", () => {
    const vacio = { ...DATOS, organo: null, cliente_detectado: { nombre: null, documento: null, email: null, telefono: null, direccion: null } };
    expect(datosPendientes(vacio, false)).toEqual(["tipo_documental"]);
  });
});

describe("datosQueCoinciden (M1)", () => {
  const VACIOS: ValoresActuales = {
    tipo_documental: null,
    organo: null,
    numero_autos: null,
    cliente: { nombre: null, documento: null, email: null, telefono: null, direccion: null },
  };

  it("lo_que_ya_esta_en_la_ficha_no_se_pide_aceptar", () => {
    const actuales: ValoresActuales = {
      ...VACIOS,
      tipo_documental: "sentencia",
      organo: "juzgado de primera instancia  n.º 5 de Sevilla ",
      cliente: { ...VACIOS.cliente, nombre: "Elena Popescu", telefono: "600 000 000" },
    };
    expect(datosQueCoinciden(DATOS, true, actuales)).toEqual(["tipo_documental", "organo", "cliente_detectado"]);
  });

  it("lo_que_difiere_o_falta_si_se_pide", () => {
    const actuales: ValoresActuales = { ...VACIOS, numero_autos: "Procedimiento ordinario 813/2026", cliente: { ...VACIOS.cliente, nombre: "Otra Persona" } };
    expect(datosQueCoinciden(DATOS, true, actuales)).toEqual([]);
  });

  it("el_cliente_coincide_solo_si_coinciden_todos_los_datos_propuestos", () => {
    const conDni = { ...DATOS, cliente_detectado: { ...DATOS.cliente_detectado, documento: "12345678-z" } };
    const soloNombre: ValoresActuales = { ...VACIOS, cliente: { ...VACIOS.cliente, nombre: "Elena Popescu" } };
    expect(datosQueCoinciden(conDni, true, soloNombre)).toEqual([]);
    const ambos: ValoresActuales = { ...VACIOS, cliente: { ...VACIOS.cliente, nombre: "Elena Popescu", documento: "12345678Z" } };
    expect(datosQueCoinciden(conDni, true, ambos)).toEqual(["cliente_detectado"]);
  });

  it("las_partes_y_lo_que_no_esta_pendiente_no_cuentan", () => {
    const actuales: ValoresActuales = { ...VACIOS, organo: DATOS.organo };
    expect(datosQueCoinciden(DATOS, false, actuales)).toEqual([]);
  });
});

const PROPUESTA: PropuestaGuardada = { datos: DATOS, seudonimizado: true, modelo: "claude-haiku-5-5", revision: { organo: "descartado" } };
const ID = "6f1c2b9e-1d1a-4c33-9a43-2a4bb3c1d001";

describe("validarResolucion", () => {
  it("aplicar_valida_con_zod", () => {
    const motivo = (entrada: unknown) => {
      const r = validarResolucion(entrada, PROPUESTA, true);
      return r.ok ? null : r.motivo;
    };
    // Datos que no existen en la propuesta, o que no se aplican, o ya resueltos.
    for (const clave of ["fechas.0", "importes.0", "resumen", "partes.7", "inventado", "organo"]) {
      expect(motivo({ documentoId: ID, clave, decision: "aceptar" }), clave).not.toBeNull();
    }
    // Valores corregidos no válidos.
    expect(motivo({ documentoId: ID, clave: "numero_autos", decision: "aceptar", valor: "  " })).not.toBeNull();
    expect(motivo({ documentoId: ID, clave: "tipo_documental", decision: "aceptar", valor: "recurso" })).not.toBeNull();
    expect(motivo({ documentoId: ID, clave: "cliente_detectado", decision: "aceptar", valor: { ...DATOS.cliente_detectado, documento: "12345678A" } })).not.toBeNull();
    expect(motivo({ documentoId: ID, clave: "partes.0", decision: "aceptar", valor: { nombre: "X", rol: "jefe", documento: null } })).not.toBeNull();
    expect(motivo({ documentoId: "no-es-un-id", clave: "numero_autos", decision: "aceptar" })).not.toBeNull();

    // Sin corrección, se aplica lo propuesto; corregido, lo corregido (normalizado).
    expect(validarResolucion({ documentoId: ID, clave: "numero_autos", decision: "aceptar" }, PROPUESTA, true)).toEqual({
      ok: true, documentoId: ID, clave: "numero_autos", decision: "aceptar", valor: "Procedimiento ordinario 812/2026",
    });
    expect(validarResolucion({ documentoId: ID, clave: "partes.0", decision: "aceptar" }, PROPUESTA, true)).toMatchObject({
      ok: true, valor: { nombre: "Construcciones Inventadas del Sur, S.L.", rol: "contrario", documento: "B12345674" },
    });
    expect(validarResolucion({ documentoId: ID, clave: "cliente_detectado", decision: "aceptar", valor: { ...DATOS.cliente_detectado, documento: "12.345.678-z" } }, PROPUESTA, true)).toMatchObject({
      ok: true, valor: { documento: "12345678Z" },
    });
    expect(validarResolucion({ documentoId: ID, clave: "partes.1", decision: "descartar" }, PROPUESTA, true)).toEqual({
      ok: true, documentoId: ID, clave: "partes.1", decision: "descartar", valor: null,
    });
  });
});
