"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { enviarMensaje } from "@/app/(app)/asistente/acciones";
import { TextoEsperando } from "@/components/texto-esperando";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function Chat({ conversacionId, expedienteId, inicial = "" }: { conversacionId: string | null; expedienteId: string | null; inicial?: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState(inicial);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const enviar = () =>
    iniciar(async () => {
      setAviso(null);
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
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (texto.trim()) enviar();
      }}
    >
      <label htmlFor="mensaje-asistente" className="sr-only">Mensaje para el asistente</label>
      <Textarea
        id="mensaje-asistente"
        rows={3}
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
      />
      {aviso && (
        <Alert>
          <AlertDescription>{aviso}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={enviando || !texto.trim()}>{enviando ? "Pensando…" : "Enviar"}</Button>
        {enviando && <TextoEsperando texto="El asistente está pensando…" className="text-sm text-muted-foreground" />}
      </div>
    </form>
  );
}
