"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { DemoEscrito } from "./demo-escrito";
import { DemoPlazo } from "./demo-plazo";
import { DemoSemana } from "./demo-semana";

const CARTAS = [
  { nombre: "La semana", Demo: DemoSemana },
  { nombre: "Un plazo", Demo: DemoPlazo },
  { nombre: "Un escrito", Demo: DemoEscrito },
] as const;
const CENTRO = 1;
const ANCHO = 440;

/**
 * Las tres demos de la portada en una baraja, las tres del mismo tamaño y de cristal. Quieta, el plazo va delante y
 * es el que se mueve; la semana y el escrito asoman detrás, uno a cada lado, a medias. Con ratón, al pasar por
 * encima se abre en abanico y la carta que queda bajo el puntero se acerca, crece y empieza su demo; al salir se
 * vuelve a juntar con el plazo delante. En el móvil (sin ratón) solo está el plazo.
 */
export function Baraja() {
  const caja = useRef<HTMLDivElement>(null);
  const [abierta, setAbierta] = useState(false);
  const [foco, setFoco] = useState(CENTRO);
  const [abertura, setAbertura] = useState(400);
  const [deriva, setDeriva] = useState(0);

  // La carta más cercana al puntero, según dónde está cada una en el abanico; el abanico sigue un poco al puntero.
  const situa = (clientX: number, paso: number) => {
    const r = caja.current!.getBoundingClientRect();
    const dx = clientX - (r.left + r.width / 2);
    setFoco(Math.max(0, Math.min(2, Math.round(dx / paso) + 1)));
    setDeriva(dx * 0.05);
  };
  const entra = (e: React.PointerEvent) => {
    if (!caja.current || !window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 768px)").matches) return;
    const paso = Math.max(160, Math.min(450, (caja.current.getBoundingClientRect().width - ANCHO) / 2));
    setAbertura(paso);
    setAbierta(true);
    situa(e.clientX, paso);
  };
  const mueve = (e: React.PointerEvent) => {
    if (abierta && caja.current) situa(e.clientX, abertura);
  };
  const sale = () => {
    setAbierta(false);
    setDeriva(0);
    setFoco(CENTRO);
  };

  return (
    <div
      ref={caja}
      onPointerEnter={entra}
      onPointerMove={mueve}
      onPointerLeave={sale}
      className="relative h-[436px] w-full"
      style={{ "--ancho": `min(${ANCHO}px, calc(100vw - 2.5rem))` } as React.CSSProperties}
    >
      {CARTAS.map(({ nombre, Demo }, i) => {
        const k = i - CENTRO;
        const delante = i === foco;
        // Quieta, las de detrás asoman algo más de un tercio; abierta, cada una en su sitio del abanico.
        const x = abierta ? k * abertura + deriva : k * 150;
        const y = abierta ? Math.abs(k) * 22 + (delante ? -8 : 0) : Math.abs(k) * 26;
        const giro = abierta ? k * 4 : k * 7;
        const escala = abierta ? (delante ? 1.04 : 0.93) : delante ? 1 : 0.9;
        return (
          <div
            key={nombre}
            role="group"
            aria-roledescription="demo"
            aria-label={nombre}
            inert={!abierta && !delante}
            className={cn(
              "vidrio-demo absolute top-0 h-[410px] overflow-hidden rounded-[26px] transition-[transform,opacity] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              k !== 0 && "max-md:hidden",
            )}
            style={{
              width: "var(--ancho)",
              left: "calc(50% - var(--ancho) / 2)",
              zIndex: delante ? 5 : 3 - Math.abs(k),
              transform: `translate(${x}px, ${y}px) rotate(${giro}deg) scale(${escala})`,
            }}
          >
            <Demo key={delante ? "delante" : "detras"} enMarcha={delante} />
          </div>
        );
      })}
    </div>
  );
}
