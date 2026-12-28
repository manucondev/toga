"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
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
  const deLaUrl = PESTANAS.find((p) => p === tab) ?? (tab === null ? "resumen" : inicial);
  // El clic cambia la pestaña al momento; la URL (que Next actualiza en una transición) solo manda cuando cambia
  // por otra vía, como al volver atrás.
  const [valor, setValor] = useState<string>(deLaUrl);
  const [ultimaUrl, setUltimaUrl] = useState(deLaUrl);
  if (deLaUrl !== ultimaUrl) {
    setUltimaUrl(deLaUrl);
    setValor(deLaUrl);
  }
  return (
    <Tabs
      value={valor}
      onValueChange={(nuevo) => {
        setValor(nuevo);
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
