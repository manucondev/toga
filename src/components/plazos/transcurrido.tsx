import { cn } from "@/lib/utils";

const porcentaje = (fraccion: number) => Math.round(fraccion * 100);

/**
 * Cuánto del plazo se ha consumido, en anillo (la cuenta atrás de la ficha). El dato va también en texto para
 * lectores de pantalla; el anillo es solo su dibujo.
 */
export function AnilloTranscurrido({ fraccion, className }: { fraccion: number; className?: string }) {
  const r = 26;
  const vuelta = 2 * Math.PI * r;
  return (
    <span className={cn("relative grid size-[68px] shrink-0 place-items-center", className)}>
      <svg viewBox="0 0 64 64" aria-hidden className="absolute inset-0 size-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth={5} />
        <circle
          cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round"
          strokeDasharray={`${vuelta * fraccion} ${vuelta}`}
        />
      </svg>
      <span className="cifras text-[13px] font-semibold">
        {porcentaje(fraccion)}<span className="text-[10px]">%</span>
        <span className="sr-only"> del plazo consumido</span>
      </span>
    </span>
  );
}

/** El mismo dato en una barra fina, para cada fila de la lista de plazos; la cifra, en una línea encima (N-10). */
export function BarraTranscurrido({ fraccion, urgente }: { fraccion: number; urgente: boolean }) {
  return (
    <span className="flex flex-col gap-1 text-[12px] text-muted-foreground">
      <span className="cifras whitespace-nowrap">{porcentaje(fraccion)} % consumido</span>
      <span aria-hidden className="h-[5px] overflow-hidden rounded-full bg-acento/10">
        <span className={cn("block h-full rounded-full", urgente ? "bg-rojo" : "bg-acento")} style={{ width: `${porcentaje(fraccion)}%` }} />
      </span>
    </span>
  );
}
