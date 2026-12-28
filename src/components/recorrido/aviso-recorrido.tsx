"use client";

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
    <aside aria-label="Recorrido de 2 minutos" className="t-aviso rounded-2xl bg-bloque px-[18px] py-4 text-[13.5px]">
      <div className="mb-1.5 flex items-baseline">
        <h2 className="text-[17px]">Recorrido de 2 minutos</h2>
        <button type="button" onClick={cerrar} aria-label="Cerrar el recorrido" className="ml-auto rounded-full px-2 text-[13px] text-muted-foreground hover:text-foreground">
          Cerrar
        </button>
      </div>
      <ol className="flex flex-col gap-2 [&>li]:ml-4 [&>li]:list-decimal [&>li]:pl-1 marker:text-tercera">
        <li>Pulsa <kbd className="font-sans font-medium">Ctrl K</kbd>, busca «Jiménez» y abre su expediente de despido.</li>
        <li>En <b className="font-medium">Documentos</b>, abre uno: la IA ya lo ha leído y propone datos que aceptas o descartas.</li>
        <li>En <b className="font-medium">Plazos y tareas</b>, calcula un plazo y despliega «Cómo se ha calculado».</li>
        <li>
          Pregunta al <Link href="/asistente" className="text-naranja hover:underline">asistente</Link> qué vence esta semana: lo que proponga solo se guarda si lo confirmas.
        </li>
      </ol>
    </aside>
  );
}
