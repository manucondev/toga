"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { lanzarLectura } from "@/app/(app)/documentos/lanzar-lectura";
import { esquemaRegistrar, registrarDocumentoCon, type ResultadoRegistrar } from "@/lib/documentos/registrar";
import { rutaDocumento } from "@/lib/documentos/rutas";
import { TAMANO_MAXIMO } from "@/lib/documentos/validar";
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

/**
 * Paso 2: registra el documento ya subido (validación, texto, vista previa) y, después de responder, lanza la
 * lectura con IA con la sesión del usuario (CA-2.1). Lógica en src/lib/documentos/registrar.ts.
 */
export async function registrarDocumento(entrada: z.input<typeof esquemaRegistrar>): Promise<ResultadoRegistrar> {
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();
  const r = await registrarDocumentoCon(supabase, usuario.id, entrada, (documentoId) => lanzarLectura(supabase, usuario.id, documentoId));
  if (r.ok) {
    const { clienteId, expedienteId } = esquemaRegistrar.parse(entrada);
    revalidatePath(`/clientes/${clienteId}`);
    if (expedienteId) revalidatePath(`/expedientes/${expedienteId}`);
  }
  return r;
}
