/**
 * Tipo de contenido con el que el navegador sube el archivo al bucket (CA-1.6).
 * Sale de la extensión, no de `File.type`: el navegador no siempre lo informa (Windows suele dejar vacío el de
 * los HEIC) y el bucket solo admite los tipos permitidos. No es una comprobación de seguridad: el servidor
 * valida después el tipo real por los bytes (validarSubida) y borra el archivo si no corresponde.
 */
const POR_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  heic: "image/heic",
  heif: "image/heic",
};

export function tipoDeContenidoParaSubir(nombre: string, tipoNavegador: string): string {
  const punto = nombre.lastIndexOf(".");
  const extension = punto >= 0 ? nombre.slice(punto + 1).toLowerCase() : "";
  return POR_EXTENSION[extension] ?? (tipoNavegador || "application/octet-stream");
}
