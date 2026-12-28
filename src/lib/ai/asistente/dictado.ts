/**
 * «Salgo del juzgado» (CA-6.36): un dictado va al asistente como un mensaje más, marcado con este prefijo. El
 * prompt del sistema dice qué hacer con él (sección DICTADOS), así el historial guarda lo que se dictó tal cual y
 * la conversación sigue siendo normal después.
 */
export const DICTADO = "Dictado al salir del juzgado:";

export function mensajeDictado(texto: string): string {
  return `${DICTADO}\n${texto.trim()}`;
}

/** Para pintar el mensaje: si es un dictado, sin el prefijo (la tarjeta lleva su propia etiqueta). */
export function leerDictado(texto: string): { dictado: boolean; texto: string } {
  return texto.startsWith(DICTADO) ? { dictado: true, texto: texto.slice(DICTADO.length).trim() } : { dictado: false, texto };
}
