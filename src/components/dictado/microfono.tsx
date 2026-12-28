"use client";

import { Mic, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Botón del micro: icono micro ↔ parar («icon swap») y anillo que late mientras graba (`.t-grabando`). */
export function BotonMicro({ grabando, onClick, disabled, className }: { grabando: boolean; onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={grabando}
      aria-label={grabando ? "Parar el dictado" : "Dictar con el micrófono"}
      data-grabando={grabando || undefined}
      data-testid="boton-micro"
      className={cn(
        "t-grabando grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-200 active:scale-95 disabled:opacity-50",
        grabando ? "bg-naranja text-white" : "bg-bloque-hondo text-foreground hover:bg-input",
        className,
      )}
    >
      <span className="t-icon-swap" data-state={grabando ? "b" : "a"} aria-hidden>
        <span className="t-icon grid place-items-center" data-icon="a"><Mic className="size-[18px]" strokeWidth={2.1} /></span>
        <span className="t-icon grid place-items-center" data-icon="b"><Square className="size-[13px] fill-current" strokeWidth={0} /></span>
      </span>
    </button>
  );
}

/**
 * Lo que se está oyendo, palabra a palabra («streaming text»). Es provisional: cuando el navegador lo da por
 * bueno pasa al cuadro de texto, donde se puede corregir antes de enviar.
 */
export function TranscripcionEnVivo({ texto }: { texto: string }) {
  const palabras = texto ? texto.split(/\s+/) : [];
  const [vistas, setVistas] = useState(0);
  useEffect(() => {
    if (palabras.length <= vistas) {
      if (palabras.length < vistas) queueMicrotask(() => setVistas(palabras.length));
      return;
    }
    const id = requestAnimationFrame(() => setVistas(palabras.length));
    return () => cancelAnimationFrame(id);
  }, [palabras.length, vistas]);
  if (!palabras.length) return null;
  return (
    <p className="text-[15px] leading-relaxed text-muted-foreground italic" data-testid="transcripcion-en-vivo">
      {palabras.map((p, i) => (
        // Las palabras llegan ya de una en una al hablar: basta con que cada nueva se resuelva al pintarse.
        <span key={i} className={cn("t-stream-w", i < vistas && "is-in")}>
          {p}{" "}
        </span>
      ))}
    </p>
  );
}

/** Lo que pasa con la voz, dicho junto al micro (CA-6.36). */
export function AvisoVoz({ local }: { local: boolean }) {
  return (
    <p className="text-xs leading-snug text-muted-foreground" data-testid="aviso-voz">
      {local
        ? "Tu navegador transcribe la voz en el propio dispositivo. A Toga solo llega el texto, que revisas antes de enviar."
        : "La voz la transcribe tu navegador, no Toga: Chrome puede enviar el audio a Google y Safari a Apple para pasarlo a texto. A Toga solo llega el texto, que revisas antes de enviar."}
    </p>
  );
}
