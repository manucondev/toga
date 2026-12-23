/** Ruta de un archivo en el bucket privado: <despacho>/<documento>/<archivo saneado>. Las políticas se basan en ella. */
export function rutaDocumento(despachoId: string, documentoId: string, nombreArchivo: string): string {
  const saneado = nombreArchivo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .slice(-120);
  return `${despachoId}/${documentoId}/${saneado}`;
}

export function rutaVistaPrevia(despachoId: string, documentoId: string): string {
  return `${despachoId}/${documentoId}/vista-previa.jpg`;
}
