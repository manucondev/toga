import { cn } from "@/lib/utils";

/** Bloque de carga. Sin movimiento: entra tras 120 ms y late con la opacidad (.t-esqueleto, globals.css). */
export function Esqueleto({ className }: { className?: string }) {
  return <div aria-hidden className={cn("t-esqueleto rounded-md bg-muted", className)} />;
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
