"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { esquemaCliente } from "@/lib/esquemas/cliente";
import { erroresDeCampo, mensajeErrorBaseDeDatos, type EstadoFormulario } from "@/lib/esquemas/formulario";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const esquemaId = z.uuid();

/**
 * Crea o edita un cliente. Revalida con el mismo esquema que el formulario (CA-1.2, CA-9.3): una petición que
 * se salte el formulario no llega a la base de datos. Los permisos (becario no edita) los impone la RLS.
 */
export async function guardarCliente(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const datos = esquemaCliente.safeParse(Object.fromEntries(formulario));
  if (!datos.success) return { errores: erroresDeCampo(datos.error) };

  const idEnviado = formulario.get("id");
  const id = idEnviado ? esquemaId.safeParse(idEnviado) : null;
  if (id && !id.success) return { errores: { general: "El cliente no existe." } };

  const fila = {
    tipo: datos.data.tipo,
    nombre: datos.data.nombre,
    documento_identidad: datos.data.documento_identidad ?? null,
    email: datos.data.email ?? null,
    telefono: datos.data.telefono ?? null,
    direccion: datos.data.direccion ?? null,
    notas: datos.data.notas ?? null,
  };

  const supabase = await crearClienteServidor();
  const consulta = id
    ? supabase.from("clientes").update(fila).eq("id", id.data).select("id").single()
    : supabase.from("clientes").insert(fila).select("id").single();
  const { data, error } = await consulta;
  if (error || !data) return { errores: { general: mensajeErrorBaseDeDatos(error, "clientes") } };

  revalidatePath("/clientes");
  revalidatePath(`/clientes/${data.id}`);
  redirect(`/clientes/${data.id}`);
}
