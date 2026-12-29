"use client";

import { Check } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

/**
 * Avisos flotantes tras guardar o copiar (B12): «Plazo guardado · vence el…», «Tarea añadida», «Copiado». Sin
 * librería: una lista en memoria del navegador que se vacía sola a los 4 s. Región `status` (aria-live polite):
 * el lector de pantalla lo lee sin interrumpir. Los errores siguen en línea, junto al campo.
 */
type Aviso = { id: number; texto: string };

let avisos: Aviso[] = [];
let siguiente = 1;
const oyentes = new Set<() => void>();
const emitir = () => oyentes.forEach((o) => o());

export function avisar(texto: string, ms = 4000): void {
  const id = siguiente++;
  avisos = [...avisos.slice(-2), { id, texto }];
  emitir();
  setTimeout(() => {
    avisos = avisos.filter((a) => a.id !== id);
    emitir();
  }, ms);
}

function suscribir(o: () => void) {
  oyentes.add(o);
  return () => void oyentes.delete(o);
}

/** Avisa cuando una Server Action de formulario devuelve `ok` (cada envío devuelve un estado nuevo). */
export function useAvisoAlGuardar(estado: { ok?: boolean; mensaje?: string }, texto: string): void {
  useEffect(() => {
    if (estado.ok) avisar(estado.mensaje ?? texto);
  }, [estado, texto]);
}

export function Avisos() {
  const lista = useSyncExternalStore(suscribir, () => avisos, () => avisos);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4" data-testid="avisos">
      {lista.map((a) => (
        <p key={a.id} className="t-aviso flex max-w-md items-center gap-2 rounded-full border border-separador bg-popover px-4 py-2.5 text-sm text-popover-foreground shadow-[0_12px_32px_-12px_rgb(0_0_0/0.6)]">
          <Check className="size-4 shrink-0 text-[var(--verde-ok)]" aria-hidden />
          {a.texto}
        </p>
      ))}
    </div>
  );
}
