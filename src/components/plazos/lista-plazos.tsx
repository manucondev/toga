"use client";

import { useState, useTransition } from "react";
import { marcarPlazoCumplido } from "@/app/(app)/agenda/acciones";
import { ExplicacionPlazo } from "@/components/plazos/explicacion-plazo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Plazo } from "@/lib/datos/agenda";
import { fechaLegible } from "@/lib/plazos/calcular";
import { diasHasta, transcurrido } from "@/lib/hoy/agrupar";
import { BarraTranscurrido } from "@/components/plazos/transcurrido";

/** `hoy` (AAAA-MM-DD, del servidor) añade a cada plazo pendiente la barra de lo ya consumido. */
export function ListaPlazos({ plazos, puedeEditar, hoy }: { plazos: Plazo[]; puedeEditar: boolean; hoy?: string }) {
  if (plazos.length === 0) return <p className="text-sm text-muted-foreground">No hay plazos en este expediente.</p>;
  return (
    <ul className="divide-y">
      {plazos.map((p) => <FilaPlazo key={p.id} plazo={p} puedeEditar={puedeEditar} hoy={hoy} />)}
    </ul>
  );
}

function FilaPlazo({ plazo: p, puedeEditar, hoy }: { plazo: Plazo; puedeEditar: boolean; hoy?: string }) {
  const [enviando, iniciar] = useTransition();
  const [aviso, setAviso] = useState<string | null>(null);
  const cumplido = p.estado === "cumplido";
  return (
    <li className="flex flex-col gap-2 py-3 text-sm" data-testid="plazo">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cumplido ? "font-medium line-through" : "font-medium"}>{p.descripcion}</span>
        {p.origen === "ia_confirmada" && <Badge variant="outline">Propuesto por la IA</Badge>}
        {cumplido && <Badge variant="secondary">Cumplido</Badge>}
        <span className="ml-auto">{fechaLegible(p.vencimiento)}</span>
        {puedeEditar && (
          <Button
            size="sm"
            variant="outline"
            disabled={enviando}
            onClick={() => iniciar(async () => {
              const r = await marcarPlazoCumplido(p.id, !cumplido);
              setAviso(r.ok ? null : (r.motivo ?? "No se ha podido cambiar."));
            })}
          >
            {cumplido ? "Reabrir" : "Marcar cumplido"}
          </Button>
        )}
      </div>
      {!cumplido && hoy && <BarraTranscurrido fraccion={transcurrido(p.fecha_inicio, p.vencimiento, hoy)} urgente={diasHasta(p.vencimiento, hoy) < 7} />}
      {!cumplido && <ExplicacionPlazo resultado={p.explicacion} />}
      {aviso && <p role="status" className="t-aviso text-destructive">{aviso}</p>}
    </li>
  );
}
