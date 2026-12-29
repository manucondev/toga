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

const ANCHO = 440;

/**
 * Las tres demos de la portada en una baraja, las tres del mismo tamaño y de cristal. Quieta, la elegida va delante
 * y es la que se mueve; las otras asoman detrás, una a cada lado. Con ratón, al pasar por encima se abre en abanico
 * y la carta que queda bajo el puntero se acerca, crece y se pone en marcha; al salir se vuelve a juntar. Al pulsar
 * una carta, o su nombre debajo, pasa a ser la de delante (en el móvil, la forma de cambiar).
 */
export function Baraja() {
  const caja = useRef<HTMLDivElement>(null);
  const [activa, setActiva] = useState(1);
  const [abierta, setAbierta] = useState(false);
  const [foco, setFoco] = useState(1);
  const [abertura, setAbertura] = useState(360);
  const [deriva, setDeriva] = useState(0);

  const puedeAbrir = () => window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 768px)").matches;

  const entra = () => {
    if (!puedeAbrir() || !caja.current) return;
    const ancho = caja.current.getBoundingClientRect().width;
    setAbertura(Math.max(140, Math.min(430, (ancho - ANCHO) / 2 - 8)));
    setAbierta(true);
  };
  const mueve = (e: React.PointerEvent) => {
    if (!abierta || !caja.current) return;
    const r = caja.current.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    // La carta más cercana al puntero, según dónde está cada una en el abanico.
    setFoco(Math.max(0, Math.min(2, Math.round(dx / abertura) + 1)));
    setDeriva(dx * 0.04);
  };
  const sale = () => {
    setAbierta(false);
    setDeriva(0);
    setFoco(activa);
  };

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <div
        ref={caja}
        onPointerEnter={entra}
        onPointerMove={mueve}
        onPointerLeave={sale}
        className="relative h-[436px] w-full"
        style={{ "--ancho": `min(${ANCHO}px, calc(100vw - 2.5rem))` } as React.CSSProperties}
      >
        {CARTAS.map(({ nombre, Demo }, i) => {
          // Quieta: la activa en medio y delante, las otras detrás a cada lado. Abierta: cada una en su sitio fijo.
          const k = abierta ? i - 1 : ((i - activa + 4) % 3) - 1;
          const delante = abierta ? i === foco : k === 0;
          const x = abierta ? k * abertura + deriva : k * 46;
          const y = abierta ? Math.abs(k) * 22 + (delante ? -6 : 0) : Math.abs(k) * 20;
          const giro = abierta ? k * 4 : k * 6;
          const escala = abierta ? (delante ? 1.03 : 0.93) : delante ? 1 : 0.92;
          return (
            <div
              key={nombre}
              role="group"
              aria-roledescription="demo"
              aria-label={nombre}
              inert={!abierta && !delante}
              onClick={() => {
                if (!delante || abierta) setActiva(i);
                setFoco(i);
              }}
              className={cn(
                "vidrio-demo absolute top-0 h-[410px] overflow-hidden rounded-[26px] transition-[transform,opacity,box-shadow] duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                !delante && "cursor-pointer",
              )}
              style={{
                width: "var(--ancho)",
                left: "calc(50% - var(--ancho) / 2)",
                zIndex: delante ? 5 : 3 - Math.abs(k),
                transform: `translate(${x}px, ${y}px) rotate(${giro}deg) scale(${escala})`,
                opacity: !abierta && !delante ? 0.9 : 1,
              }}
            >
              <Demo key={delante ? "delante" : "detras"} enMarcha={delante} />
            </div>
          );
        })}
      </div>

      <div role="group" aria-label="Qué demo ver" className="vidrio-fino flex rounded-full p-1">
        {CARTAS.map(({ nombre }, i) => (
          <button
            key={nombre}
            type="button"
            aria-pressed={i === activa}
            onClick={() => {
              setActiva(i);
              setFoco(i);
            }}
            className={cn(
              "h-8 rounded-full px-3.5 text-[13px] font-medium transition-[background-color,color] duration-300 active:scale-[0.97]",
              i === activa ? "boton-tinta" : "text-segunda hover:text-foreground",
            )}
          >
            {nombre}
          </button>
        ))}
      </div>
    </div>
  );
}
