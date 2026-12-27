"use client";

import { useActionState, useMemo, useState } from "react";
import { crearPlazo } from "@/app/(app)/agenda/acciones";
import { Campo } from "@/components/campo";
import { ExplicacionPlazo } from "@/components/plazos/explicacion-plazo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EstadoFormulario } from "@/lib/esquemas/formulario";
import { calcularPlazo, type Jurisdiccion, type Unidad, type Variante } from "@/lib/plazos/calcular";
import { JURISDICCIONES } from "@/lib/vocabulario";

export const VARIANTES: Record<Jurisdiccion, { valor: Variante; etiqueta: string } | null> = {
  civil: { valor: "urgente", etiqueta: "Actuación urgente (agosto hábil, LEC 131)" },
  penal: { valor: "instruccion", etiqueta: "Fase de instrucción (todos los días hábiles)" },
  social: { valor: "agosto_habil", etiqueta: "Despido u otra modalidad con agosto hábil (LRJS 43.4)" },
  contencioso: { valor: "derechos_fundamentales", etiqueta: "Protección de derechos fundamentales (agosto hábil)" },
  administrativo: null,
};

const SELECT = "h-9 rounded-md border border-input bg-transparent px-3 text-sm";

/**
 * Alta de un plazo (CA-3.1 a CA-3.3): el vencimiento y su explicación se ven mientras se escribe, con el mismo
 * calculador que usa el servidor; al guardar, el servidor lo vuelve a calcular.
 */
export function FormularioPlazo({
  expedienteId,
  jurisdiccion: jurisdiccionInicial,
  festivos,
  propuesta,
}: {
  expedienteId: string;
  jurisdiccion: Jurisdiccion;
  festivos: { fecha: string; descripcion: string }[];
  /** Plazo detectado por la IA en un documento (CA-3.6): rellena el formulario; el abogado lo corrige y confirma. */
  propuesta?: { documentoId: string; descripcion: string; duracion: number; unidad: Unidad; fechaInicio: string };
}) {
  const [estado, accion, enviando] = useActionState(crearPlazo, { errores: {} } as EstadoFormulario);
  const [jurisdiccion, setJurisdiccion] = useState<Jurisdiccion>(jurisdiccionInicial);
  const [variante, setVariante] = useState(false);
  const [fechaInicio, setFechaInicio] = useState(propuesta?.fechaInicio ?? "");
  const [duracion, setDuracion] = useState(propuesta ? String(propuesta.duracion) : "");
  const [unidad, setUnidad] = useState<Unidad>(propuesta?.unidad ?? "dias");
  const err = (c: string) => estado.errores[c];
  const opcionVariante = VARIANTES[jurisdiccion];

  const calculo = useMemo(() => {
    const n = Number(duracion);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaInicio) || !Number.isInteger(n) || n < 1 || n > 3650) return null;
    return calcularPlazo({ jurisdiccion, variante: variante && opcionVariante ? opcionVariante.valor : null, fechaNotificacion: fechaInicio, duracion: n, unidad, festivos });
  }, [jurisdiccion, variante, opcionVariante, fechaInicio, duracion, unidad, festivos]);

  return (
    <form action={accion} className="flex flex-col gap-3 rounded-lg border border-dashed p-4" key={estado.ok ? "enviado" : "editando"}>
      <input type="hidden" name="expediente_id" value={expedienteId} />
      {propuesta && (
        <>
          <input type="hidden" name="documento_id" value={propuesta.documentoId} />
          <input type="hidden" name="origen" value="ia_confirmada" />
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id="plazo-descripcion" etiqueta="Plazo" error={err("descripcion")}>
          <Input id="plazo-descripcion" name="descripcion" placeholder="Contestar a la demanda" defaultValue={propuesta?.descripcion} />
        </Campo>
        <Campo id="plazo-jurisdiccion" etiqueta="Jurisdicción" error={err("jurisdiccion")}>
          <select id="plazo-jurisdiccion" name="jurisdiccion" className={SELECT} value={jurisdiccion} onChange={(e) => { setJurisdiccion(e.target.value as Jurisdiccion); setVariante(false); }}>
            {Object.entries(JURISDICCIONES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </Campo>
        <Campo id="plazo-inicio" etiqueta="Fecha de notificación" error={err("fecha_inicio")}>
          <Input id="plazo-inicio" name="fecha_inicio" type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
        </Campo>
        <div className="grid grid-cols-[1fr_9rem] gap-2">
          <Campo id="plazo-duracion" etiqueta="Duración" error={err("duracion")}>
            <Input id="plazo-duracion" name="duracion" type="number" min={1} max={3650} value={duracion} onChange={(e) => setDuracion(e.target.value)} />
          </Campo>
          <Campo id="plazo-unidad" etiqueta="Unidad" error={err("unidad")}>
            <select id="plazo-unidad" name="unidad" className={SELECT} value={unidad} onChange={(e) => setUnidad(e.target.value as Unidad)}>
              <option value="dias">días hábiles</option>
              <option value="meses">meses</option>
              <option value="anios">años</option>
            </select>
          </Campo>
        </div>
      </div>
      {opcionVariante && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="variante" value={opcionVariante.valor} checked={variante} onChange={(e) => setVariante(e.target.checked)} />
          {opcionVariante.etiqueta}
        </label>
      )}
      {calculo && <ExplicacionPlazo resultado={calculo} abierta />}
      {err("general") && (
        <Alert variant="destructive">
          <AlertDescription>{err("general")}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" disabled={enviando}>{enviando ? "Guardando…" : propuesta ? "Confirmar y crear el plazo" : "Guardar plazo"}</Button>
      </div>
    </form>
  );
}
