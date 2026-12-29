"use client";

import { useMemo, useState } from "react";
import { calcularPlazo } from "@/lib/plazos/calcular";
import { FESTIVOS_SEVILLA } from "@/lib/plazos/festivos-sevilla";
import { cn } from "@/lib/utils";
import { useReloj } from "./reloj";

const NOTIFICACION = "2026-07-29"; // miércoles; el caso de src/lib/plazos/calcular.test.ts («social_ordinario_agosto_inhabil»)
const DURACIONES = [5, 10, 15] as const;
const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const POR_DIA = 230; // ms entre un día contado y el siguiente
const ESPERA = 3600; // lo que se queda a la vista el resultado antes de pasar a la siguiente duración

type Ficha = { tipo: "cuenta"; fecha: string; n: number } | { tipo: "fuera"; desde: string; hasta: string; motivo: string; dias: number };

const fecha = (iso: string) => new Date(`${iso}T12:00:00Z`);
const corta = (iso: string) => `${fecha(iso).getUTCDate()} ${MES[fecha(iso).getUTCMonth()]}`;
const siguiente = (iso: string) => {
  const d = fecha(iso);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const clase = (motivo: string) => (motivo === "sábado" || motivo === "domingo" ? "fin de semana" : motivo.startsWith("festivo") ? "festivo" : motivo);

/** Los días desde el siguiente a la notificación hasta el vencimiento: los que cuentan, numerados, y los que no, agrupados. */
function fichas(duracion: number) {
  const r = calcularPlazo({ jurisdiccion: "social", fechaNotificacion: NOTIFICACION, duracion, unidad: "dias", festivos: FESTIVOS_SEVILLA });
  const fuera = new Map(r.excluidos.map((x) => [x.fecha, clase(x.motivo)]));
  const lista: Ficha[] = [];
  let n = 0;
  for (let d = siguiente(NOTIFICACION); d <= r.vencimiento; d = siguiente(d)) {
    const motivo = fuera.get(d);
    const ultima = lista.at(-1);
    if (!motivo) lista.push({ tipo: "cuenta", fecha: d, n: ++n });
    else if (ultima?.tipo === "fuera" && ultima.motivo === motivo) Object.assign(ultima, { hasta: d, dias: ultima.dias + 1 });
    else lista.push({ tipo: "fuera", desde: d, hasta: d, motivo, dias: 1 });
  }
  return { lista, vencimiento: r.vencimiento, noContados: r.excluidos.length };
}

/**
 * Demo de la portada: un plazo de lo social notificado el 29 de julio, calculado con la misma función que usa la
 * app (calcularPlazo y los festivos de Sevilla). Los días van apareciendo uno a uno, agosto y los fines de semana
 * se apartan, y al final sale el vencimiento. Se puede elegir 5, 10 o 15 días; si nadie toca, va pasando sola.
 */
export function DemoPlazo({ enMarcha = true }: { enMarcha?: boolean }) {
  const { ref, t, quieto, reiniciar } = useReloj<HTMLDivElement>(enMarcha);
  const [elegida, setElegida] = useState<number | null>(null);
  const calculos = useMemo(() => DURACIONES.map((d) => ({ d, ...fichas(d) })), []);

  // Sin elegir nada, las tres duraciones se suceden en bucle; al elegir una, se queda en ella.
  const largo = (c: (typeof calculos)[number]) => c.lista.length * POR_DIA + 500 + ESPERA;
  let indice = 0;
  let local = t;
  if (elegida !== null) {
    indice = DURACIONES.indexOf(elegida as (typeof DURACIONES)[number]);
  } else if (Number.isFinite(t)) {
    const vuelta = calculos.reduce((s, c) => s + largo(c), 0);
    local = t % vuelta;
    while (local >= largo(calculos[indice])) local -= largo(calculos[indice++]);
  }
  const c = calculos[indice];
  const vistas = quieto ? c.lista.length : Math.min(c.lista.length, Math.floor(local / POR_DIA));
  const listo = vistas === c.lista.length && local >= c.lista.length * POR_DIA + 250;
  const v = fecha(c.vencimiento);

  return (
    <div ref={ref} className="flex flex-col gap-4 p-5 text-left sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[16px] leading-tight font-semibold tracking-[-0.015em]">Anuncio del recurso de suplicación</p>
          <p className="mt-1 text-[13px] text-segunda">Social. Notificada el miércoles 29 de julio.</p>
        </div>
        <div role="group" aria-label="Duración del plazo" className="flex rounded-full bg-velo/[0.07] p-[3px]">
          {DURACIONES.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={d === c.d}
              onClick={() => {
                setElegida(d);
                reiniciar();
              }}
              className={cn(
                "h-8 rounded-full px-3 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-300 active:scale-[0.97]",
                d === c.d ? "bg-white text-foreground shadow-[0_1px_3px_rgb(0_0_0/0.12)]" : "text-segunda hover:text-foreground",
              )}
            >
              <span className="cifras">{d}</span> días
            </button>
          ))}
        </div>
      </div>

      <ol aria-hidden className="flex min-h-[112px] flex-wrap content-start gap-1.5">
        {c.lista.map((f, i) =>
          f.tipo === "cuenta" ? (
            <li
              key={`${c.d}-${f.fecha}`}
              className={cn(
                "flex h-[52px] w-[46px] flex-col items-center justify-center rounded-[14px] bg-acento-suave transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                i < vistas ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
                listo && i === c.lista.length - 1 && "bg-acento text-white",
              )}
            >
              <span className="cifras text-[15px] leading-none font-semibold">{f.n}</span>
              <span className={cn("mt-1 text-[10.5px] leading-none", listo && i === c.lista.length - 1 ? "text-white" : "text-segunda")}>
                {corta(f.fecha)}
              </span>
            </li>
          ) : (
            <li
              key={`${c.d}-${f.desde}`}
              className={cn(
                "flex h-[52px] flex-col justify-center rounded-[14px] px-3 shadow-[inset_0_0_0_1px_var(--separador)] transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                i < vistas ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
              )}
            >
              <span className="text-[12px] leading-none font-medium text-segunda first-letter:uppercase">
                {f.motivo === "agosto" ? "agosto" : f.motivo}
              </span>
              <span className="mt-1 text-[10.5px] leading-none text-segunda">no cuenta{f.dias > 2 ? `, ${f.dias} días` : ""}</span>
            </li>
          ),
        )}
      </ol>

      <div className="flex items-end justify-between gap-4 border-t border-separador pt-4">
        <p className={cn("text-[13px] text-segunda transition-opacity duration-500", listo ? "opacity-100" : "opacity-0")}>
          {c.noContados} días no contados. Lo calcula Toga con la regla de lo social.
        </p>
        <p
          className={cn(
            "flex shrink-0 flex-col items-end transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
            listo ? "translate-y-0 opacity-100" : "translate-y-1.5 opacity-0",
          )}
        >
          <span className="text-[12.5px] text-segunda">Vence el {DIA[v.getUTCDay()]}</span>
          <span className="cifra-grande text-[34px] leading-none text-naranja">{corta(c.vencimiento)}</span>
        </p>
      </div>
      <p className="sr-only">
        Ejemplo: un plazo de {c.d} días hábiles de lo social notificado el 29 de julio de 2026 vence el {DIA[v.getUTCDay()]} {corta(c.vencimiento)};
        agosto y los fines de semana no cuentan.
      </p>
    </div>
  );
}
