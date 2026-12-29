"use client";

import { useActionState, useState, useTransition } from "react";
import { confirmarImportacion, descartarImportacion, revisarMapeo, subirImportacion } from "@/app/(app)/importar/acciones";
import { ElegirArchivo } from "@/components/elegir-archivo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CAMPOS_IMPORTACION, type Mapeo } from "@/lib/ai/importacion/mapeo";

const SELECT = "h-9 w-full rounded-lg border border-input bg-background px-3 text-sm";

/** Paso 1 (CA-5.1): subir el CSV o el Excel. */
export function FormularioSubida() {
  const [estado, accion, enviando] = useActionState(subirImportacion, {});
  const [elegido, setElegido] = useState<string | null>(null);
  return (
    <form action={accion} className="flex flex-col gap-3 rounded-2xl bg-bloque p-4">
      <p className="text-sm font-medium">Archivo exportado de otro programa</p>
      <ElegirArchivo
        id="archivo-importacion"
        name="archivo"
        etiqueta="Archivo exportado de otro programa"
        accept=".csv,.xlsx"
        required
        elegido={elegido}
        onElegir={setElegido}
      />
      <p className="text-xs text-muted-foreground">CSV o Excel .xlsx · hasta 900 KB</p>
      {estado.error && (
        <Alert variant="destructive">
          <AlertDescription>{estado.error}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" disabled={enviando}>{enviando ? "Leyendo y proponiendo el mapeo…" : "Subir y proponer el mapeo"}</Button>
      </div>
    </form>
  );
}

/** Paso 2 (CA-5.1, CA-5.2): revisar el mapeo que propuso la IA y normalizar con él. */
export function FormularioMapeo({ id, cabeceras, mapeo }: { id: string; cabeceras: string[]; mapeo: Mapeo }) {
  const [estado, accion, enviando] = useActionState(revisarMapeo.bind(null, id), {});
  return (
    <form action={accion} className="t-aparece flex flex-col gap-3" data-testid="mapeo">
      <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {(Object.entries(CAMPOS_IMPORTACION) as Array<[keyof Mapeo, string]>).map(([campo, etiqueta]) => (
          <label key={campo} className="grid grid-cols-[1fr_1fr] items-center gap-2 text-sm">
            <span>{etiqueta}</span>
            <select name={campo} defaultValue={mapeo[campo] ?? ""} className={SELECT} aria-label={etiqueta}>
              <option value="">(ninguna columna)</option>
              {cabeceras.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {estado.error && (
        <Alert variant="destructive">
          <AlertDescription>{estado.error}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" disabled={enviando}>{enviando ? "Normalizando y validando…" : "Aplicar el mapeo y ver el informe"}</Button>
      </div>
    </form>
  );
}

/** Paso 3 (CA-5.4): confirmar (transaccional) o descartar. */
export function BotonesImportacion({ id, puedeImportar }: { id: string; puedeImportar: boolean }) {
  const [enviando, iniciar] = useTransition();
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {puedeImportar && (
          <Button
            disabled={enviando || mensaje?.ok}
            onClick={() =>
              iniciar(async () => {
                const r = await confirmarImportacion(id);
                setMensaje({ ok: r.ok, texto: r.mensaje });
              })
            }
          >
            {enviando ? "Importando…" : "Importar lo válido"}
          </Button>
        )}
        {!mensaje?.ok && (
          <Button variant="outline" disabled={enviando} onClick={() => iniciar(() => descartarImportacion(id))}>
            Descartar
          </Button>
        )}
      </div>
      {mensaje && (
        <Alert variant={mensaje.ok ? "default" : "destructive"}>
          <AlertDescription>{mensaje.texto}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
