"use client";

import { useEffect } from "react";

/**
 * Marca con data-visto cada .t-revela de la página cuando entra en pantalla, una sola vez; el CSS (globals.css,
 * «Portada») lo hace subir y enfocarse. Pone html[data-revela] para que lo que aún no se ha visto se oculte solo
 * cuando hay JavaScript: sin él, o si algo falla, todo queda visible.
 */
export function RevelaAlEntrar() {
  useEffect(() => {
    const raiz = document.documentElement;
    const bloques = Array.from(document.querySelectorAll<HTMLElement>(".t-revela:not([data-visto])"));
    if (!("IntersectionObserver" in window) || bloques.length === 0) return;
    // Lo que ya está a la vista al cargar no se esconde para volver a salir.
    const alto = window.innerHeight;
    for (const b of bloques) if (b.getBoundingClientRect().top < alto * 0.92) b.dataset.visto = "";
    raiz.dataset.revela = "";
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.visto = "";
          observador.unobserve(e.target);
        }
      },
      // Hacia arriba la zona no tiene fin: lo que un scroll rápido salta sin llegar a cruzar la pantalla también
      // cuenta como visto, y no se queda escondido al volver.
      { rootMargin: "100000px 0px -12% 0px", threshold: 0 },
    );
    for (const b of bloques) if (!("visto" in b.dataset)) observador.observe(b);
    return () => {
      observador.disconnect();
      delete raiz.dataset.revela;
    };
  }, []);
  return null;
}
