import { prepararSubida, registrarDocumento } from "@/app/(app)/documentos/acciones";
import { tipoDeContenidoParaSubir } from "@/lib/documentos/tipo-contenido";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

export type ResultadoSubida = { ok: true; id: string; nombre: string; aviso?: string } | { ok: false; mensaje: string };

/**
 * Sube un archivo desde el navegador (CA-1.6): el servidor valida y firma la subida, el archivo va directo a
 * Storage y el servidor lo registra (y lanza su lectura con IA). Lo usan el formulario y la zona para soltar.
 */
export async function subirArchivo(archivo: File, clienteId: string, expedienteId: string | null): Promise<ResultadoSubida> {
  const preparada = await prepararSubida({ nombre: archivo.name, tamano: archivo.size, clienteId, expedienteId });
  if (!preparada.ok) return { ok: false, mensaje: preparada.motivo };

  const { error } = await crearClienteNavegador()
    .storage.from("documentos")
    .uploadToSignedUrl(preparada.ruta, preparada.token, archivo, { contentType: tipoDeContenidoParaSubir(archivo.name, archivo.type) });
  if (error) return { ok: false, mensaje: "No se ha podido subir el archivo. Comprueba la conexión y vuelve a intentarlo." };

  const registrado = await registrarDocumento({ documentoId: preparada.documentoId, ruta: preparada.ruta, nombre: archivo.name, clienteId, expedienteId });
  if (!registrado.ok) return { ok: false, mensaje: registrado.motivo };
  return { ok: true, id: registrado.documentoId, nombre: archivo.name, aviso: registrado.aviso };
}
