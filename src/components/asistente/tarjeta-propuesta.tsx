"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decidirPropuesta } from "@/app/(app)/asistente/acciones";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Propuesta } from "@/lib/ai/asistente/propuestas";

const TITULO = { anotacion: "Anotación en la bitácora", plazo: "Plazo", tarea: "Tarea", borrador: "Borrador", memoria: "Nueva memoria del expediente" } as const;

export function cuerpoPropuesta(p: Propuesta): string {
  const d = p.datos as Record<string, string | number | undefined>;
  switch (p.tipo) {
    case "anotacion":
      return `${d.tipo}: ${d.texto}`;
    case "plazo":
      return `${d.descripcion}: ${d.duracion} ${d.unidad === "dias" ? "días hábiles" : d.unidad === "meses" ? "meses" : "años"} desde la notificación del ${d.fecha_notificacion}. El vencimiento lo calcula Toga al confirmar.`;
    case "tarea":
      return `${d.titulo}${d.fecha_limite ? ` · antes del ${d.fecha_limite}` : ""} · prioridad ${d.prioridad ?? "media"}`;
    case "borrador":
      return `${d.clase === "correo" ? "Correo" : "Escrito"}: ${d.asunto}\n\n${d.texto}`;
    case "memoria":
      return String(d.memoria);
  }
}

/**
 * Propuesta del asistente (CA-4.3): se confirma o se descarta aquí; hasta entonces no cambia nada.
 * `propuesta` llega ya restaurada (con los datos reales) desde el servidor: el mapa de fichas no sale de él.
 */
export function TarjetaPropuesta({ propuesta: p }: { propuesta: Propuesta }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [decidida, setDecidida] = useState(false);
  const texto = cuerpoPropuesta(p);
  const decidir = (d: "confirmar" | "descartar") =>
    iniciar(async () => {
      const r = await decidirPropuesta(p.id, d);
      setMensaje(r.ok ? r.mensaje : r.motivo);
      setDecidida(r.ok);
      router.refresh();
    });

  return (
    <div
      className="t-aparece t-resuelta flex flex-col gap-2 rounded-md border border-dashed border-lapiz/50 bg-card p-3 text-sm"
      data-resuelta={p.estado !== "pendiente" || undefined}
      data-testid="propuesta"
    >
      <div className="flex items-center gap-2">
        <span className="font-medium">Propuesta: {TITULO[p.tipo]}</span>
        {p.estado !== "pendiente" && <Badge variant={p.estado === "confirmada" ? "secondary" : "outline"}>{p.estado === "confirmada" ? "Confirmada" : "Descartada"}</Badge>}
      </div>
      <p className="whitespace-pre-line">{texto}</p>
      {p.tipo === "borrador" && (
        <div>
          <Button size="sm" variant="outline" type="button" onClick={() => navigator.clipboard.writeText(String(p.datos.texto))}>Copiar el texto</Button>
        </div>
      )}
      {p.estado === "pendiente" && !decidida && (
        <div className="flex items-center gap-2">
          {/* Al decidir, los botones se van (.t-sale) y queda «Guardando…» hasta que llega el resultado. */}
          <div className="t-sale flex gap-2" data-saliendo={enviando || undefined}>
            <Button size="sm" disabled={enviando} onClick={() => decidir("confirmar")}>Confirmar</Button>
            <Button size="sm" variant="outline" disabled={enviando} onClick={() => decidir("descartar")}>Descartar</Button>
          </div>
          {enviando && <span className="t-aviso t-shimmer text-lapiz" data-text="Guardando…">Guardando…</span>}
        </div>
      )}
      {(mensaje ?? p.resultado) && <p role="status" className="t-aviso text-muted-foreground">{mensaje ?? p.resultado}</p>}
    </div>
  );
}
