"use client";

import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { flushSync } from "react-dom";

export type Tema = "claro" | "oscuro";

/**
 * Botón de modo claro / oscuro, al pie del menú. Cambia la clase .oscuro del contenedor .cristal (globals.css) al
 * momento y guarda la elección en la cookie «toga-tema», que leen el layout de la app y la portada para pintar ya
 * el tema correcto desde el servidor, sin parpadeo.
 *
 * El cambio se ve como un círculo que sale del botón y se va comiendo el color viejo (view transition sobre la raíz,
 * con clip-path). Sin soporte de view transitions o con «reducir movimiento», cambia al momento.
 */
export function CambiarTema({ inicial }: { inicial: Tema }) {
  const [tema, setTema] = useState<Tema>(inicial);
  const otro: Tema = tema === "oscuro" ? "claro" : "oscuro";
  return (
    <button
      type="button"
      aria-label={otro === "claro" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={otro === "claro" ? "Modo claro" : "Modo oscuro"}
      data-testid="cambiar-tema"
      className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-velo/[0.08] hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      onClick={(e) => {
        const aplicar = () => {
          document.querySelectorAll(".cristal").forEach((el) => el.classList.toggle("oscuro", otro === "oscuro"));
          document.cookie = `toga-tema=${otro}; path=/; max-age=31536000; samesite=lax`;
          setTema(otro);
        };
        const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (quieto || !document.startViewTransition) return aplicar();
        const caja = e.currentTarget.getBoundingClientRect();
        const x = caja.left + caja.width / 2;
        const y = caja.top + caja.height / 2;
        const radio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        const raiz = document.documentElement;
        raiz.dataset.temaCambia = "";
        const transicion = document.startViewTransition(() => flushSync(aplicar));
        transicion.ready.then(() => {
          raiz.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radio}px at ${x}px ${y}px)`] },
            { duration: 650, easing: "cubic-bezier(0.32, 0.72, 0, 1)", pseudoElement: "::view-transition-new(root)" },
          );
        });
        transicion.finished.finally(() => delete raiz.dataset.temaCambia);
      }}
    >
      {tema === "oscuro" ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
    </button>
  );
}
