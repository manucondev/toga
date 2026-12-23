/**
 * Copia JPEG para la vista previa de las fotos HEIC (CA-1.16): los navegadores no muestran HEIC.
 * Si la conversión falla, el documento se guarda igualmente, sin vista previa y con un aviso.
 */
import convertirHeic from "heic-convert";

export type VistaPrevia =
  | { estado: "no_necesaria" }
  | { estado: "generada"; jpeg: Uint8Array }
  | { estado: "fallida"; aviso: string };

export const AVISO_SIN_VISTA_PREVIA =
  "No se ha podido preparar la vista previa de esta foto. Se ha guardado igualmente y puedes descargarla.";

export async function generarVistaPrevia(bytes: Uint8Array, mime: string): Promise<VistaPrevia> {
  if (mime !== "image/heic") return { estado: "no_necesaria" };
  try {
    const jpeg = await convertirHeic({ buffer: bytes, format: "JPEG", quality: 0.85 });
    return { estado: "generada", jpeg: new Uint8Array(jpeg) };
  } catch {
    return { estado: "fallida", aviso: AVISO_SIN_VISTA_PREVIA };
  }
}
