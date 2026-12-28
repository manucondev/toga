"use server";

import { fechaLegible } from "@/lib/plazos/calcular";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { erroresDeCampo, mensajeErrorBaseDeDatos, type EstadoFormulario } from "@/lib/esquemas/formulario";
import { instanteMadrid } from "@/lib/agenda/fechas";
import { esquemaPlazo, fecha, guardarPlazo, opcional } from "@/lib/plazos/guardar";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/**
 * Capa 3 · Acciones de plazos, tareas y eventos. Todo se valida con Zod y se escribe con la sesión del usuario:
 * los permisos los impone la RLS (plazos y eventos, socio y abogado; tareas, cualquiera). El vencimiento de un
 * plazo lo calcula siempre el servidor con el calculador: nunca se acepta el que envía el navegador (CA-3.6).
 */


/** Crea un plazo confirmado, calculado en el servidor con los festivos del despacho. */
export async function crearPlazo(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const datos = esquemaPlazo.safeParse(Object.fromEntries(formulario));
  if (!datos.success) return { errores: erroresDeCampo(datos.error) };
  const supabase = await crearClienteServidor();
  const usuario = await obtenerUsuarioActual();
  const r = await guardarPlazo(supabase, usuario.id, datos.data);
  if (!r.ok) return { errores: { general: r.motivo } };
  revalidatePath(`/expedientes/${datos.data.expediente_id}`);
  if (r.documentoId) revalidatePath(`/documentos/${r.documentoId}`);
  revalidatePath("/");
  revalidatePath("/agenda");
  return { errores: {}, ok: true, mensaje: `Plazo guardado: vence el ${fechaLegible(r.vencimiento)}.` };
}

export async function marcarPlazoCumplido(id: string, cumplido: boolean): Promise<{ ok: boolean; motivo?: string }> {
  const v = z.uuid().safeParse(id);
  if (!v.success) return { ok: false, motivo: "Plazo no válido." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("plazos").update({ estado: cumplido ? "cumplido" : "confirmado" }).eq("id", v.data).select("expediente_id");
  if (error || !data?.length) return { ok: false, motivo: "No tienes permiso para cambiar este plazo." };
  revalidatePath(`/expedientes/${data[0].expediente_id}`);
  revalidatePath("/");
  revalidatePath("/agenda");
  return { ok: true };
}

const esquemaTarea = z.object({
  expediente_id: z.preprocess(opcional, z.uuid().optional()),
  titulo: z.string().trim().min(1, "Escribe la tarea").max(200),
  responsable_id: z.uuid("Elige un responsable"),
  prioridad: z.enum(["baja", "media", "alta"]),
  fecha_limite: z.preprocess(opcional, fecha.optional()),
});

export async function crearTarea(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const datos = esquemaTarea.safeParse(Object.fromEntries(formulario));
  if (!datos.success) return { errores: erroresDeCampo(datos.error) };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("tareas").insert({ ...datos.data, expediente_id: datos.data.expediente_id ?? null, fecha_limite: datos.data.fecha_limite ?? null });
  if (error) return { errores: { general: mensajeErrorBaseDeDatos(error, "las tareas") } };
  if (datos.data.expediente_id) revalidatePath(`/expedientes/${datos.data.expediente_id}`);
  revalidatePath("/");
  revalidatePath("/tareas");
  return { errores: {}, ok: true };
}

export async function cambiarEstadoTarea(id: string, estado: string): Promise<{ ok: boolean; motivo?: string }> {
  const v = z.object({ id: z.uuid(), estado: z.enum(["pendiente", "en_curso", "hecha"]) }).safeParse({ id, estado });
  if (!v.success) return { ok: false, motivo: "Petición no válida." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("tareas").update({ estado: v.data.estado }).eq("id", v.data.id).select("expediente_id");
  if (error || !data?.length) return { ok: false, motivo: "No puedes cambiar esta tarea: solo su responsable, un abogado o un socio." };
  if (data[0].expediente_id) revalidatePath(`/expedientes/${data[0].expediente_id}`);
  revalidatePath("/");
  revalidatePath("/tareas");
  return { ok: true };
}

const esquemaEvento = z.object({
  expediente_id: z.preprocess(opcional, z.uuid().optional()),
  tipo: z.enum(["senalamiento", "cita"]),
  titulo: z.string().trim().min(1, "Escribe un título").max(200),
  dia: fecha,
  hora: z.string().regex(/^\d{2}:\d{2}$/, "Hora no válida"),
  lugar: z.preprocess(opcional, z.string().trim().max(200).optional()),
});

export async function crearEvento(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const datos = esquemaEvento.safeParse(Object.fromEntries(formulario));
  if (!datos.success) return { errores: erroresDeCampo(datos.error) };
  const supabase = await crearClienteServidor();
  const { dia, hora, ...resto } = datos.data;
  const { error } = await supabase.from("eventos").insert({ ...resto, expediente_id: resto.expediente_id ?? null, lugar: resto.lugar ?? null, inicio: instanteMadrid(dia, hora) });
  if (error) return { errores: { general: mensajeErrorBaseDeDatos(error, "la agenda") } };
  revalidatePath("/agenda");
  revalidatePath("/");
  if (resto.expediente_id) revalidatePath(`/expedientes/${resto.expediente_id}`);
  return { errores: {}, ok: true };
}
