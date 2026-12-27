import type { SupabaseClient } from "@supabase/supabase-js";
import { esquemaParaModelo, validarExtraccion, type Extraccion } from "@/lib/ai/extraccion/esquema";
import { PROMPT_LECTURA } from "@/lib/ai/extraccion/prompt";
import { ErrorConfiguracion, ErrorProveedor, type Contenido, type Proveedor, type Respuesta } from "@/lib/ai/proveedor";
import { registrarLlamada } from "@/lib/ai/registro";
import { conReintentos } from "@/lib/ai/reintentos";
import { fichasSinRestaurar, restaurar, seudonimizar, type Entidad, type Mapa } from "@/lib/ai/seudonimizar";

/**
 * Lectura de un documento con IA (CA-2.1 a CA-2.6, CA-2.11, CA-7.3, CA-7.5, CA-7.6).
 *
 * Todo con la sesión del usuario (nunca service_role): la RLS decide qué puede leer y escribir.
 *   1. Paso condicional a `leyendo`: solo desde `pendiente` o `error` (o una lectura colgada). Si otra lectura
 *      lo ha cogido, el documento ya está leído o se ha borrado, no se hace nada (CA-7.3, concurrencia).
 *   2. Contenido: el texto extraído, seudonimizado; si no hay texto, la imagen o el PDF tal cual.
 *   3. Llamada con reintentos ante errores transitorios; si la salida no valida, una segunda llamada (CA-2.3).
 *   4. Se restauran las fichas, se valida y se guarda la propuesta en `leido`. Si algo falla, `error` con
 *      motivo y sin datos. La escritura final exige que el documento siga en `leyendo` y sin borrar.
 */

export type DependenciasLectura = {
  supabase: SupabaseClient;
  usuarioId: string;
  proveedor: Proveedor;
  dormir?: (ms: number) => Promise<void>;
  /** 'seed': lectura del seed, que no gasta el límite diario del usuario de demo (CA-6.9). */
  origen?: "app" | "seed";
};

/** Lo que se guarda en documentos.extraccion. `revision`: lo que el abogado ya ha aceptado o descartado. */
export type PropuestaGuardada = {
  datos: Extraccion;
  seudonimizado: boolean;
  modelo: string;
  revision: Record<string, "aceptado" | "descartado">;
};

export type ResultadoLectura = { estado: "leido" | "error" | "omitido"; motivo?: string };

/** Una lectura en `leyendo` desde hace más de esto se considera colgada (after() es best-effort). */
export const LECTURA_COLGADA_MS = 5 * 60_000;

/** Instante antes del cual una lectura en `leyendo` está colgada y se puede volver a lanzar. */
export function limiteColgada(ahora = Date.now()): string {
  return new Date(ahora - LECTURA_COLGADA_MS).toISOString();
}

const BUCKET = "documentos";


type DocumentoParaLeer = {
  id: string;
  nombre: string;
  mime: string;
  ruta: string;
  ruta_vista_previa: string | null;
  texto_extraido: string | null;
  cliente_id: string;
  expediente_id: string | null;
};

class ErrorLectura extends Error {}

async function tomarDocumento(supabase: SupabaseClient, id: string): Promise<DocumentoParaLeer | null> {
  const colgada = limiteColgada();
  const { data, error } = await supabase
    .from("documentos")
    .update({ estado_lectura: "leyendo", error_lectura: null })
    .eq("id", id)
    .is("deleted_at", null)
    .or(`estado_lectura.in.(pendiente,error),and(estado_lectura.eq.leyendo,updated_at.lt.${colgada})`)
    .select("id, nombre, mime, ruta, ruta_vista_previa, texto_extraido, cliente_id, expediente_id")
    .maybeSingle();
  if (error) throw new Error(`No se ha podido empezar la lectura: ${error.message}`);
  return data;
}

