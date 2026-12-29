"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { useReloj } from "./reloj";

/** La semana del 28 de diciembre con citas de los datos de demostración. */
const DIAS = [
  { n: 28, l: "L", nombre: "Lunes", citas: [{ h: "10:00", t: "Reunión con Talleres Hermanos Ortiz", d: "En el despacho", senal: false }] },
  {
    n: 29,
    l: "M",
    nombre: "Martes",
    citas: [
      { h: "09:30", t: "Vista de conciliación", d: "Juzgado de lo Social nº 1", senal: true },
      { h: "13:00", t: "Llamada a Rocío Castillo", d: "Reclamación de salarios", senal: false },
    ],
  },
  { n: 30, l: "X", nombre: "Miércoles", citas: [{ h: "11:15", t: "Juicio por despido", d: "Juzgado de lo Social nº 3", senal: true }] },
  { n: 31, l: "J", nombre: "Jueves", citas: [] },
  { n: 1, l: "V", nombre: "Viernes", citas: [] },
  { n: 2, l: "S", nombre: "Sábado", citas: [] },
  { n: 3, l: "D", nombre: "Domingo", citas: [] },
];
const CON_CITAS = [0, 1, 2];
const PASO = 2600;

/**
 * Demo de la portada: la tarjeta de la semana de Hoy. El día marcado va pasando por los que tienen algo y debajo
 * cambian sus citas; al pulsar un día se queda en él.
 */
export function DemoSemana({ enMarcha = true }: { enMarcha?: boolean }) {
  const { ref, t } = useReloj<HTMLDivElement>(enMarcha);
  const [elegido, setElegido] = useState<number | null>(null);
  const actual = elegido ?? (Number.isFinite(t) ? CON_CITAS[Math.floor(t / PASO) % CON_CITAS.length] : 1);
  const dia = DIAS[actual];

  return (
    <div ref={ref} className="flex flex-col p-5 text-left">
      <div className="flex items-start gap-3">
        <span key={dia.n} className="cifra-grande demo-cambia text-[40px] text-acento-hondo">
          {dia.n}
        </span>
        <span className="min-w-0 pt-1 leading-tight">
          <span className="block text-[15px] font-semibold">{dia.nombre}</span>
          <span className="block text-[12.5px] text-muted-foreground">{dia.n > 20 ? "diciembre" : "enero"}</span>
        </span>
      </div>
      <ol aria-label="Semana del 28 de diciembre" className="relative mt-4 grid grid-cols-7 gap-1 text-center">
        {/* La píldora naranja se desliza de un día a otro en vez de saltar. */}
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 rounded-xl bg-acento transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: "calc((100% - 1.5rem) / 7)", transform: `translateX(calc(${actual} * (100% + 0.25rem)))` }}
        />
        {DIAS.map((d, i) => (
          <li key={d.n} className="relative">
            <button
              type="button"
              onClick={() => setElegido(i)}
              aria-pressed={i === actual}
              className="flex w-full flex-col items-center rounded-xl py-1.5 transition-colors duration-300"
            >
              <span className={cn("text-[10.5px] font-medium transition-colors duration-300", i === actual ? "text-white" : "text-muted-foreground")}>
                {d.l}
              </span>
              <span className={cn("cifras text-[14px] font-semibold transition-colors duration-300", i === actual && "text-white")}>{d.n}</span>
              <span
                aria-hidden
                className={cn("mt-0.5 size-1 rounded-full", d.citas.length ? (i === actual ? "bg-white" : "bg-acento") : "bg-transparent")}
              />
            </button>
          </li>
        ))}
      </ol>
      <ul key={dia.n} className="mt-3 flex min-h-[118px] flex-col divide-y divide-separador border-t border-separador">
        {dia.citas.length === 0 ? (
          <li className="demo-cambia py-3 text-[13px] text-muted-foreground">Sin citas ni señalamientos.</li>
        ) : (
          dia.citas.map((c, i) => (
            <li key={c.t} className="demo-cambia flex items-center gap-3 py-2.5" style={{ "--i": i } as React.CSSProperties}>
              <span className="cifras w-11 shrink-0 text-[12.5px] font-semibold text-muted-foreground">{c.h}</span>
              <span aria-hidden className={cn("h-8 w-[3px] shrink-0 rounded-full", c.senal ? "bg-acento" : "bg-velo/30")} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-[13px] font-semibold">{c.t}</span>
                <span className="block truncate text-[12px] text-muted-foreground">{c.d}</span>
              </span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
