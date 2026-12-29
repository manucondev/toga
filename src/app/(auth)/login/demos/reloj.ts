"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * El reloj de las demos de la portada. Cuenta milisegundos mientras la demo está en pantalla y la pestaña a la
 * vista; fuera de ella se para y no gasta nada. Con «reducir movimiento» no corre: cada demo enseña su estado final.
 * Con `enMarcha` a false (una carta de detrás en la baraja) también se para. `reiniciar()` vuelve a empezar (al elegir otra opción o pulsar «Otra vez»).
 */
export function useReloj<T extends HTMLElement>(enMarcha = true): { ref: RefObject<T | null>; t: number; quieto: boolean; reiniciar: () => void } {
  const ref = useRef<T | null>(null);
  const [t, setT] = useState(0);
  const [visible, setVisible] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const base = useRef(0);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cambia = () => setQuieto(mq.matches);
    cambia();
    mq.addEventListener("change", cambia);
    return () => mq.removeEventListener("change", cambia);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    o.observe(el);
    return () => o.disconnect();
  }, []);

  useEffect(() => {
    // Parada (detrás en la baraja), la carta enseña cómo acaba. La baraja la monta de nuevo al pasar delante, así
    // que empieza desde el principio.
    if (!visible || quieto || !enMarcha) return;
    let marco = 0;
    let previo = performance.now();
    const paso = (ahora: number) => {
      // Si la pestaña estuvo oculta, el reloj no salta hacia delante: sigue donde se quedó.
      const dt = Math.min(ahora - previo, 100);
      previo = ahora;
      const antes = base.current;
      base.current += dt;
      // Cada 50 ms basta: las transiciones CSS rellenan lo de en medio.
      if (Math.floor(antes / 50) !== Math.floor(base.current / 50)) setT(base.current);
      marco = requestAnimationFrame(paso);
    };
    marco = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(marco);
  }, [visible, quieto, enMarcha]);

  const reiniciar = () => {
    base.current = 0;
    setT(0);
  };
  return { ref, t: quieto || !enMarcha ? Number.POSITIVE_INFINITY : t, quieto, reiniciar };
}
