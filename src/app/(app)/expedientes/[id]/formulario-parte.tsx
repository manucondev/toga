"use client";

import { useActionState } from "react";
import { useAvisoAlGuardar } from "@/components/avisos";
import { Campo } from "@/components/campo";
import { AvisoConflicto } from "@/components/conflicto/aviso-conflicto";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EstadoFormulario } from "@/lib/esquemas/formulario";
import { ROLES_PARTE } from "@/lib/vocabulario";
import { anadirParte } from "../partes-acciones";

export function FormularioParte({ expedienteId }: { expedienteId: string }) {
  const [estado, accion, enviando] = useActionState(anadirParte, { errores: {} } as EstadoFormulario);
  useAvisoAlGuardar(estado, "Parte añadida.");
  const v = estado.valores;
  const err = (c: string) => estado.errores[c];
  const aria = (c: string, id = c) => (err(c) ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {});

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-bloque p-4">
      <h3 className="text-sm font-medium">Añadir una parte</h3>
      {estado.conflictos && v && (
        <AvisoConflicto key={JSON.stringify(v)} persona={v.nombre ?? ""} coincidencias={estado.conflictos} valores={v} accion={accion} enviando={enviando} />
      )}
      <form key={v ? JSON.stringify(v) : "vacio"} action={accion} noValidate className="grid gap-3 sm:grid-cols-[auto_1fr_auto]">
        <input type="hidden" name="expediente_id" value={expedienteId} />
        <Campo id="rol" etiqueta="Papel en el asunto" error={err("rol")}>
          <select id="rol" name="rol" defaultValue={v?.rol ?? "contrario"} className="h-9 rounded-lg border border-input bg-background px-3 text-sm" {...aria("rol")}>
            {Object.entries(ROLES_PARTE).map(([valor, texto]) => (
              <option key={valor} value={valor}>{texto}</option>
            ))}
          </select>
        </Campo>
        <Campo id="nombre-parte" etiqueta="Nombre o razón social" error={err("nombre")}>
          <Input id="nombre-parte" name="nombre" defaultValue={v?.nombre ?? ""} {...aria("nombre", "nombre-parte")} />
        </Campo>
        <Campo id="documento-parte" etiqueta="DNI, NIE o CIF (opcional)" error={err("documento_identidad")}>
          <Input id="documento-parte" name="documento_identidad" defaultValue={v?.documento_identidad ?? ""} {...aria("documento_identidad", "documento-parte")} />
        </Campo>
        <div className="sm:col-span-3">
          <Button type="submit" disabled={enviando}>{enviando ? "Comprobando…" : "Añadir parte"}</Button>
        </div>
      </form>
      {err("general") && (
        <Alert variant="destructive">
          <AlertDescription>{err("general")}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
