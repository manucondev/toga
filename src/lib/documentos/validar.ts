/**
 * Validación de una subida (CA-1.6): tipo real por los bytes (no por la extensión) y tamaño máximo.
 */
import { fileTypeFromBuffer } from "file-type";

export const TAMANO_MAXIMO = 20 * 1024 * 1024;

const PERMITIDOS: Record<string, { extensiones: string[] }> = {
  "application/pdf": { extensiones: ["pdf"] },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { extensiones: ["docx"] },
  "image/jpeg": { extensiones: ["jpg", "jpeg"] },
  "image/png": { extensiones: ["png"] },
  "image/heic": { extensiones: ["heic", "heif"] },
  "image/heif": { extensiones: ["heic", "heif"] },
};

export type ResultadoValidacion = { ok: true; mime: string } | { ok: false; motivo: string };

export async function validarSubida(bytes: Uint8Array, nombre: string): Promise<ResultadoValidacion> {
  if (bytes.byteLength > TAMANO_MAXIMO) return { ok: false, motivo: "El archivo ocupa más de 20 MB." };
  const tipo = await fileTypeFromBuffer(bytes);
  const permitido = tipo ? PERMITIDOS[tipo.mime] : undefined;
  if (!tipo || !permitido) return { ok: false, motivo: "Solo se admiten PDF, Word (DOCX), JPG, PNG y HEIC." };
  const extension = nombre.split(".").pop()?.toLowerCase() ?? "";
  if (!permitido.extensiones.includes(extension)) {
    return { ok: false, motivo: `El contenido del archivo no corresponde a su extensión (.${extension}).` };
  }
  return { ok: true, mime: tipo.mime === "image/heif" ? "image/heic" : tipo.mime };
}
