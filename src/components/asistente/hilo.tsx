"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Zona del hilo de mensajes, que se desplaza por dentro, como en cualquier chat: al abrir la conversación y cada
 * vez que llega un mensaje nuevo baja al final. `cuantos` es el número de mensajes que hay.
 */
export function Hilo({ cuantos, children }: { cuantos: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [cuantos]);
  return (
    <div ref={ref} className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 [scrollbar-gutter:stable]">
      {children}
    </div>
  );
}
