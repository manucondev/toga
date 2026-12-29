import { cn } from "@/lib/utils";

const PASOS = ["Subir", "Columnas (la IA propone)", "Informe", "Importar"] as const;

/** Los cuatro pasos de una importación, a la vista desde el principio (A3); `actual` va de 1 a 4. */
export function PasosImportacion({ actual }: { actual: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="Pasos" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      {PASOS.map((p, i) => (
        <li key={p} className="flex items-center gap-2" aria-current={i + 1 === actual ? "step" : undefined}>
          {i > 0 && <span aria-hidden>·</span>}
          <span className={cn(i + 1 === actual && "font-medium text-foreground")}>
            <span className="cifras">{i + 1}</span> {p}
          </span>
        </li>
      ))}
    </ol>
  );
}
