import { z } from "zod/v4";
import { normalizarDocumentoIdentidad, validarDocumentoIdentidad } from "@/lib/dni";

/** Tipos documentales de CA-2.2, en minúsculas y sin tildes. */
export const TIPOS_DOCUMENTALES = [
  "demanda", "contestacion", "sentencia", "auto", "decreto", "diligencia", "notificacion",
  "contrato", "factura", "poder", "escritura", "dni", "otro",
] as const;
export type TipoDocumental = (typeof TIPOS_DOCUMENTALES)[number];

/**
 * Esquema que se envía al modelo (salidas estructuradas). Sin refinamientos: tiene que poder convertirse a
 * JSON Schema. Todas las propiedades son obligatorias, con null cuando falta el dato (en Haiku 5.5 una
 * propiedad opcional puede perderse).
 */
export const esquemaParaModelo = z.object({
  tipo_documental: z.enum(TIPOS_DOCUMENTALES),
  resumen: z.string(),
  fechas: z.array(z.object({ fecha: z.string(), significado: z.string() })),
  partes: z.array(z.object({ nombre: z.string(), rol: z.string(), documento: z.string().nullable() })),
  importes: z.array(z.object({ cantidad: z.number(), concepto: z.string() })),
  organo: z.string().nullable(),
  numero_autos: z.string().nullable(),
  cliente_detectado: z.object({
    nombre: z.string().nullable(),
    documento: z.string().nullable(),
    email: z.string().nullable(),
    telefono: z.string().nullable(),
    direccion: z.string().nullable(),
  }),
});

export type Extraccion = z.infer<typeof esquemaParaModelo>;

/** AAAA-MM-DD y que exista en el calendario (2026-02-30 no). */
function fechaReal(v: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === v;
}

/** DNI/NIE/CIF normalizado (CA-0.7); si no es válido, null: nunca llega a una ficha un documento con letra mala. */
const documentoDetectado = z.string().nullable().transform((v) => {
  if (v === null) return null;
  return validarDocumentoIdentidad(v).valido ? normalizarDocumentoIdentidad(v) : null;
});

/** Lo que se guarda: el esquema del modelo más las reglas que la API no impone. */
const esquemaExtraccion = esquemaParaModelo.extend({
  partes: z.array(z.object({ nombre: z.string().min(1), rol: z.string(), documento: documentoDetectado })),
  cliente_detectado: esquemaParaModelo.shape.cliente_detectado.extend({ documento: documentoDetectado }),
  resumen: z.string().refine((v) => {
    const lineas = v.split("\n").filter((l) => l.trim() !== "").length;
    return lineas >= 3 && lineas <= 5;
  }, "El resumen no tiene entre 3 y 5 líneas (CA-2.2)"),
  fechas: z.array(z.object({
    fecha: z.string().refine(fechaReal, "Fecha imposible o sin formato AAAA-MM-DD"),
    significado: z.string().min(1),
  })),
});

export type ResultadoValidacion = { ok: true; datos: Extraccion } | { ok: false; errores: string[] };

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Minúsculas y sin tildes: en Haiku 5.5 las salidas estructuradas no garantizan las mayúsculas de un enum. */
function normalizarEnum(v: unknown): unknown {
  return typeof v === "string" ? v.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "") : v;
}

/** Recorta espacios en todos los textos, a cualquier profundidad. */
function recortar(v: unknown): unknown {
  if (typeof v === "string") return v.trim();
  if (Array.isArray(v)) return v.map(recortar);
  if (esObjeto(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, recortar(x)]));
  return v;
}

/** Se aplica antes de validar: recorta espacios y normaliza los enums. */
export function normalizar(salida: unknown): unknown {
  const v = recortar(salida);
  if (!esObjeto(v)) return v;
  return { ...v, tipo_documental: normalizarEnum(v.tipo_documental) };
}

/** Valida la salida del modelo (entrada no fiable, spec §7.4). */
export function validarExtraccion(salida: unknown): ResultadoValidacion {
  const r = esquemaExtraccion.safeParse(normalizar(salida));
  if (r.success) return { ok: true, datos: r.data };
  return { ok: false, errores: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
}
