"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { esquemaCliente } from "@/lib/esquemas/cliente";
import { erroresDeCampo, mensajeErrorBaseDeDatos, type EstadoFormulario } from "@/lib/esquemas/formulario";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { textoDecision } from "@/lib/conflictos/mensajes";
import { buscarCoincidencias, registrarDecision, valoresDe } from "@/lib/conflictos/servidor";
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

  // Alta: antes de crear, se comprueba el conflicto de intereses (CA-1.13). Avisa sin bloquear (CA-1.14).
  const coincidencias = id ? [] : await buscarCoincidencias(supabase, fila.nombre, fila.documento_identidad);
  if (coincidencias.length > 0 && formulario.get("confirmar") !== "1") {
    return { errores: {}, conflictos: coincidencias, valores: valoresDe(formulario) };
  }

  const texto =
    coincidencias.length > 0
      ? textoDecision({ persona: fila.nombre, accion: "darlo de alta como cliente", autor: (await obtenerUsuarioActual()).nombre, coincidencias })
      : null;
  // Si alguna coincidencia es solo con un cliente, aún no hay asunto: la decisión espera al primer expediente.
  const pendiente = texto && coincidencias.some((c) => !c.expediente_id) ? texto : null;

  const consulta = id
    ? supabase.from("clientes").update(fila).eq("id", id.data).select("id").single()
    : supabase.from("clientes").insert({ ...fila, decision_conflicto_pendiente: pendiente }).select("id").single();
  const { data, error } = await consulta;
  if (error || !data) return { errores: { general: mensajeErrorBaseDeDatos(error, "clientes") } };

  if (texto) {
    // La decisión se anota en la bitácora de los asuntos donde ya figura la persona.
    await registrarDecision(supabase, coincidencias.flatMap((c) => (c.expediente_id ? [c.expediente_id] : [])), texto);
  }

  revalidatePath("/clientes");
  revalidatePath(`/clientes/${data.id}`);
  redirect(`/clientes/${data.id}`);
}
