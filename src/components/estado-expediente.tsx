import { Badge } from "@/components/ui/badge";
import { ESTADOS_EXPEDIENTE } from "@/lib/vocabulario";

/**
 * Estado del expediente con pocos tonos y apagados (V-9): lo vivo en tinta sobre un fondo hondo, lo suspendido en
 * ámbar y lo cerrado solo en texto gris, sin fondo. Se distingue de un vistazo sin convertir la lista en un arcoíris.
 */
const TONO = {
  abierto: "bg-bloque-hondo text-tinta",
  en_tramite: "bg-bloque-hondo text-tinta",
  suspendido: "bg-ambar-suave text-ambar",
  cerrado: "bg-transparent px-0 text-muted-foreground",
} as const;

export function EstadoExpediente({ estado, className }: { estado: string; className?: string }) {
  const clave = (estado in TONO ? estado : "abierto") as keyof typeof TONO;
  return (
    <Badge variant="secondary" className={`${TONO[clave]} ${className ?? ""}`} data-estado={clave}>
      {ESTADOS_EXPEDIENTE[clave]}
    </Badge>
  );
}

/** «Confidencial», igual en la lista y en la ficha. */
export function EtiquetaConfidencial({ className }: { className?: string }) {
  return <Badge variant="outline" className={`border-rojo/40 text-rojo ${className ?? ""}`}>Confidencial</Badge>;
}
