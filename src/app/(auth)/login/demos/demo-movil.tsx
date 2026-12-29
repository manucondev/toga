"use client";

import { ChevronLeft, Menu, Search } from "lucide-react";
import { useState } from "react";
import { AnilloTranscurrido, BarraTranscurrido } from "@/components/plazos/transcurrido";
import { NumeroExpediente } from "@/components/numero-expediente";
import { cn } from "@/lib/utils";
import { useReloj } from "./reloj";

const PULSA = 2600; // cuándo se pulsa «Abrir el plazo»
const VUELVE = 7600; // cuándo se vuelve a Hoy
const VUELTA = 9400;

/**
 * Demo de la portada para «En el móvil»: un teléfono con Hoy (la tarjeta naranja de lo primero que vence) que abre
 * el plazo en la ficha del expediente y vuelve. Las piezas son las de la app (el anillo y la barra de lo
 * consumido, el número de expediente); se puede pulsar «Abrir el plazo» y la flecha de volver.
 */
export function DemoMovil({ enMarcha = true }: { enMarcha?: boolean }) {
  const { ref, t, reiniciar } = useReloj<HTMLDivElement>(enMarcha);
  const [manual, setManual] = useState<"hoy" | "ficha" | null>(null);
  const local = Number.isFinite(t) ? t % VUELTA : PULSA + 1;
  const automatico = local >= PULSA && local < VUELVE ? "ficha" : "hoy";
  const pantalla = manual ?? automatico;
  const pulsando = manual === null && local >= PULSA - 260 && local < PULSA;

  const ir = (p: "hoy" | "ficha") => {
    setManual(p);
    reiniciar();
  };

  return (
    <div
      ref={ref}
      className="relative mx-auto w-[300px] overflow-hidden rounded-t-[44px] bg-[#f6f3ee] p-[10px] pb-0 shadow-[0_0_0_1px_var(--separador),0_24px_60px_-20px_rgb(60_30_10/0.35)]"
    >
      <div className="relative h-[400px] overflow-hidden rounded-t-[36px] bg-[var(--fondo-liso)]">
        <div className="flex items-center gap-3 px-5 pt-5 pb-3">
          <Menu aria-hidden className="size-5" />
          <span className="text-[16px] font-semibold tracking-[-0.02em]">Toga</span>
          <span className="ml-auto flex h-8 items-center gap-1.5 rounded-full bg-velo/[0.06] px-3 text-[12px] text-segunda">
            <Search aria-hidden className="size-3.5" />
            Buscar
          </span>
        </div>

        {/* Hoy y la ficha, una al lado de la otra; se desliza la tira entera, como al navegar en el móvil. */}
        <div
          className="flex w-[200%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: pantalla === "ficha" ? "translateX(-50%)" : "translateX(0)" }}
        >
          <section
            aria-hidden={pantalla !== "hoy"}
            className={cn("w-1/2 px-4 transition-opacity duration-500", pantalla === "hoy" ? "opacity-100" : "opacity-40")}
          >
            <p className="px-1 text-[26px] leading-none font-medium tracking-[-0.035em]">Hoy</p>
            <p className="mt-1.5 px-1 text-[12px] text-segunda">Buenos días, Ana. Es martes, 29 de diciembre.</p>
            <div className="acento mt-4 rounded-[22px] p-4">
              <div className="flex items-center gap-3">
                <p className="min-w-0 flex-1 text-[18px] leading-[1.1] font-semibold tracking-[-0.02em]">Alegaciones a la propuesta de sanción</p>
                <AnilloTranscurrido fraccion={0.32} className="size-[54px] text-white" />
              </div>
              <p className="mt-2 text-[11.5px] leading-snug text-white">Vence en 13 días, expediente 2025/0003. Lo lleva Javier Morales.</p>
              <button
                type="button"
                tabIndex={pantalla === "hoy" ? 0 : -1}
                onClick={() => ir("ficha")}
                className={cn(
                  "mt-3 inline-flex h-8 items-center rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#1a1613] transition-transform duration-200",
                  pulsando ? "scale-[0.94]" : "scale-100 active:scale-[0.96]",
                )}
              >
                Abrir el plazo
              </button>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-[18px] bg-bloque px-4 py-3">
              <span className="cifras w-10 text-[12px] font-semibold text-muted-foreground">09:30</span>
              <span aria-hidden className="h-7 w-[3px] rounded-full bg-acento" />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[12.5px] font-semibold">Vista de conciliación</span>
                <span className="block truncate text-[11.5px] text-muted-foreground">Juzgado de lo Social nº 1</span>
              </span>
            </div>
          </section>

          <section
            aria-hidden={pantalla !== "ficha"}
            className={cn("w-1/2 px-4 transition-opacity duration-500", pantalla === "ficha" ? "opacity-100" : "opacity-40")}
          >
            <button
              type="button"
              tabIndex={pantalla === "ficha" ? 0 : -1}
              onClick={() => ir("hoy")}
              className="-ml-1 flex items-center gap-0.5 text-[12.5px] font-medium text-acento-hondo"
            >
              <ChevronLeft aria-hidden className="size-4" />
              Hoy
            </button>
            <p className="mt-2 text-[12px]">
              <NumeroExpediente numero="2025/0003" />
            </p>
            <p className="mt-1 text-[19px] leading-[1.12] font-medium tracking-[-0.03em]">Recurso contra sanción de tráfico de vehículo de empresa</p>
            <div className="mt-3 flex gap-1 rounded-full bg-velo/[0.06] p-[3px] text-[11.5px] font-medium">
              <span className="rounded-full px-2.5 py-1 text-segunda">Resumen</span>
              <span className="rounded-full bg-white px-2.5 py-1 shadow-[0_1px_2px_rgb(0_0_0/0.1)]">Plazos</span>
              <span className="rounded-full px-2.5 py-1 text-segunda">Documentos</span>
            </div>
            <div className="mt-3 flex flex-col gap-2.5 rounded-[18px] bg-bloque p-4">
              <p className="text-[13px] leading-tight font-semibold">Alegaciones a la propuesta de sanción</p>
              <p className="text-[11.5px] text-segunda">Vence el lunes 11 de enero. Lo lleva Javier Morales.</p>
              <BarraTranscurrido fraccion={0.32} urgente={false} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
