"use client";

import { useEffect } from "react";

/**
 * Al volver atrás o adelante con el navegador, la pantalla ya se había visto: se marca `html[data-atras]` durante
 * la navegación para que ni la página ni sus tarjetas vuelvan a entrar (globals.css, `.t-entra`).
 */
export function MarcaAtras() {
  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const alVolver = () => {
      document.documentElement.dataset.atras = "";
      clearTimeout(reloj);
      reloj = setTimeout(() => delete document.documentElement.dataset.atras, 800);
    };
    window.addEventListener("popstate", alVolver);
    return () => {
      window.removeEventListener("popstate", alVolver);
      clearTimeout(reloj);
    };
  }, []);
  return null;
}
