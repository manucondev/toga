"use client";

import { useActionState, useState, type FormEvent } from "react";
import { Campo } from "@/components/campo";
import { AvisoConflicto } from "@/components/conflicto/aviso-conflicto";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { esquemaCliente } from "@/lib/esquemas/cliente";
import { erroresDeCampo, type EstadoFormulario } from "@/lib/esquemas/formulario";
import { TIPOS_CLIENTE } from "@/lib/vocabulario";
import { guardarCliente } from "./acciones";

export type ValoresCliente = {
  id?: string;
  tipo: "fisica" | "juridica";
  nombre: string;
  documento_identidad: string | null;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  notas: string | null;
};

const VACIO: ValoresCliente = { tipo: "fisica", nombre: "", documento_identidad: null, email: null, telefono: null, direccion: null, notas: null };

export function FormularioCliente({ inicial = VACIO }: { inicial?: ValoresCliente }) {
  const [estado, accion, enviando] = useActionState(guardarCliente, { errores: {} } as EstadoFormulario);
  const [erroresCliente, setErroresCliente] = useState<Record<string, string> | null>(null);
  const errores = erroresCliente ?? estado.errores;

  // Mismo esquema en el navegador que en el servidor: el error aparece sin esperar al envío.
  function validar(evento: FormEvent<HTMLFormElement>) {
    const r = esquemaCliente.safeParse(Object.fromEntries(new FormData(evento.currentTarget)));
    if (!r.success) {
      evento.preventDefault();
      setErroresCliente(erroresDeCampo(r.error));
    } else {
      setErroresCliente(null);
    }
  }

  // Tras un aviso de conflicto, el formulario se vuelve a pintar con lo que se envió (React lo vacía al enviar).
  const v = estado.valores;
  const valor = (campo: keyof ValoresCliente) => (v ? (v[campo] ?? "") : ((inicial[campo] as string | null | undefined) ?? ""));
  const err = (campo: string) => errores[campo];
  const aria = (campo: string) => (err(campo) ? { "aria-invalid": true, "aria-describedby": `${campo}-error` } : {});

  return (
    <div className="flex max-w-xl flex-col gap-4">
    {estado.conflictos && estado.valores && (
      <AvisoConflicto key={JSON.stringify(estado.valores)} persona={estado.valores.nombre ?? ""} coincidencias={estado.conflictos} valores={estado.valores} accion={accion} enviando={enviando} />
    )}
    <form key={v ? JSON.stringify(v) : "inicial"} action={accion} onSubmit={validar} noValidate className="flex flex-col gap-4">
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      <Campo id="tipo" etiqueta="Tipo de cliente" error={err("tipo")}>
        <select
          id="tipo"
          name="tipo"
          defaultValue={valor("tipo")}
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          {...aria("tipo")}
        >
          {Object.entries(TIPOS_CLIENTE).map(([valor, texto]) => (
            <option key={valor} value={valor}>
              {texto}
            </option>
          ))}
        </select>
      </Campo>
      <Campo id="nombre" etiqueta="Nombre y apellidos o razón social" error={err("nombre")}>
        <Input id="nombre" name="nombre" defaultValue={valor("nombre")} {...aria("nombre")} />
      </Campo>
      <Campo id="documento_identidad" etiqueta="DNI, NIE o CIF" error={err("documento_identidad")} ayuda="Puedes escribirlo con puntos, guiones o espacios.">
        <Input id="documento_identidad" name="documento_identidad" defaultValue={valor("documento_identidad")} {...aria("documento_identidad")} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="email" etiqueta="Email" error={err("email")}>
          <Input id="email" name="email" type="email" defaultValue={valor("email")} {...aria("email")} />
        </Campo>
        <Campo id="telefono" etiqueta="Teléfono" error={err("telefono")}>
          <Input id="telefono" name="telefono" type="tel" defaultValue={valor("telefono")} {...aria("telefono")} />
        </Campo>
      </div>
      <Campo id="direccion" etiqueta="Dirección" error={err("direccion")}>
        <Input id="direccion" name="direccion" defaultValue={valor("direccion")} {...aria("direccion")} />
      </Campo>
      <Campo id="notas" etiqueta="Notas" error={err("notas")}>
        <Textarea id="notas" name="notas" rows={4} defaultValue={valor("notas")} {...aria("notas")} />
      </Campo>
      {err("general") && (
        <Alert variant="destructive">
          <AlertDescription>{err("general")}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : inicial.id ? "Guardar cambios" : "Crear cliente"}
        </Button>
      </div>
    </form>
    </div>
  );
}
