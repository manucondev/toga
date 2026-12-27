import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { fechaLegible, type ResultadoPlazo } from "@/lib/plazos/calcular";

/** Vencimiento, avisos y explicación paso a paso de un plazo (CA-3.2, CA-3.3). */
export function ExplicacionPlazo({ resultado: r, abierta = false }: { resultado: ResultadoPlazo; abierta?: boolean }) {
  return (
    <div className="flex flex-col gap-2 rounded-md bg-muted/50 p-3 text-sm" data-testid="calculo-plazo">
      <p className="font-medium">
        Vence el {fechaLegible(r.vencimiento)}
        {r.estado === "en_revision" && <Badge variant="outline" className="ml-2">En revisión</Badge>}
      </p>
      {r.avisos.map((a) => (
        <Alert key={a}>
          <AlertDescription>{a}</AlertDescription>
        </Alert>
      ))}
      <details open={abierta}>
        <summary className="cursor-pointer text-muted-foreground">Cómo se ha calculado</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          {r.pasos.map((p) => <li key={p}>{p}</li>)}
        </ol>
        {r.excluidos.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Días no contados: {r.excluidos.length} ({resumenExcluidos(r)}).
          </p>
        )}
      </details>
    </div>
  );
}

function resumenExcluidos(r: ResultadoPlazo): string {
  const cuenta = new Map<string, number>();
  for (const x of r.excluidos) {
    const clave = x.motivo.startsWith("festivo") ? "festivos" : x.motivo === "sábado" || x.motivo === "domingo" ? "fines de semana" : x.motivo;
    cuenta.set(clave, (cuenta.get(clave) ?? 0) + 1);
  }
  return [...cuenta].map(([k, n]) => `${n} por ${k}`).join(", ");
}
