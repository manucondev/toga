import { cn } from "@/lib/utils";

/** Bloque gris de carga. Sin animación de movimiento: solo un pulso de opacidad, que reduced-motion apaga. */
export function Esqueleto({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-md bg-muted motion-safe:animate-pulse", className)} />;
}

/** Página genérica mientras llega el contenido: título y unas filas, para que el clic responda al instante. */
export function EsqueletoPagina({ filas = 6 }: { filas?: number }) {
  return (
    <div role="status" aria-label="Cargando" className="flex flex-col gap-6">
      <Esqueleto className="h-8 w-64" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: filas }, (_, i) => (
          <Esqueleto key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
