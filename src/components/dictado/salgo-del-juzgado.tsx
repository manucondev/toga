"use client";

import { Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { enviarMensaje } from "@/app/(app)/asistente/acciones";
import { AvisoVoz, BotonMicro, TranscripcionEnVivo } from "@/components/dictado/microfono";
import { useDictado } from "@/components/dictado/use-dictado";
import { TextoEsperando } from "@/components/texto-esperando";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const EJEMPLO = "Vista suspendida; nueva fecha el 15 de febrero a las diez. Hay que pedir el informe pericial antes del día 5 y avisar al cliente.";

/**
 * «Salgo del juzgado» desde la ficha (CA-6.36, CA-6.37): el abogado dicta (o escribe, o pega) lo que ha pasado y
 * el asistente lo convierte en propuestas sobre ESTE expediente: anotación, señalamiento movido o nuevo, tareas y
 * borrador para el cliente. Se abre la conversación con las propuestas; nada se guarda hasta confirmar cada una.
 */
export function SalgoDelJuzgado({ expedienteId, numero }: { expedienteId: string; numero: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [motivo, setMotivo] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const voz = useDictado((trozo) => setTexto((t) => (t.trim() ? `${t.trimEnd()} ${trozo}` : trozo)));

  const enviar = () =>
    iniciar(async () => {
      voz.parar();
      setMotivo(null);
      const r = await enviarMensaje({ conversacionId: null, expedienteId, texto, dictado: true });
      if (!r.ok) {
        setMotivo(r.motivo);
        return;
      }
      router.push(`/asistente?c=${r.conversacionId}`);
    });

  return (
    <Dialog
      open={abierto}
      onOpenChange={(o) => {
        if (!o) voz.parar();
        setAbierto(o);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" data-testid="salgo-del-juzgado">
          <Mic aria-hidden />
          Salgo del juzgado
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Salgo del juzgado</DialogTitle>
          <DialogDescription>
            Cuenta qué ha pasado en el <span className="cifras">{numero}</span>. Toga lo convierte en una anotación, la agenda, las tareas y un aviso para el cliente; nada se guarda hasta que lo confirmes.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (texto.trim()) enviar();
          }}
        >
          <div className="flex items-start gap-3">
            {voz.soportado && <BotonMicro grabando={voz.grabando} disabled={enviando} onClick={voz.grabando ? voz.parar : voz.empezar} className="mt-1 size-12" />}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <label htmlFor="texto-dictado" className="sr-only">Lo que ha pasado</label>
              <textarea
                id="texto-dictado"
                value={texto}
                disabled={enviando}
                rows={5}
                placeholder={voz.soportado ? `Pulsa el micro y habla, o escribe. Por ejemplo: «${EJEMPLO}»` : `Escribe o pega lo que ha pasado. Por ejemplo: «${EJEMPLO}»`}
                onChange={(e) => setTexto(e.target.value)}
                className="min-h-28 w-full resize-y rounded-xl bg-bloque px-3.5 py-2.5 text-[15px] outline-none ring-1 ring-transparent placeholder:text-tercera focus:ring-input disabled:opacity-60"
              />
              {voz.grabando && <TranscripcionEnVivo texto={voz.provisional} />}
            </div>
          </div>
          {voz.error && <p role="alert" className="t-aviso text-sm text-muted-foreground">{voz.error}</p>}
          {motivo && <p role="alert" className="t-aviso text-sm text-rojo">{motivo}</p>}
          {voz.soportado && <AvisoVoz local={voz.local} />}
          <DialogFooter className="items-center gap-3">
            {enviando && <TextoEsperando texto="Preparando las propuestas…" className="text-sm text-muted-foreground" />}
            <Button type="submit" disabled={enviando || !texto.trim()}>Convertir en propuestas</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
