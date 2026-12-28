"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { reintentarLectura } from "@/app/(app)/documentos/lectura-acciones";
import { EtiquetaLectura } from "@/components/lectura/etiqueta-lectura";

const REFRESCO_MS = 2500;
const REFRESCO_MAXIMO_MS = 3 * 60_000;

/**
 * Estado de la lectura con IA en la ficha del documento (CA-2.1, CA-2.6). Mientras está pendiente o leyendo,
 * la página se refresca sola. En error, «Reintentar»; si quedó pendiente (por ejemplo, del seed), «Leer ahora».
 * Si lleva más de 5 minutos «Leyendo…» (`colgada`: after() murió a mitad), deja de refrescar y ofrece «Reintentar».
 */
export function EstadoLectura({
  documentoId,
  estado,
  motivo,
  seudonimizado,
  puedeEditar,
  colgada = false,
}: {
  documentoId: string;
  estado: string;
  motivo: string | null;
  seudonimizado: boolean | null;
  puedeEditar: boolean;
  colgada?: boolean;
}) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [aviso, setAviso] = useState<string | null>(null);
  // Tras pedir una lectura, el estado cambia después de responder (after()): se sigue refrescando hasta verlo.
  const [pedida, setPedida] = useState(false);
  const terminado = estado === "leido" || estado === "revisado";
  const enCurso = estado === "pendiente" || (estado === "leyendo" && !colgada) || (pedida && !terminado);
  const reintentable = estado === "error" || (estado === "leyendo" && colgada);

  useEffect(() => {
    if (!enCurso) return;
    const inicio = Date.now();
    const t = setInterval(() => (Date.now() - inicio > REFRESCO_MAXIMO_MS ? clearInterval(t) : router.refresh()), REFRESCO_MS);
    return () => clearInterval(t);
  }, [enCurso, router]);

  const leer = () =>
    iniciar(async () => {
      const r = await reintentarLectura(documentoId);
      setAviso(r.ok ? null : r.motivo);
      setPedida(r.ok);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Lectura con IA:</span>
        <EtiquetaLectura estado={estado} />
        {seudonimizado === false && (estado === "leido" || estado === "revisado") && (
          <span className="text-amber-700 dark:text-amber-400">Enviado sin seudonimizar (imagen o escaneo)</span>
        )}
        {puedeEditar && (reintentable || estado === "pendiente") && (
          <Button size="sm" variant="outline" onClick={leer} disabled={enviando}>
            {reintentable ? "Reintentar" : "Leer ahora"}
          </Button>
        )}
      </div>
      {estado === "error" && motivo && (
        <Alert variant="destructive">
          <AlertDescription>{motivo}</AlertDescription>
        </Alert>
      )}
      {aviso && <p role="status" className="t-aviso text-sm text-destructive">{aviso}</p>}
    </div>
  );
}
