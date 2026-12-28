"use client";

import Link from "next/link";
import { NumeroExpediente } from "@/components/numero-expediente";
import { useActionState, useState, useTransition } from "react";
import { cambiarEstadoTarea, crearTarea } from "@/app/(app)/agenda/acciones";
import { Campo } from "@/components/campo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Tarea } from "@/lib/datos/agenda";
import type { EstadoFormulario } from "@/lib/esquemas/formulario";
import { fechaLegible } from "@/lib/plazos/calcular";

export const PRIORIDADES = { alta: "Alta", media: "Media", baja: "Baja" } as const;
export const ESTADOS_TAREA = { pendiente: "Pendiente", en_curso: "En curso", hecha: "Hecha" } as const;
const SELECT = "h-9 rounded-lg border border-input bg-background px-3 text-sm";

/** Alta de una tarea (CA-3.8). Cualquier rol crea tareas (spec §4). */
export function FormularioTarea({
  expedienteId,
  personas,
  usuarioId,
}: {
  expedienteId?: string;
  personas: { id: string; nombre: string }[];
  usuarioId: string;
}) {
  const [estado, accion, enviando] = useActionState(crearTarea, { errores: {} } as EstadoFormulario);
  const err = (c: string) => estado.errores[c];
  return (
    <form action={accion} className="flex flex-col gap-3 rounded-2xl bg-bloque p-4">
      {expedienteId && <input type="hidden" name="expediente_id" value={expedienteId} />}
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem_8rem_10rem]">
        <Campo id="tarea-titulo" etiqueta="Tarea" error={err("titulo")}>
          <Input id="tarea-titulo" name="titulo" placeholder="Llamar al procurador" />
        </Campo>
        <Campo id="tarea-responsable" etiqueta="Responsable" error={err("responsable_id")}>
          <select id="tarea-responsable" name="responsable_id" defaultValue={usuarioId} className={SELECT}>
            {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </Campo>
        <Campo id="tarea-prioridad" etiqueta="Prioridad" error={err("prioridad")}>
          <select id="tarea-prioridad" name="prioridad" defaultValue="media" className={SELECT}>
            {Object.entries(PRIORIDADES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </Campo>
        <Campo id="tarea-fecha" etiqueta="Fecha límite" error={err("fecha_limite")} ayuda="Opcional · toca para elegir el día">
          <Input id="tarea-fecha" name="fecha_limite" type="date" />
        </Campo>
      </div>
      {err("general") && (
        <Alert variant="destructive">
          <AlertDescription>{err("general")}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Añadir tarea"}</Button>
      </div>
    </form>
  );
}

export function ListaTareas({ tareas, conExpediente = false }: { tareas: Tarea[]; conExpediente?: boolean }) {
  if (tareas.length === 0) return <p className="text-sm text-muted-foreground">No hay tareas.</p>;
  return (
    <ul className="divide-y">
      {tareas.map((t) => <FilaTarea key={t.id} tarea={t} conExpediente={conExpediente} />)}
    </ul>
  );
}

function FilaTarea({ tarea: t, conExpediente }: { tarea: Tarea; conExpediente: boolean }) {
  const [enviando, iniciar] = useTransition();
  const [aviso, setAviso] = useState<string | null>(null);
  const vencida = t.fecha_limite !== null && t.estado !== "hecha" && t.fecha_limite < new Date().toISOString().slice(0, 10);
  return (
    <li className="flex flex-wrap items-center gap-2 py-2 text-sm" data-testid="tarea">
      <span className={t.estado === "hecha" ? "line-through text-muted-foreground" : "font-medium"}>{t.titulo}</span>
      {t.prioridad === "alta" && <Badge variant="destructive">Prioridad alta</Badge>}
      {conExpediente && t.expedientes && (
        <Link href={`/expedientes/${t.expedientes.id}`} className="hover:text-naranja"><NumeroExpediente numero={t.expedientes.numero} /></Link>
      )}
      <span className="text-muted-foreground">{t.perfiles?.nombre}</span>
      <span className={vencida ? "ml-auto text-destructive" : "ml-auto text-muted-foreground"}>
        {t.fecha_limite ? fechaLegible(t.fecha_limite) : "Sin fecha"}
      </span>
      <select
        aria-label={`Estado de «${t.titulo}»`}
        className={SELECT}
        defaultValue={t.estado}
        disabled={enviando}
        onChange={(e) => {
          const nuevo = e.target.value;
          iniciar(async () => {
            const r = await cambiarEstadoTarea(t.id, nuevo);
            setAviso(r.ok ? null : (r.motivo ?? "No se ha podido cambiar."));
          });
        }}
      >
        {Object.entries(ESTADOS_TAREA).map(([v, txt]) => <option key={v} value={v}>{txt}</option>)}
      </select>
      {aviso && <p role="status" className="t-aviso w-full text-destructive">{aviso}</p>}
    </li>
  );
}
