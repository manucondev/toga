"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { esquemaExpediente } from "@/lib/esquemas/expediente";
import { erroresDeCampo, mensajeErrorBaseDeDatos, type EstadoFormulario } from "@/lib/esquemas/formulario";
import { registrarDecisionPendiente } from "@/lib/conflictos/servidor";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Crea o edita un expediente (CA-1.3). El número lo asigna la base de datos; la RLS impone los permisos. */
export async function guardarExpediente(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const datos = esquemaExpediente.safeParse(Object.fromEntries(formulario));
  if (!datos.success) return { errores: erroresDeCampo(datos.error) };
  const idEnviado = formulario.get("id");
  const id = idEnviado ? z.uuid().safeParse(idEnviado) : null;
  if (id && !id.success) return { errores: { general: "El expediente no existe." } };

  const fila = {
    cliente_id: datos.data.cliente_id,
    titulo: datos.data.titulo,
    materia: datos.data.materia,
    jurisdiccion: datos.data.jurisdiccion,
    estado: datos.data.estado,
    organo_judicial: datos.data.organo_judicial ?? null,
    numero_autos: datos.data.numero_autos ?? null,
    responsable_id: datos.data.responsable_id ?? null,
    confidencial: datos.data.confidencial,
  };
  const supabase = await crearClienteServidor();
  const { data, error } = await (id
    ? supabase.from("expedientes").update(fila).eq("id", id.data).select("id").single()
    : supabase.from("expedientes").insert(fila).select("id").single());
  if (error || !data) return { errores: { general: mensajeErrorBaseDeDatos(error, "expedientes") } };
  if (!id) await registrarDecisionPendiente(supabase, fila.cliente_id, data.id);

  revalidatePath("/expedientes");
  revalidatePath(`/clientes/${fila.cliente_id}`);
  redirect(`/expedientes/${data.id}`);
}
