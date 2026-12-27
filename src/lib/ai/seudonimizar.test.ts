import { describe, expect, it } from "vitest";
import { restaurar, seudonimizar, type Entidad } from "@/lib/ai/seudonimizar";
import { todosLosDocumentos, type DocumentoConContexto } from "../../../supabase/seed/datos";
import { generarDocumento } from "../../../supabase/seed/documentos";

// Datos ficticios.
const ELENA: Entidad = { tipo: "CLIENTE", valor: "Elena Popescu" };

describe("seudonimizar", () => {
  it("sustituye_nombre_conocido", () => {
    const { texto } = seudonimizar(
      "Doña Elena Popescu comparece. ELENA POPESCU firma. Recibí de elena popéscu la copia.",
      [ELENA],
    );
    expect(texto).not.toMatch(/popescu|popéscu/i);
    expect(texto).toMatch(/^Doña \[CLIENTE_[0-9A-F]{4}(_\d+)?\] comparece\./);
  });

  it("sustituye_patrones_sueltos", () => {
    const original =
      "Con DNI 12.345.678-Z y NIE X1234567L, CIF B12345674, cuenta ES91 2100 0418 4502 0005 1332, " +
      "correo perito.ficticio@ejemplo.test y teléfonos 600 123 456 y +34 954-12-34-56.";
    const { texto } = seudonimizar(original, []);
    for (const dato of ["12.345.678-Z", "X1234567L", "B12345674", "2100 0418", "perito.ficticio", "600 123 456", "954-12-34-56"]) {
      expect(texto).not.toContain(dato);
    }
    expect(texto).toMatch(/cuenta \[IBAN_[0-9A-F]{4}\], correo \[EMAIL_[0-9A-F]{4}\]/);
  });

  it("ficha_estable", () => {
    const primera = seudonimizar("Elena Popescu, 12345678Z.", [ELENA]);
    const segunda = seudonimizar("Comparece Elena Popescu (12345678Z).", [ELENA], primera.mapa);
    const fichas = (t: string) => t.match(/\[[A-Z]+_[0-9A-F]{4}\]/g);
    expect(fichas(segunda.texto)).toEqual(fichas(primera.texto));
    // Con un mapa nuevo, el código cambia: no es un hash del dato.
    const otros = new Set(Array.from({ length: 5 }, () => seudonimizar("Elena Popescu", [ELENA]).texto));
    expect(otros.size).toBeGreaterThan(1);
  });

  it("ida_y_vuelta_sin_perdida", async () => {
    const docs = todosLosDocumentos().slice(0, 20);
    expect(docs).toHaveLength(20);
    for (const doc of docs) {
      const { texto } = await generarDocumento(doc);
      const ida = seudonimizar(texto, entidadesDe(doc));
      expect(ida.texto, doc.clave).not.toContain(doc.cliente.nombre);
      expect(restaurar(ida.texto, ida.mapa), doc.clave).toBe(texto);
    }
  });

  it("restaura_objeto_anidado", () => {
    const { texto, mapa } = seudonimizar("Elena Popescu, DNI 12345678Z", [ELENA]);
    const [cliente, dni] = texto.split(", DNI ");
    const extraccion = {
      partes: [{ nombre: cliente, rol: "demandante", documento: dni }],
      cliente_detectado: { nombre: cliente, documento: dni, email: null },
      importes: [{ cantidad: 100, concepto: `Pagado por ${cliente}` }],
    };
    expect(restaurar(extraccion, mapa)).toEqual({
      partes: [{ nombre: "Elena Popescu", rol: "demandante", documento: "12345678Z" }],
      cliente_detectado: { nombre: "Elena Popescu", documento: "12345678Z", email: null },
      importes: [{ cantidad: 100, concepto: "Pagado por Elena Popescu" }],
    });
  });

  it("ficha_desconocida_no_se_restaura", () => {
    const { mapa } = seudonimizar("Elena Popescu", [ELENA]);
    const otro = seudonimizar("Juan Ficticio", [{ tipo: "CONTRARIO", valor: "Juan Ficticio" }]);
    const ajena = Object.hasOwn(mapa.fichas, "[CLIENTE_0000]") ? "[CLIENTE_0001]" : "[CLIENTE_0000]";
    expect(restaurar(`Firma ${ajena} el contrato`, mapa)).toBe(`Firma ${ajena} el contrato`);
    expect(restaurar(otro.texto, mapa)).toBe(otro.texto);
  });

  it("nombre_dentro_de_otra_palabra", () => {
    const { texto } = seudonimizar("Mariana y Ana Ruiz firman; también Anabel.", [{ tipo: "PARTE", valor: "Ana" }]);
    expect(texto).toMatch(/^Mariana y \[PARTE_[0-9A-F]{4}\] Ruiz firman; también Anabel\.$/);
  });
});

function entidadesDe(doc: DocumentoConContexto): Entidad[] {
  const c = doc.cliente;
  return [
    { tipo: "CLIENTE", valor: c.nombre },
    { tipo: "DNI", valor: c.documento_identidad },
    { tipo: "EMAIL", valor: c.email },
    { tipo: "TELEFONO", valor: c.telefono },
    { tipo: "DIRECCION", valor: c.direccion },
    ...doc.expediente.partes.flatMap((p): Entidad[] => [
      { tipo: p.rol === "contrario" ? "CONTRARIO" : "PARTE", valor: p.nombre },
      ...(p.documento_identidad ? [{ tipo: "DNI" as const, valor: p.documento_identidad }] : []),
    ]),
  ];
}