/** Lo que el expediente ya conoce: cliente y partes (spec §7.3, punto 1). */
async function entidadesConocidas(supabase: SupabaseClient, doc: DocumentoParaLeer): Promise<Entidad[]> {
  const entidades: Entidad[] = [];
  const { data: c } = await supabase
    .from("clientes")
    .select("nombre, documento_identidad, email, telefono, direccion")
    .eq("id", doc.cliente_id)
    .maybeSingle();
  if (c) {
    entidades.push({ tipo: "CLIENTE", valor: c.nombre });
    if (c.documento_identidad) entidades.push({ tipo: "DNI", valor: c.documento_identidad });
    if (c.email) entidades.push({ tipo: "EMAIL", valor: c.email });
    if (c.telefono) entidades.push({ tipo: "TELEFONO", valor: c.telefono });
    if (c.direccion) entidades.push({ tipo: "DIRECCION", valor: c.direccion });
  }
  if (doc.expediente_id) {
    const { data: partes } = await supabase.from("partes").select("rol, nombre, documento_identidad").eq("expediente_id", doc.expediente_id);
    for (const p of partes ?? []) {
      entidades.push({ tipo: p.rol === "contrario" ? "CONTRARIO" : "PARTE", valor: p.nombre });
      if (p.documento_identidad) entidades.push({ tipo: "DNI", valor: p.documento_identidad });
    }
  }
  return entidades;
}

type Preparado = { contenido: Contenido; seudonimizado: boolean; mapa: Mapa | null };

async function descargarBase64(supabase: SupabaseClient, ruta: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).download(ruta);
  if (error || !data) throw new ErrorLectura("No se ha encontrado el archivo del documento.");
  return Buffer.from(await data.arrayBuffer()).toString("base64");
}

/**
 * Qué se envía: el texto extraído, seudonimizado (PDF digital y DOCX); si no hay texto, la imagen o el PDF
 * escaneado sin seudonimizar (spec §7.3, CA-2.6). La API no admite HEIC: va su copia JPEG (CA-2.11).
 */
async function prepararContenido(supabase: SupabaseClient, doc: DocumentoParaLeer): Promise<Preparado> {
  const texto = doc.texto_extraido?.trim();
  if (texto) {
    const s = seudonimizar(texto, await entidadesConocidas(supabase, doc));
    return { contenido: { tipo: "texto", texto: s.texto }, seudonimizado: true, mapa: s.mapa };
  }
  if (doc.mime === "image/jpeg" || doc.mime === "image/png") {
    const base64 = await descargarBase64(supabase, doc.ruta);
    return { contenido: { tipo: "imagen", mime: doc.mime, base64 }, seudonimizado: false, mapa: null };
  }
  if (doc.mime === "image/heic") {
    if (!doc.ruta_vista_previa) {
      throw new ErrorLectura("La foto HEIC no tiene copia en JPEG y la IA no admite HEIC. Súbela en JPG o PNG.");
    }
    const base64 = await descargarBase64(supabase, doc.ruta_vista_previa);
    return { contenido: { tipo: "imagen", mime: "image/jpeg", base64 }, seudonimizado: false, mapa: null };
  }
  if (doc.mime === "application/pdf") {
    const base64 = await descargarBase64(supabase, doc.ruta);
    return { contenido: { tipo: "pdf", base64 }, seudonimizado: false, mapa: null };
  }
  throw new ErrorLectura("El documento no tiene texto que leer.");
}

export type Registrador = (resultado: "ok" | "error" | "rechazado", r: Respuesta | null, detalle: string | null) => Promise<void>;

/**
 * Núcleo de la extracción, sin base de datos (lo usan la lectura y la eval, CA-2.7): llamada con reintentos
 * ante errores transitorios, restauración de fichas y validación; si la salida no valida, una segunda llamada.
 * Devuelve null si las dos salidas son inválidas. Un error del proveedor se propaga.
 */
