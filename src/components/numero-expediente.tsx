import { cn } from "@/lib/utils";

/**
 * Número de expediente a dos tonos: el año en gris y el correlativo en tinta («2026/0017»), que es lo que se lee
 * de un vistazo. Si el número no tiene la forma año/correlativo, se muestra tal cual.
 */
export function NumeroExpediente({ numero, className }: { numero: string; className?: string }) {
  const partes = /^(\d{4}\/)(.+)$/.exec(numero);
  return (
    <span className={cn("font-mono text-[0.9em] tracking-normal whitespace-nowrap text-tercera", className)}>
      {partes ? (
        <>
          {partes[1]}
          <span className="font-medium text-foreground">{partes[2]}</span>
        </>
      ) : (
        numero
      )}
    </span>
  );
}
