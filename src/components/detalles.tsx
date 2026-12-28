import { Info } from "lucide-react";
import { cn } from "cn";

/**
 * Un aviso que no puede faltar (dónde va el audio, qué llega a la IA sin seudonimizar, que la IA solo propone) en
 * una sola línea, con el resto a un clic. En la app no hay párrafos que expliquen cómo se usa: eso lo cuenta la
 * interfaz o el vídeo.
 */
export function Detalles({ linea, children, className, ...resto }: { linea: React.ReactNode; children: React.ReactNode; className?: string } & React.ComponentProps<"details">) {
  return (
    <details className={cn("group text-xs leading-snug text-muted-foreground", className)} {...resto}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 hover:text-foreground [&::-webkit-details-marker]:hidden">
        <Info aria-hidden className="size-3.5 shrink-0" />
        <span>{linea}</span>
      </summary>
      <div className="mt-2 rounded-xl bg-bloque px-3 py-2.5 text-left">{children}</div>
    </details>
  );
}