export async function extraer(op: {
  proveedor: Proveedor;
  contenido: Contenido;
  mapa: Mapa | null;
  nombreArchivo?: string;
  dormir?: (ms: number) => Promise<void>;
  registrar: Registrador;
}): Promise<{ datos: Extraccion; modelo: string } | null> {
  for (let vuelta = 1; vuelta <= 2; vuelta++) {
    const r = await conReintentos(
      () => op.proveedor.leer({ sistema: PROMPT_LECTURA, contenido: op.contenido, esquema: esquemaParaModelo, nombreArchivo: op.nombreArchivo }),
      { dormir: op.dormir, registrar: async (i) => (i.ok ? undefined : op.registrar("error", null, String(i.error))) },
    );
    const salida = op.mapa ? restaurar(r.salida, op.mapa) : r.salida;
    // Una ficha que no está en el mapa (inventada o ajena) no se puede restaurar: nunca llega a la propuesta (§7.3).
    const sueltas = [...new Set(fichasSinRestaurar(salida))];
    const v = sueltas.length ? { ok: false as const, errores: [`fichas sin restaurar: ${sueltas.join(", ")}`] } : validarExtraccion(salida);
    await op.registrar(v.ok ? "ok" : "rechazado", r, v.ok ? null : v.errores.slice(0, 5).join("; "));
    if (v.ok) return { datos: v.datos, modelo: r.modelo };
  }
  return null;
}

async function marcarError(supabase: SupabaseClient, id: string, motivo: string): Promise<void> {
  await supabase
    .from("documentos")
    .update({ estado_lectura: "error", error_lectura: motivo, extraccion: null })
    .eq("id", id)
    .eq("estado_lectura", "leyendo")
    .is("deleted_at", null);
}

export async function leerDocumento(documentoId: string, deps: DependenciasLectura): Promise<ResultadoLectura> {
  const { supabase, usuarioId, proveedor, dormir, origen } = deps;
  const doc = await tomarDocumento(supabase, documentoId);
  if (!doc) return { estado: "omitido" };

  let seudonimizado = false;
  const registrar: Registrador = (resultado, r, detalle) =>
    registrarLlamada(supabase, {
      usuarioId,
      expedienteId: doc.expediente_id,
      documentoId: doc.id,
      funcion: "lectura",
      modelo: r?.modelo ?? proveedor.modelo,
      tokensEntrada: r?.tokensEntrada ?? 0,
      tokensSalida: r?.tokensSalida ?? 0,
      seudonimizado,
      resultado,
      detalle,
      origen,
    });

  try {
    const preparado = await prepararContenido(supabase, doc);
    seudonimizado = preparado.seudonimizado;

    const extraida = await extraer({ proveedor, ...preparado, nombreArchivo: doc.nombre, dormir, registrar });
    if (!extraida) throw new ErrorLectura("La IA ha devuelto dos veces una respuesta no válida. Puedes reintentarlo.");

    const propuesta: PropuestaGuardada = { datos: extraida.datos, seudonimizado, modelo: extraida.modelo, revision: {} };
    const { data: guardado, error } = await supabase
      .from("documentos")
      .update({ estado_lectura: "leido", extraccion: propuesta, error_lectura: null })
      .eq("id", doc.id)
      .eq("estado_lectura", "leyendo")
      .is("deleted_at", null)
      .select("id");
    if (error) throw new Error(`No se ha podido guardar la lectura: ${error.message}`);
    return guardado?.length ? { estado: "leido" } : { estado: "omitido" };
  } catch (e) {
    const motivo =
      e instanceof ErrorLectura
        ? e.message
        : e instanceof ErrorConfiguracion
          ? "La lectura con IA no está configurada en este servidor. Avisa a quien administra Toga."
          : e instanceof ErrorProveedor
            ? "El servicio de IA no ha respondido bien. Puedes reintentarlo en unos minutos."
            : "No se ha podido leer el documento. Puedes reintentarlo.";
    await marcarError(supabase, doc.id, motivo);
    return { estado: "error", motivo };
  }
}
