import { cn } from "@/lib/utils";

// Tres neutros cálidos de la paleta: distinguen a las personas sin competir con el naranja ni con el rojo.
const TONOS = ["bg-pizarra", "bg-[#6f6a62]", "bg-[#7a746b]"]; // el blanco, a 4,6:1 sobre el más claro

export function iniciales(nombre: string) {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p.charAt(0)).join("").toUpperCase();
}

/** Las iniciales de una persona en un círculo. El tono sale del nombre, así que cada persona tiene siempre el mismo. */
export function Iniciales({ nombre, className }: { nombre: string; className?: string }) {
  const tono = TONOS[[...nombre].reduce((s, c) => s + c.charCodeAt(0), 0) % TONOS.length];
  return (
    <span
      title={nombre}
      className={cn("inline-grid size-7 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold text-white", tono, className)}
    >
      <span aria-hidden>{iniciales(nombre)}</span>
      <span className="sr-only">{nombre}</span>
    </span>
  );
}
