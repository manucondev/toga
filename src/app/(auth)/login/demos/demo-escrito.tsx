"use client";

import { Check, FileText } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useReloj } from "./reloj";

const DATOS = [
  { clave: "Juzgado", valor: "Juzgado de lo Social nº 1 de Sevilla" },
  { clave: "Partes", valor: "Rafael Jiménez Soto contra Hostelería Giralda Grupo, S.A." },
  { clave: "Plazo", valor: "Recurso de suplicación, 5 días hábiles. Vence el 3 sep." },
];
const LEE = 1700; // lo que tarda en «leer»
const APARECE = 380; // entre un dato propuesto y el siguiente
const ACEPTA = 2900; // cuándo empieza a aceptar sola, si nadie pulsa
const ENTRE = 700;
const VUELTA = 9600;

/**
 * Demo de la portada: sube un escrito, Toga lo lee y propone tres datos para la ficha, y no guarda ninguno hasta
 * que se acepta. Si nadie pulsa, los acepta ella uno a uno; cada «Aceptar» se puede pulsar.
 */
export function DemoEscrito({ enMarcha = true }: { enMarcha?: boolean }) {
  const { ref, t, reiniciar } = useReloj<HTMLDivElement>(enMarcha);
  const [pulsados, setPulsados] = useState<Set<number>>(new Set());
  const local = Number.isFinite(t) ? t % VUELTA : VUELTA - 1;
  // Al dar la vuelta, se olvida lo pulsado en la anterior.
  const vuelta = Number.isFinite(t) ? Math.floor(t / VUELTA) : 0;
  const [ultimaVuelta, setUltimaVuelta] = useState(0);
  if (vuelta !== ultimaVuelta) {
    setUltimaVuelta(vuelta);
    setPulsados(new Set());
  }
  const leyendo = local < LEE;
  const aceptado = (i: number) => pulsados.has(i) || local >= LEE + ACEPTA + i * ENTRE;
  const todos = DATOS.every((_, i) => aceptado(i));

  return (
    <div ref={ref} className="flex flex-col gap-3 p-5 text-left">
      <div className="flex items-center gap-3 rounded-2xl bg-velo/[0.05] px-3 py-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-segunda shadow-[0_1px_2px_rgb(0_0_0/0.08)]">
          <FileText aria-hidden className="size-4" />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[13px] font-semibold">Sentencia despido 156-2026.pdf</span>
          <span className={cn("block text-[12px] text-muted-foreground", leyendo && "t-shimmer")}>
            {leyendo ? "Leyendo…" : "Leído, falta que lo revises"}
          </span>
        </span>
      </div>

      <p className={cn("text-[13px] font-semibold transition-opacity duration-500", leyendo ? "opacity-0" : "opacity-100")}>Propuesta de la IA</p>
      <ul className="flex flex-col gap-2">
        {DATOS.map((d, i) => {
          const visto = !leyendo && local >= LEE + i * APARECE;
          const hecho = aceptado(i);
          return (
            <li
              key={d.clave}
              className={cn(
                "flex items-center gap-3 rounded-2xl bg-bloque-hondo/60 px-3 py-2.5 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                visto ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
              )}
            >
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[12px] text-muted-foreground">{d.clave}</span>
                <span className="block text-[13px] font-medium">{d.valor}</span>
              </span>
              <button
                type="button"
                tabIndex={visto ? 0 : -1}
                onClick={() => setPulsados(new Set(pulsados).add(i))}
                disabled={hecho}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-[12.5px] font-semibold transition-[background-color,color,transform] duration-300 active:scale-[0.96]",
                  hecho ? "bg-transparent text-segunda" : "boton-tinta",
                )}
              >
                {hecho ? (
                  <>
                    <Check aria-hidden className="size-3.5" />
                    Aceptado
                  </>
                ) : (
                  "Aceptar"
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <p
        className={cn(
          "flex items-center justify-between text-[12.5px] text-segunda transition-opacity duration-500",
          todos ? "opacity-100" : "opacity-0",
        )}
      >
        Guardado en «Despido disciplinario».
        <button
          type="button"
          onClick={() => {
            setPulsados(new Set());
            reiniciar();
          }}
          className="font-medium text-acento-hondo hover:underline"
        >
          Otra vez
        </button>
      </p>
    </div>
  );
}
