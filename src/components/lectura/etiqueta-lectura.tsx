import { TextoEsperando } from "@/components/texto-esperando";
import { Badge } from "@/components/ui/badge";

export type EstadoLecturaIa = "pendiente" | "leyendo" | "leido" | "error" | "revisado";

/** Textos de estado de la lectura con IA (CA-2.1). */
export const TEXTO_ESTADO_LECTURA: Record<EstadoLecturaIa, string> = {
  pendiente: "Pendiente de leer",
  leyendo: "Leyendo…",
  leido: "Leído, pendiente de revisar",
  error: "No se ha podido leer",
  revisado: "Revisado",
};

/** Etiqueta para las listas de documentos. */
export function EtiquetaLectura({ estado }: { estado: string }) {
  const e = (estado in TEXTO_ESTADO_LECTURA ? estado : "pendiente") as EstadoLecturaIa;
  const variante = e === "error" ? "destructive" : e === "leido" ? "default" : "secondary";
  // «Leído, pendiente de revisar» pide una acción: va en el naranja de los detalles.
  return <Badge variant={variante} className={e === "leido" ? "bg-naranja-suave text-acento-hondo" : undefined}>{e === "leyendo" ? <TextoEsperando texto={TEXTO_ESTADO_LECTURA[e]} /> : TEXTO_ESTADO_LECTURA[e]}</Badge>;
}
