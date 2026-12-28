"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decidirPropuesta } from "@/app/(app)/asistente/acciones";
import { avisar } from "@/components/avisos";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Propuesta } from "@/lib/ai/asistente/propuestas";
import { cuerpoPropuesta, type ContextoPropuesta } from "@/lib/ai/asistente/texto-propuesta";

const TITULO = { anotacion: "Anotación en la bitácora", plazo: "Plazo", tarea: "Tarea", borrador: "Borrador", memoria: "Nueva memoria del expediente" } as const;

/**
 * Propuesta del asistente (CA-4.3): se confirma o se descarta aquí; hasta entonces no cambia nada.
 * `propuesta` llega ya restaurada (con los datos reales) desde el servidor: el mapa de fichas no sale de él.
 */
export function TarjetaPropuesta({ propuesta: p, contexto }: { propuesta: Propuesta; contexto?: ContextoPropuesta }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [decidida, setDecidida] = useState(false);
  const texto = cuerpoPropuesta(p, contexto?.vencimiento ?? null);
  const decidir = (d: "confirmar" | "descartar") =>
    iniciar(async () => {
      const r = await decidirPropuesta(p.id, d);
      setMensaje(r.ok ? r.mensaje : r.motivo);
      setDecidida(r.ok);
      router.refresh();
    });

  return (
    <div
      className="t-aparece t-resuelta flex flex-col gap-2 rounded-2xl bg-bloque p-4 text-sm"
      data-resuelta={p.estado !== "pendiente" || undefined}
      data-testid="propuesta"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">Propuesta: {TITULO[p.tipo]}</span>
        {/* A qué expediente va (B11): en una conversación general no se confirma a ciegas. */}
        {contexto?.expediente && (
          <span className="min-w-0 truncate text-muted-foreground" data-testid="propuesta-expediente">
            · <span className="cifras">{contexto.expediente.numero}</span> {contexto.expediente.titulo}
          </span>
        )}
        {p.estado !== "pendiente" && <Badge variant={p.estado === "confirmada" ? "secondary" : "outline"}>{p.estado === "confirmada" ? "Confirmada" : "Descartada"}</Badge>}
      </div>
      <p className="whitespace-pre-line">{texto}</p>
      {p.tipo === "borrador" && (
        <div>
          <Button size="sm" variant="outline" type="button" onClick={() => navigator.clipboard.writeText(String(p.datos.texto)).then(() => avisar("Borrador copiado."))}>Copiar el texto</Button>
        </div>
      )}
      {p.estado === "pendiente" && !decidida && (
        <div className="flex items-center gap-2">
          {/* Al decidir, los botones se van (.t-sale) y queda «Guardando…» hasta que llega el resultado. */}
          <div className="t-sale flex gap-2" data-saliendo={enviando || undefined}>
            <Button size="sm" disabled={enviando} onClick={() => decidir("confirmar")}>Confirmar</Button>
            <Button size="sm" variant="outline" disabled={enviando} onClick={() => decidir("descartar")}>Descartar</Button>
          </div>
          {enviando && <span className="t-aviso t-shimmer text-muted-foreground" data-text="Guardando…">Guardando…</span>}
        </div>
      )}
      {(mensaje ?? p.resultado) && <p role="status" className="t-aviso text-muted-foreground">{mensaje ?? p.resultado}</p>}
    </div>
  );
}
