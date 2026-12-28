"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const CLAVE = "toga-recorrido-cerrado";
const avisar = new Set<() => void>();

function suscribir(cb: () => void) {
  avisar.add(cb);
  return () => avisar.delete(cb);
}
const cerradoEnNavegador = () => localStorage.getItem(CLAVE) === "1";
// En el servidor no se sabe: no se pinta, y aparece tras hidratar si no se cerró antes.
const cerradoEnServidor = () => true;

/** «Recorrido de 2 minutos» para quien evalúa la demo: los cuatro pasos del README. Se cierra y no vuelve. */
export function AvisoRecorrido() {
  const cerrado = useSyncExternalStore(suscribir, cerradoEnNavegador, cerradoEnServidor);
  if (cerrado) return null;
  const cerrar = () => {
    localStorage.setItem(CLAVE, "1");
    avisar.forEach((cb) => cb());
  };
  return (
    <aside aria-label="Recorrido de 2 minutos" className="t-aviso relative rounded-md border border-linea bg-hoja px-5 py-4 text-sm">
      <button type="button" onClick={cerrar} aria-label="Cerrar el recorrido" className="absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-md text-lapiz hover:bg-muted hover:text-foreground">
        <X className="size-4" aria-hidden />
      </button>
      <h2 className="text-lg">Recorrido de 2 minutos</h2>
      <ol className="mt-2 grid gap-x-6 gap-y-1.5 pr-6 marker:font-heading marker:text-burdeos sm:grid-cols-2 [&>li]:ml-5 [&>li]:list-decimal [&>li]:pl-1">
        <li>Pulsa <kbd className="rounded border px-1 font-mono text-xs">Ctrl K</kbd>, busca «Jiménez» y abre su expediente de despido.</li>
        <li>En <b className="font-medium">Documentos</b>, abre uno: la IA ya lo ha leído y propone datos que aceptas o descartas.</li>
        <li>En <b className="font-medium">Plazos y tareas</b>, calcula un plazo y despliega «Cómo se ha calculado».</li>
        <li>
          Pregunta al <Link href="/asistente" className="underline decoration-linea underline-offset-4 hover:decoration-foreground">asistente</Link> qué vence esta semana: lo que proponga solo se guarda si lo confirmas.
        </li>
      </ol>
    </aside>
  );
}
