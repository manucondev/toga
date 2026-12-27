import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { extraerTexto } from "@/lib/documentos/extraer-texto";
import { rutaDocumento, rutaVistaPrevia } from "@/lib/documentos/rutas";
import { validarSubida } from "@/lib/documentos/validar";
import { generarVistaPrevia } from "@/lib/documentos/vista-previa";

const BUCKET = "documentos";

export const esquemaRegistrar = z.object({
  documentoId: z.uuid(),
  ruta: z.string().min(1).max(400),
  nombre: z.string().trim().min(1).max(200),
  clienteId: z.uuid(),
  expedienteId: z.uuid().nullable(),
});

export type ResultadoRegistrar = { ok: true; documentoId: string; aviso?: string } | { ok: false; motivo: string };

/**
 * Paso 2 de la subida, con la sesión del usuario: con el archivo ya subido, se descarga y se comprueba su tipo
 * real por los bytes (CA-1.6), se extrae el texto (CA-1.8), se prepara la copia JPEG si es HEIC (CA-1.16) y se
 * registra el documento. Si el archivo no es válido, se borra. Con el documento guardado, `alRegistrar` lanza
 * la lectura con IA (CA-2.1): la acción le pasa `after()` para no hacer esperar al usuario.
 */
export async function registrarDocumentoCon(
  supabase: SupabaseClient,
  usuarioId: string,
  entrada: z.input<typeof esquemaRegistrar>,
  alRegistrar: (documentoId: string) => void,
): Promise<ResultadoRegistrar> {
  const datos = esquemaRegistrar.safeParse(entrada);
  if (!datos.success) return { ok: false, motivo: "Faltan datos del archivo subido." };
  const { documentoId, ruta, nombre, clienteId, expedienteId } = datos.data;
  const { data: perfil } = await supabase.from("perfiles").select("despacho_id").eq("id", usuarioId).single();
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

  alRegistrar(documentoId);
  const aviso = vista.estado === "fallida" ? vista.aviso : undefined;
  return aviso ? { ok: true, documentoId, aviso } : { ok: true, documentoId };
}
