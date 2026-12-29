"use client";

import { useActionState } from "react";
import { crearEvento } from "@/app/(app)/agenda/acciones";
import { useAvisoAlGuardar } from "@/components/avisos";
import { Campo } from "@/components/campo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EstadoFormulario } from "@/lib/esquemas/formulario";

const SELECT = "h-9 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm";

/** Alta de un señalamiento o una cita (CA-3.7). Socio y abogado (RLS). */
export function FormularioEvento({ expedienteId }: { expedienteId?: string }) {
  const [estado, accion, enviando] = useActionState(crearEvento, { errores: {} } as EstadoFormulario);
  useAvisoAlGuardar(estado, "Añadido a la agenda.");
  const err = (c: string) => estado.errores[c];
  return (
    // Se mide por su caja, no por la pantalla: en la ficha va dentro de la pestaña y con el menú abierto no cabían las cuatro columnas.
    <form action={accion} className="@container tarjeta flex flex-col gap-3 rounded-[20px] bg-denso p-4">
      {expedienteId && <input type="hidden" name="expediente_id" value={expedienteId} />}
      <div className="grid gap-3 *:min-w-0 @sm:grid-cols-2 @3xl:grid-cols-[10rem_minmax(12rem,1fr)_10rem_8rem]">
        <Campo id="evento-tipo" etiqueta="Tipo" error={err("tipo")}>
          <select id="evento-tipo" name="tipo" defaultValue="senalamiento" className={SELECT}>
            <option value="senalamiento">Señalamiento</option>
            <option value="cita">Cita</option>
          </select>
        </Campo>
        <Campo id="evento-titulo" etiqueta="Título" error={err("titulo")}>
          <Input id="evento-titulo" name="titulo" placeholder="Ej.: Audiencia previa" />
        </Campo>
        <Campo id="evento-dia" etiqueta="Día" formato="fecha" error={err("dia")}>
          <Input id="evento-dia" name="dia" type="date" />
        </Campo>
        <Campo id="evento-hora" etiqueta="Hora" formato="hora" error={err("hora")}>
          <Input id="evento-hora" name="hora" type="time" defaultValue="10:00" />
        </Campo>
      </div>
      <Campo id="evento-lugar" etiqueta="Lugar (opcional)" error={err("lugar")}>
        <Input id="evento-lugar" name="lugar" placeholder="Ej.: Juzgado de Primera Instancia n.º 5 de Sevilla" />
      </Campo>
      {err("general") && (
        <Alert variant="destructive">
          <AlertDescription>{err("general")}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Añadir a la agenda"}</Button>
      </div>
    </form>
  );
}
