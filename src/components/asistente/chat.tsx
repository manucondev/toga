"use client";

import { ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { enviarMensaje } from "@/app/(app)/asistente/acciones";
import { TextoEsperando } from "@/components/texto-esperando";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

const SUGERENCIAS = ["¿Qué plazos vencen esta semana?", "Resume el último documento de este expediente", "¿Qué tareas tengo pendientes?"];

/**
 * Caja de pregunta del asistente, fija al pie del hilo. Mientras responde, la pregunta enviada ya se ve en el
 * hilo (justo encima de la caja) con «El asistente está pensando…». Intro envía; Mayús+Intro, salto de línea.
 */
export function Chat({
  conversacionId, expedienteId, inicial = "", sugerencias = false,
}: { conversacionId: string | null; expedienteId: string | null; inicial?: string; sugerencias?: boolean }) {
  const router = useRouter();
  const [texto, setTexto] = useState(inicial);
  const [enviado, setEnviado] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const enviar = () =>
    iniciar(async () => {
      setAviso(null);
      setEnviado(texto);
      const r = await enviarMensaje({ conversacionId, expedienteId, texto });
      if (!r.ok) {
        setAviso(r.motivo);
        return;
      }
      setTexto("");
      if (r.aviso) setAviso(r.aviso);
      if (r.conversacionId !== conversacionId) router.push(`/asistente?c=${r.conversacionId}`);
      else router.refresh();
    });

  return (
    <div className="flex flex-col gap-3">
      {enviando && (
        <div className="flex flex-col gap-3">
          <p className="t-aparece max-w-[80%] self-end rounded-[20px] rounded-br-md bg-bloque-hondo px-4 py-2.5 text-[15px] whitespace-pre-line">{enviado}</p>
          <TextoEsperando texto="El asistente está pensando…" className="t-aparece text-sm text-muted-foreground" />
        </div>
      )}
      {sugerencias && !enviando && (
        <div className="flex flex-wrap justify-center gap-2">
          {SUGERENCIAS.filter((s) => expedienteId || !s.includes("este expediente")).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setTexto(s)}
              className="rounded-full border border-input px-3.5 py-1.5 text-[13px] text-muted-foreground transition-colors duration-200 hover:bg-bloque hover:text-foreground"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      {aviso && (
        <Alert>
          <AlertDescription>{aviso}</AlertDescription>
        </Alert>
      )}
      <form
        className="flex items-end gap-2 rounded-[26px] bg-bloque p-2 pl-5 ring-1 ring-transparent transition-shadow duration-200 focus-within:ring-input"
        onSubmit={(e) => {
          e.preventDefault();
          if (texto.trim()) enviar();
        }}
      >
        <label htmlFor="mensaje-asistente" className="sr-only">Mensaje para el asistente</label>
        <textarea
          id="mensaje-asistente"
          rows={1}
          value={texto}
          disabled={enviando}
          placeholder="Escribe tu pregunta…"
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (texto.trim()) enviar();
            }
          }}
          className="field-sizing-content max-h-48 min-h-6 flex-1 resize-none self-center bg-transparent py-1.5 text-[15px] outline-none placeholder:text-tercera disabled:opacity-60"
        />
        <button
          type="submit"
          aria-label="Enviar"
          disabled={enviando || !texto.trim()}
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full bg-naranja text-white transition-[background-color,opacity,transform] duration-200 active:scale-95",
            "disabled:bg-tercera/40 disabled:active:scale-100",
          )}
        >
          <ArrowUp className="size-[18px]" aria-hidden strokeWidth={2.2} />
        </button>
      </form>
    </div>
  );
}
