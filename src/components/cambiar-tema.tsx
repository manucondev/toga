"use client";

import { Moon, Sun } from "lucide-react";
import { useState } from "react";

export type Tema = "claro" | "oscuro";

/**
 * Botón de modo claro / oscuro, al pie del menú. Cambia la clase .oscuro del contenedor .cristal (globals.css) al
 * momento y guarda la elección en la cookie «toga-tema», que leen el layout de la app y la portada para pintar ya
 * el tema correcto desde el servidor, sin parpadeo.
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
      onClick={() => {
        document.querySelectorAll(".cristal").forEach((el) => el.classList.toggle("oscuro", otro === "oscuro"));
        document.cookie = `toga-tema=${otro}; path=/; max-age=31536000; samesite=lax`;
        setTema(otro);
      }}
    >
      {tema === "oscuro" ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
    </button>
  );
}
