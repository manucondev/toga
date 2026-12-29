"use client";

import { useSyncExternalStore } from "react";

const sinSuscripcion = () => () => {};

/**
 * Pista del formato de una fecha u hora (B1). El campo nativo sigue el idioma del navegador: en español ya pone
 * «dd/mm/aaaa» y 24 h; con el navegador en otro idioma saldría «mm/dd/yyyy» y «AM/PM», y entonces se avisa.
 */
export function PistaFormato({ formato }: { formato: "fecha" | "hora" }) {
  const otroIdioma = useSyncExternalStore(
    sinSuscripcion,
    () => !navigator.language.toLowerCase().startsWith("es"),
    () => false,
  );
  if (!otroIdioma) return null;
  return <span className="text-xs text-muted-foreground">{formato === "fecha" ? "dd/mm/aaaa" : "24 h"}</span>;
}
