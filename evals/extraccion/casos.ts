/**
 * Casos de la eval de extracción (CA-2.7): 15 documentos ficticios generados con los mismos generadores del
 * seed (supabase/seed/documentos.ts), con la extracción esperada derivada de los mismos datos. Cada campo
 * esperado es solo lo que el generador escribe seguro en ese tipo de documento; lo demás queda vacío o null
 * (no aplica). Las fotos del seed no se incluyen: no están en el repositorio (supabase/seed/fotos/LEEME.md).
 */
import type { TipoDocumental } from "@/lib/ai/extraccion/esquema";
import { todosLosDocumentos, type DocumentoConContexto } from "../../supabase/seed/datos";
import type { Esperado } from "./puntuar";

/** 12 documentos de tipos de CA-2.2 y 3 que no encajan en ninguno («otro»). */
export const CLAVES_CASOS = [
  "E01-D1", "E01-D2", "E02-D2", "E03-D2", "E04-D2", "E06-D1", "E10-D1", "E10-D2", "E11-D2", "E14-D2", "E15-D2", "E18-D2",
  "E03-D1", "E04-D1", "E07-D1",
] as const;

const TIPO: Record<DocumentoConContexto["tipo"], TipoDocumental> = {
  demanda: "demanda", sentencia: "sentencia", auto: "auto", decreto: "decreto", notificacion: "notificacion",
  contrato: "contrato", factura: "factura", escritura: "escritura",
  denuncia: "otro", recurso: "otro", alegaciones: "otro", papeleta: "otro", informe: "otro", carta: "otro",
};

function sumarDias(iso: string, dias: number): string {
  const f = new Date(`${iso}T12:00:00Z`);
  f.setUTCDate(f.getUTCDate() + dias);
  return f.toISOString().slice(0, 10);
}

export function esperadoDe(doc: DocumentoConContexto): Esperado {
  const e = doc.expediente;
  const contrario = e.partes.find((p) => p.rol === "contrario" || p.rol === "otro")?.nombre;
  const organo = e.organo_judicial ?? null;
  const autos = e.numero_autos ?? null;
  const importe = e.importe !== undefined ? [e.importe] : [];
  const base: Esperado = { tipo_documental: TIPO[doc.tipo], fechas: [doc.fecha], partes: [], organo: null, numero_autos: null, importes: [] };
  switch (doc.tipo) {
    case "demanda":
      return { ...base, organo, partes: contrario ? [contrario] : [], importes: importe };
    case "sentencia":
      return { ...base, organo, numero_autos: autos, partes: e.partes[0] ? [e.partes[0].nombre] : [], importes: e.jurisdiccion === "penal" ? [] : importe, plazo: { duracion: 20, unidad: "dias" } };
    case "auto":
      return { ...base, organo, numero_autos: autos, partes: contrario ? [contrario] : [], importes: e.jurisdiccion === "penal" ? [] : [450], plazo: { duracion: 3, unidad: "dias" } };
    case "decreto":
      return { ...base, organo, numero_autos: autos, fechas: [doc.fecha, sumarDias(doc.fecha, 120)], partes: contrario ? [contrario] : [], importes: importe, plazo: "ninguno" };
    case "notificacion": {
      const t = doc.titulo.toLowerCase();
      // Los textos de plazo son los del generador (supabase/seed/documentos.ts).
      const plazo = t.includes("citación") ? undefined : t.includes("subsanación") ? { duracion: 10, unidad: "dias" as const } : { duracion: 1, unidad: "meses" as const };
      return { ...base, organo, numero_autos: autos, plazo };
    }
    case "contrato":
      return { ...base, partes: contrario ? [contrario] : [], importes: importe };
    case "factura":
      return { ...base, importes: [Math.round((e.importe ?? 1000) * 0.03)] };
    case "escritura":
      return { ...base, fechas: [doc.fecha, "2019-03-15"] };
    case "recurso":
      return { ...base, organo, numero_autos: autos, importes: importe };
    case "papeleta":
      return { ...base, partes: contrario ? [contrario] : [], importes: importe };
    case "informe":
      return { ...base, importes: importe };
    default:
      return base;
  }
}

export function casos(): Array<{ doc: DocumentoConContexto; esperado: Esperado }> {
  const todos = new Map(todosLosDocumentos().map((d) => [d.clave, d]));
  return CLAVES_CASOS.map((clave) => {
    const doc = todos.get(clave);
    if (!doc) throw new Error(`Caso de eval inexistente en el seed: ${clave}`);
    return { doc, esperado: esperadoDe(doc) };
  });
}
