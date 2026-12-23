/**
 * Texto de un documento para la búsqueda (CA-1.8). PDF digital con unpdf y DOCX con mammoth.
 * Un PDF escaneado o una imagen no tienen texto: devuelve null (la IA los leerá en la capa 2).
 */
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const LIMITE = 1_000_000; // caracteres: suficiente para buscar sin llenar la base de datos

function limpiar(texto: string): string | null {
  const t = texto.replace(/\u0000/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return t.length > 0 ? t.slice(0, LIMITE) : null;
}

export async function extraerTexto(bytes: Uint8Array, mime: string): Promise<string | null> {
  if (mime === "application/pdf") {
    // unpdf puede quedarse con el buffer: se le pasa una copia.
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await extractText(pdf, { mergePages: true });
    return limpiar(text);
  }
  if (mime === DOCX) {
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return limpiar(value);
  }
  return null;
}
