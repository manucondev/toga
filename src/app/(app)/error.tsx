"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/** Error inesperado en una pantalla de la app (V-10): en español, con el menú y con «Reintentar». */
export default function ErrorApp({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <section className="flex flex-col items-start gap-3 py-16" role="alert" data-testid="error-app">
      <h1 className="text-[30px] leading-[1.15]">Algo ha fallado</h1>
      <p className="max-w-prose text-muted-foreground">
        No hemos podido cargar esta pantalla. No se ha perdido nada de lo que ya estaba guardado. Prueba otra vez y, si
        sigue fallando, vuelve dentro de un rato.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={() => retry()}>Reintentar</Button>
        <Button asChild variant="outline"><Link href="/">Volver a Hoy</Link></Button>
      </div>
    </section>
  );
}
