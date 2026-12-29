"use client";

import { usePathname } from "next/navigation";
import { PaletaBusqueda } from "@/components/busqueda/paleta";
import { cn } from "@/lib/utils";

/** Pantallas donde se busca para empezar: ahí se ve la caja. En el resto, `Ctrl K` sigue abriendo la búsqueda. */
const CON_BUSCADOR = new Set(["/", "/expedientes", "/clientes"]);

/**
 * Cabecera del panel. En el móvil siempre está (lleva el menú y la búsqueda); en escritorio solo donde se busca
 * para empezar, sin caja: la píldora de búsqueda sobre el fondo, alineada con el contenido. En las demás pantallas
 * deja un margen en su lugar.
 */
export function Cabecera({ children }: { children: React.ReactNode }) {
  const conBuscador = CON_BUSCADOR.has(usePathname());
  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-30 flex h-14 items-center gap-3 bg-[color-mix(in_srgb,var(--fondo-liso)_94%,transparent)] px-4 md:static md:mx-auto md:h-11 md:w-full md:max-w-6xl md:bg-transparent md:px-8",
          !conBuscador && "md:hidden",
        )}
      >
        {children}
        <PaletaBusqueda />
      </header>
      {!conBuscador && <div aria-hidden className="hidden h-6 md:block" />}
    </>
  );
}
