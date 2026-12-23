"use client";

import { useActionState, useState, type FormEvent } from "react";
import { Campo } from "@/components/campo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { esquemaExpediente } from "@/lib/esquemas/expediente";
import { erroresDeCampo, type EstadoFormulario } from "@/lib/esquemas/formulario";
import { ESTADOS_EXPEDIENTE, JURISDICCIONES } from "@/lib/vocabulario";
import { guardarExpediente } from "./acciones";

export type ValoresExpediente = {
  id?: string;
  cliente_id: string;
  titulo: string;
  materia: string;
  jurisdiccion: string;
  estado: string;
  organo_judicial: string | null;
  numero_autos: string | null;
  responsable_id: string | null;
  confidencial: boolean;
};

type Opciones = { clientes: { id: string; nombre: string }[]; responsables: { id: string; nombre: string }[] };

const claseSelect = "h-9 rounded-md border border-input bg-transparent px-3 text-sm";

export function FormularioExpediente({ inicial, opciones }: { inicial: ValoresExpediente; opciones: Opciones }) {
  const [estado, accion, enviando] = useActionState(guardarExpediente, { errores: {} } as EstadoFormulario);
  const [erroresCliente, setErroresCliente] = useState<Record<string, string> | null>(null);
  const errores = erroresCliente ?? estado.errores;

  function validar(evento: FormEvent<HTMLFormElement>) {
    const r = esquemaExpediente.safeParse(Object.fromEntries(new FormData(evento.currentTarget)));
    if (!r.success) {
      evento.preventDefault();
      setErroresCliente(erroresDeCampo(r.error));
    } else setErroresCliente(null);
  }
  const err = (c: string) => errores[c];
  const aria = (c: string) => (err(c) ? { "aria-invalid": true, "aria-describedby": `${c}-error` } : {});

  return (
    <form action={accion} onSubmit={validar} noValidate className="flex max-w-xl flex-col gap-4">
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <Campo id="cliente_id" etiqueta="Cliente" error={err("cliente_id")}>
        <select id="cliente_id" name="cliente_id" defaultValue={inicial.cliente_id} className={claseSelect} {...aria("cliente_id")}>
          <option value="">Elige un cliente…</option>
          {opciones.clientes.map((c) => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </select>
      </Campo>
      <Campo id="titulo" etiqueta="Título" error={err("titulo")} ayuda="Por ejemplo: Despido disciplinario o Reclamación a aseguradora.">
        <Input id="titulo" name="titulo" defaultValue={inicial.titulo} {...aria("titulo")} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="materia" etiqueta="Materia" error={err("materia")}>
          <Input id="materia" name="materia" defaultValue={inicial.materia} {...aria("materia")} />
        </Campo>
        <Campo id="jurisdiccion" etiqueta="Jurisdicción" error={err("jurisdiccion")}>
          <select id="jurisdiccion" name="jurisdiccion" defaultValue={inicial.jurisdiccion} className={claseSelect} {...aria("jurisdiccion")}>
            <option value="">Elige…</option>
            {Object.entries(JURISDICCIONES).map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>
        </Campo>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="organo_judicial" etiqueta="Órgano judicial" error={err("organo_judicial")}>
          <Input id="organo_judicial" name="organo_judicial" defaultValue={inicial.organo_judicial ?? ""} {...aria("organo_judicial")} />
        </Campo>
        <Campo id="numero_autos" etiqueta="Nº de autos" error={err("numero_autos")}>
          <Input id="numero_autos" name="numero_autos" defaultValue={inicial.numero_autos ?? ""} {...aria("numero_autos")} />
        </Campo>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="estado" etiqueta="Estado" error={err("estado")}>
          <select id="estado" name="estado" defaultValue={inicial.estado} className={claseSelect} {...aria("estado")}>
            {Object.entries(ESTADOS_EXPEDIENTE).map(([v, t]) => (
              <option key={v} value={v}>{t}</option>
            ))}
          </select>
        </Campo>
        <Campo id="responsable_id" etiqueta="Responsable" error={err("responsable_id")}>
          <select id="responsable_id" name="responsable_id" defaultValue={inicial.responsable_id ?? ""} className={claseSelect} {...aria("responsable_id")}>
            <option value="">Sin asignar</option>
            {opciones.responsables.map((r) => (
              <option key={r.id} value={r.id}>{r.nombre}</option>
            ))}
          </select>
        </Campo>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="confidencial" defaultChecked={inicial.confidencial} className="size-4" />
        Confidencial (los becarios no lo verán)
      </label>
      {err("general") && (
        <Alert variant="destructive">
          <AlertDescription>{err("general")}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : inicial.id ? "Guardar cambios" : "Crear expediente"}
        </Button>
      </div>
    </form>
  );
}
