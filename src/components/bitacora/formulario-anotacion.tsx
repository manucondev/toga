"use client";

import { useActionState } from "react";
import { anotar } from "@/app/(app)/expedientes/bitacora-acciones";
import { useAvisoAlGuardar } from "@/components/avisos";
import { Campo } from "@/components/campo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { EstadoFormulario } from "@/lib/esquemas/formulario";
import { TIPOS_ACTUACION } from "@/lib/vocabulario";

const TIPOS = Object.entries(TIPOS_ACTUACION).filter(([v]) => v !== "sistema");

export function FormularioAnotacion({ expedienteId }: { expedienteId: string }) {
  const [estado, accion, enviando] = useActionState(anotar, { errores: {} } as EstadoFormulario);
  useAvisoAlGuardar(estado, "Anotado en la bitácora.");
  const err = (c: string) => estado.errores[c];
  return (
    <form action={accion} className="flex flex-col gap-3 rounded-2xl bg-bloque p-4">
      <input type="hidden" name="expediente_id" value={expedienteId} />
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <Campo id="tipo-anotacion" etiqueta="Tipo de anotación" error={err("tipo")}>
          <select id="tipo-anotacion" name="tipo" defaultValue="nota" className="h-9 rounded-lg border border-input bg-background px-3 text-sm">
            {TIPOS.map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>
        </Campo>
        <Campo id="texto-anotacion" etiqueta="Anotación" error={err("texto")}>
          <Textarea
            id="texto-anotacion"
            name="texto"
            rows={2}
            placeholder="Qué ha pasado: llamada del cliente, reunión con el procurador…"
            {...(err("texto") ? { "aria-invalid": true, "aria-describedby": "texto-anotacion-error" } : {})}
          />
        </Campo>
      </div>
      {err("general") && (
        <Alert variant="destructive">
          <AlertDescription>{err("general")}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" disabled={enviando}>{enviando ? "Anotando…" : "Anotar"}</Button>
      </div>
    </form>
  );
}
