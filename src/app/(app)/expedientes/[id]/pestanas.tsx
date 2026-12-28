"use client";

import { useSearchParams } from "next/navigation";
import { Tabs } from "@/components/ui/tabs";
import { PESTANAS, type Pestana } from "./pestanas-lista";

/**
 * Las pestañas de la ficha van en la URL (?tab=, B15): un enlace puede abrir «Plazos y tareas» y, al volver atrás
 * desde otra pantalla, se vuelve a la pestaña en la que estabas. La pestaña sale de la URL (también al restaurar
 * la página desde la caché del router) y se cambia con replaceState: no llena el historial ni pide la página al
 * servidor.
 */
export function PestanasFicha({ inicial, children }: { inicial: Pestana; children: React.ReactNode }) {
  const tab = useSearchParams().get("tab");
  const valor = PESTANAS.find((p) => p === tab) ?? (tab === null ? "resumen" : inicial);
  return (
    <Tabs
      value={valor}
      onValueChange={(nuevo) => {
        const params = new URLSearchParams(window.location.search);
        if (nuevo === "resumen") params.delete("tab");
        else params.set("tab", nuevo);
        const q = params.toString();
        window.history.replaceState(null, "", `${window.location.pathname}${q ? `?${q}` : ""}`);
      }}
    >
      {children}
    </Tabs>
  );
}
