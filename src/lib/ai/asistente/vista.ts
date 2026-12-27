import type { MensajeChat } from "@/lib/ai/proveedor";
import { restaurar, type Mapa } from "@/lib/ai/seudonimizar";

/** Lo que ve el usuario de una conversación: sus mensajes, las respuestas y las propuestas, con datos reales. */
export type ElementoVista = { tipo: "usuario" | "asistente"; texto: string } | { tipo: "propuesta"; id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function vistaConversacion(mensajes: MensajeChat[], mapa: Mapa): ElementoVista[] {
  const vista: ElementoVista[] = [];
  for (const m of mensajes) {
    for (const b of m.bloques) {
      if (b.tipo === "texto" && b.texto.trim()) vista.push({ tipo: m.rol, texto: restaurar(b.texto, mapa) });
      if (b.tipo === "resultado" && !b.esError) {
        try {
          const id = (JSON.parse(b.contenido) as { propuesta_id?: unknown }).propuesta_id;
          if (typeof id === "string" && UUID.test(id)) vista.push({ tipo: "propuesta", id });
        } catch {
          // un resultado que no es JSON no es una propuesta
        }
      }
    }
  }
  return vista;
}

export type Trozo = { tipo: "texto"; texto: string } | { tipo: "enlace"; texto: string; href: string };

/** Solo se convierten en enlace las rutas internas de documentos y expedientes (CA-4.7); el resto queda como texto. */
const ENLACE = /\[([^\]\n]{1,200})\]\((\/(?:documentos|expedientes)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)/g;

export function trozosConEnlaces(texto: string): Trozo[] {
  const trozos: Trozo[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(ENLACE)) {
    if (m.index > ultimo) trozos.push({ tipo: "texto", texto: texto.slice(ultimo, m.index) });
    trozos.push({ tipo: "enlace", texto: m[1], href: m[2] });
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) trozos.push({ tipo: "texto", texto: texto.slice(ultimo) });
  return trozos;
}
