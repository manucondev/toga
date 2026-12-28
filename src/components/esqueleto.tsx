import { cn } from "@/lib/utils";

/**
 * Bloque de carga. Sin desplazamiento: entra tras 120 ms y late con la opacidad (.t-esqueleto, globals.css).
 * Cada `loading.tsx` copia la forma de su página con estos bloques y pinta tal cual los textos que no dependen de
 * los datos (títulos, etiquetas, cabeceras de tabla, pestañas), para que la carga se parezca a lo que viene.
 */
export function Esqueleto({ className }: { className?: string }) {
  return <div aria-hidden className={cn("t-esqueleto rounded-md bg-[var(--esqueleto)]", className)} />;
}

/** Contenedor común: anuncia la carga a los lectores de pantalla y oculta lo de dentro. */
export function Cargando({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label="Cargando" className={cn("flex flex-col gap-6", className)}>
      <div aria-hidden className="contents">{children}</div>
    </div>
  );
}

/** Una fila de tabla: anchos distintos por columna para que no parezca una rejilla de rectángulos iguales. */
export function FilaEsqueleto({ anchos, i = 0 }: { anchos: string[]; i?: number }) {
  return (
    <div className="flex items-center gap-4 border-b py-3">
      {anchos.map((a, j) => (
        <Esqueleto key={j} className={cn("h-3.5", a, j === 0 && (i % 3 === 1 ? "max-w-[70%]" : i % 3 === 2 ? "max-w-[85%]" : ""))} />
      ))}
    </div>
  );
}

/** Formularios de alta y edición: título y campos con su etiqueta encima. */
export function EsqueletoFormulario({ titulo, campos = 6 }: { titulo: string; campos?: number }) {
  return (
    <Cargando className="max-w-2xl">
      <h1 className="text-[30px] leading-[1.15]">{titulo}</h1>
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        {Array.from({ length: campos }, (_, i) => (
          <div key={i} className={cn("flex flex-col gap-2", i === campos - 1 && "sm:col-span-2")}>
            <Esqueleto className="h-3 w-24" />
            <Esqueleto className={cn("h-9 w-full rounded-lg", i === campos - 1 && "h-20")} />
          </div>
        ))}
      </div>
      <Esqueleto className="h-9 w-28 rounded-full" />
    </Cargando>
  );
}
