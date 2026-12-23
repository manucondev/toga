"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { extraerTexto } from "@/lib/documentos/extraer-texto";
import { rutaDocumento, rutaVistaPrevia } from "@/lib/documentos/rutas";
import { TAMANO_MAXIMO, validarSubida } from "@/lib/documentos/validar";
import { generarVistaPrevia } from "@/lib/documentos/vista-previa";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const BUCKET = "documentos";
const EXTENSIONES = ["pdf", "docx", "jpg", "jpeg", "png", "heic", "heif"];

const esquemaPreparar = z.object({
  nombre: z.string().trim().min(1).max(200),
  tamano: z.number().int().positive(),
  clienteId: z.uuid(),
  expedienteId: z.uuid().nullable(),
});

export type ResultadoPreparar = { ok: true; documentoId: string; ruta: string; token: string } | { ok: false; motivo: string };

/**
 * Paso 1 de la subida: comprueba lo que se puede saber sin el archivo y devuelve una URL de subida firmada
 * para que el navegador suba directamente a Supabase Storage (Vercel no admite cuerpos de 20 MB).
 */
export async function prepararSubida(entrada: z.input<typeof esquemaPreparar>): Promise<ResultadoPreparar> {
  const datos = esquemaPreparar.safeParse(entrada);
  if (!datos.success) return { ok: false, motivo: "Faltan datos para subir el archivo." };
  const { nombre, tamano, clienteId, expedienteId } = datos.data;
  if (tamano > TAMANO_MAXIMO) return { ok: false, motivo: "El archivo ocupa más de 20 MB." };
  if (!EXTENSIONES.includes(nombre.split(".").pop()?.toLowerCase() ?? "")) {
    return { ok: false, motivo: "Solo se admiten PDF, Word (DOCX), JPG, PNG y HEIC." };
  }
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();
  const { data: perfil } = await supabase.from("perfiles").select("despacho_id").eq("id", usuario.id).single();
  if (!perfil) return { ok: false, motivo: "No se ha podido identificar tu despacho." };

  // El cliente (y el expediente) tienen que existir y ser visibles para el usuario; la RLS lo garantiza.
  const { data: cliente } = await supabase.from("clientes").select("id").eq("id", clienteId).maybeSingle();
  if (!cliente) return { ok: false, motivo: "El cliente no existe." };
  if (expedienteId) {
    const { data: exp } = await supabase.from("expedientes").select("id").eq("id", expedienteId).eq("cliente_id", clienteId).maybeSingle();
    if (!exp) return { ok: false, motivo: "El expediente no existe." };
  }

  const documentoId = crypto.randomUUID();
  const ruta = rutaDocumento(perfil.despacho_id, documentoId, nombre);
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(ruta);
  if (error || !data) return { ok: false, motivo: "No tienes permiso para subir documentos." };
  return { ok: true, documentoId, ruta, token: data.token };
}

const esquemaRegistrar = z.object({
  documentoId: z.uuid(),
  ruta: z.string().min(1).max(400),
  nombre: z.string().trim().min(1).max(200),
  clienteId: z.uuid(),
  expedienteId: z.uuid().nullable(),
});

export type ResultadoRegistrar = { ok: true; documentoId: string; aviso?: string } | { ok: false; motivo: string };

/**
 * Paso 2: con el archivo ya subido, el servidor lo descarga y comprueba su tipo real por los bytes (CA-1.6),
 * extrae el texto (CA-1.8), prepara la copia JPEG si es HEIC (CA-1.16) y registra el documento.
 * Si el archivo no es válido, se borra.
 */
export async function registrarDocumento(entrada: z.input<typeof esquemaRegistrar>): Promise<ResultadoRegistrar> {
  const datos = esquemaRegistrar.safeParse(entrada);
  if (!datos.success) return { ok: false, motivo: "Faltan datos del archivo subido." };
  const { documentoId, ruta, nombre, clienteId, expedienteId } = datos.data;
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();
  const { data: perfil } = await supabase.from("perfiles").select("despacho_id").eq("id", usuario.id).single();
  // La ruta debe ser exactamente la que se preparó para este documento en este despacho.
  if (!perfil || ruta !== rutaDocumento(perfil.despacho_id, documentoId, nombre)) {
    return { ok: false, motivo: "El archivo subido no coincide con la subida preparada." };
  }

  const { data: archivo, error: errorDescarga } = await supabase.storage.from(BUCKET).download(ruta);
  if (errorDescarga || !archivo) return { ok: false, motivo: "No se ha encontrado el archivo subido. Vuelve a intentarlo." };
  const bytes = new Uint8Array(await archivo.arrayBuffer());

  const validacion = await validarSubida(bytes, nombre);
  if (!validacion.ok) {
    await supabase.storage.from(BUCKET).remove([ruta]);
    return { ok: false, motivo: validacion.motivo };
  }

  const texto = await extraerTexto(bytes, validacion.mime).catch(() => null);
  const vista = await generarVistaPrevia(bytes, validacion.mime);
  let rutaPrevia: string | null = null;
  if (vista.estado === "generada") {
    rutaPrevia = rutaVistaPrevia(perfil.despacho_id, documentoId);
    const { error } = await supabase.storage.from(BUCKET).upload(rutaPrevia, vista.jpeg, { contentType: "image/jpeg" });
    if (error) rutaPrevia = null;
  }

  const { error } = await supabase.from("documentos").insert({
    id: documentoId,
    cliente_id: clienteId,
    expediente_id: expedienteId,
    nombre,
    mime: validacion.mime,
    tamano: bytes.byteLength,
    ruta,
    ruta_vista_previa: rutaPrevia,
    texto_extraido: texto,
  });
  if (error) {
    await supabase.storage.from(BUCKET).remove(rutaPrevia ? [ruta, rutaPrevia] : [ruta]);
    return { ok: false, motivo: "No se ha podido guardar el documento. Inténtalo de nuevo." };
  }

  revalidatePath(`/clientes/${clienteId}`);
  if (expedienteId) revalidatePath(`/expedientes/${expedienteId}`);
  const aviso = vista.estado === "fallida" ? vista.aviso : undefined;
  return aviso ? { ok: true, documentoId, aviso } : { ok: true, documentoId };
}
