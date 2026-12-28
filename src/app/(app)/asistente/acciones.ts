"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { mensajeDictado } from "@/lib/ai/asistente/dictado";
import { limiteDiario, responder, type ContextoExpediente } from "@/lib/ai/asistente/conversar";
import { resolverPropuesta } from "@/lib/ai/asistente/propuestas";
import { herramientasPara } from "@/lib/ai/asistente/herramientas";
import { limitePorMinuto, llamadasUltimoMinuto, puertosSupabase } from "@/lib/ai/asistente/servidor";
import { elegirProveedor, type MensajeChat } from "@/lib/ai/proveedor";
import { mapaVacio, type Mapa } from "@/lib/ai/seudonimizar";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/**
 * Acciones del asistente (CA-4.1 a CA-4.11). El historial lo guarda el servidor en conversaciones_ia y el
 * navegador solo envía el texto nuevo. (La RLS deja al dueño reescribir su propio historial: solo se engañaría a
 * sí mismo, porque las herramientas siguen yendo con su sesión y su RLS.)
 */

const esquemaMensaje = z.object({
  conversacionId: z.uuid().nullable(),
  expedienteId: z.uuid().nullable(),
  texto: z.string().trim().min(1, "Escribe tu pregunta.").max(4000, "El mensaje es demasiado largo."),
  /** «Salgo del juzgado»: el texto es un dictado y se convierte en propuestas (CA-6.36). */
  dictado: z.boolean().optional(),
});

export type ResultadoEnvio = { ok: true; conversacionId: string; aviso?: string } | { ok: false; motivo: string };

export async function enviarMensaje(entrada: { conversacionId: string | null; expedienteId: string | null; texto: string; dictado?: boolean }): Promise<ResultadoEnvio> {
  const v = esquemaMensaje.safeParse(entrada);
  if (!v.success) return { ok: false, motivo: v.error.issues[0]?.message ?? "Mensaje no válido." };
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();
  if ((await llamadasUltimoMinuto(supabase, usuario.id)) >= limitePorMinuto()) {
    return { ok: false, motivo: "Vas muy deprisa: espera un minuto antes de volver a preguntar al asistente." };
  }

  let conversacionId = v.data.conversacionId;
  if (!conversacionId) {
    const { data, error } = await supabase
      .from("conversaciones_ia")
      .insert({ expediente_id: v.data.expedienteId, titulo: (v.data.dictado ? `Dictado: ${v.data.texto}` : v.data.texto).slice(0, 80) })
      .select("id")
      .single();
    if (error || !data) return { ok: false, motivo: "No se ha podido abrir la conversación (¿ves ese expediente?)." };
    conversacionId = data.id as string;
  }
  const { data: conv } = await supabase
    .from("conversaciones_ia")
    .select("id, expediente_id, mensajes, mapa, expedientes(numero, titulo, memoria)")
    .eq("id", conversacionId)
    .maybeSingle();
  if (!conv) return { ok: false, motivo: "La conversación no existe." };

  const exp = conv.expedientes as unknown as { numero: string; titulo: string; memoria: string } | null;
  const contexto: ContextoExpediente = conv.expediente_id && exp ? { expedienteId: conv.expediente_id, numero: exp.numero, titulo: exp.titulo, memoria: exp.memoria } : null;
  const hoy = hoyMadrid();
  // La becaria no recibe herramientas que no podría confirmar (B14).
  const herramientas = herramientasPara(usuario.rol);
  const turno = await responder({
    proveedor: elegirProveedor(),
    // Un dictado hecho desde un expediente solo propone en ese expediente (CA-6.37).
    puertos: puertosSupabase(supabase, { usuarioId: usuario.id, conversacionId, expedienteId: conv.expediente_id, hoy, herramientas, expedienteFijo: v.data.dictado ? conv.expediente_id : null }),
    conversacion: { mensajes: conv.mensajes as MensajeChat[], mapa: (conv.mapa as Mapa) ?? mapaVacio(), contexto },
    texto: v.data.dictado ? mensajeDictado(v.data.texto) : v.data.texto,
    hoy,
    limite: limiteDiario(),
    herramientas,
  });
  const { error } = await supabase.from("conversaciones_ia").update({ mensajes: turno.mensajes, mapa: turno.mapa }).eq("id", conversacionId);
  if (error) return { ok: false, motivo: "No se ha podido guardar la conversación." };
  revalidatePath("/asistente");
  return { ok: true, conversacionId, aviso: turno.aviso };
}

export async function decidirPropuesta(id: string, decision: "confirmar" | "descartar") {
  const v = z.object({ id: z.uuid(), decision: z.enum(["confirmar", "descartar"]) }).safeParse({ id, decision });
  if (!v.success) return { ok: false as const, motivo: "Petición no válida." };
  const supabase = await crearClienteServidor();
  const usuario = await obtenerUsuarioActual();
  const r = await resolverPropuesta(supabase, usuario.id, v.data.id, v.data.decision);
  revalidatePath("/asistente");
  revalidatePath("/");
  revalidatePath("/agenda");
  revalidatePath("/tareas");
  if (r.ok && r.expedienteId) revalidatePath(`/expedientes/${r.expedienteId}`);
  return r;
}
