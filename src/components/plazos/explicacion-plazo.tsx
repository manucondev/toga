import { Badge } from "@/components/ui/badge";
import { fechaLegible, type ResultadoPlazo } from "@/lib/plazos/calcular";

/**
 * Vencimiento, avisos y explicación paso a paso de un plazo (CA-3.2, CA-3.3). Los avisos van dentro de «Cómo se
 * ha calculado» (M7) y el resumen dice cuántos hay; en el formulario, abierto, se ven antes de guardar.
 */
export function ExplicacionPlazo({ resultado: r, abierta = false, calculadoPorToga = false }: { resultado: ResultadoPlazo; abierta?: boolean; calculadoPorToga?: boolean }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-denso p-3 text-sm" data-testid="calculo-plazo">
      <p className="font-medium">
        Vence el {fechaLegible(r.vencimiento)}
        {/* Junto a lo que propone la IA, se distingue lo que calcula Toga (A3). */}
        {calculadoPorToga && <span className="font-normal text-muted-foreground"> · calculado por Toga</span>}
        {r.estado === "en_revision" && <Badge variant="outline" className="ml-2">En revisión</Badge>}
      </p>
      <details open={abierta}>
        <summary className="cursor-pointer text-muted-foreground">
          Cómo se ha calculado
          {r.avisos.length > 0 && <span className="font-medium text-foreground"> · {r.avisos.length === 1 ? "1 aviso" : `${r.avisos.length} avisos`}</span>}
        </summary>
        {r.avisos.map((a) => (
          <p key={a} className="mt-2 text-muted-foreground" data-testid="aviso-plazo">{a}</p>
        ))}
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
