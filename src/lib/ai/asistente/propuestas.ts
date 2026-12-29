import type { SupabaseClient } from "@supabase/supabase-js";
import { HERRAMIENTAS } from "@/lib/ai/asistente/herramientas";
import { instanteMadrid } from "@/lib/agenda/fechas";
import { fechaHoraLegible } from "@/lib/ai/asistente/fechas-dictado";
import { guardarPlazo } from "@/lib/plazos/guardar";

/**
 * Confirmar o descartar una propuesta del asistente (CA-4.3). Al confirmar, lo propuesto se crea con la sesión
 * del usuario: la RLS decide (un becario no crea plazos ni cambia la memoria). Los datos se vuelven a validar
 * con el esquema de la herramienta que los propuso, por si la fila se hubiera alterado.
 */

export type Propuesta = {
  id: string;
  conversacion_id: string;
  expediente_id: string | null;
  tipo: "anotacion" | "plazo" | "tarea" | "borrador" | "memoria" | "evento";
  datos: Record<string, unknown>;
  estado: "pendiente" | "confirmada" | "descartada";
  resultado: string | null;
};

type Resultado = { ok: true; mensaje: string; expedienteId?: string | null } | { ok: false; motivo: string };

const SIN_PERMISO = "No tienes permiso para esto en ese expediente: pídeselo a un abogado o a un socio.";

async function crearLoPropuesto(supabase: SupabaseClient, usuarioId: string, p: Propuesta, datos: Record<string, unknown>): Promise<Resultado> {
  switch (p.tipo) {
    case "anotacion": {
      const { error } = await supabase.from("actuaciones").insert({ expediente_id: datos.expediente_id, tipo: datos.tipo, texto: datos.texto });
      return error ? { ok: false, motivo: SIN_PERMISO } : { ok: true, mensaje: "Anotado en la bitácora." };
    }
    case "plazo": {
      const r = await guardarPlazo(
        supabase,
        usuarioId,
        {
          expediente_id: datos.expediente_id as string,
          descripcion: datos.descripcion as string,
          jurisdiccion: datos.jurisdiccion as never,
          variante: datos.variante as never,
          fecha_inicio: datos.fecha_notificacion as string,
          duracion: datos.duracion as number,
          unidad: datos.unidad as never,
          // «ia_confirmada» exige un documento con el plazo detectado (capa 3). Una fila de propuestas_ia no
          // prueba que la propusiera el modelo (la sesión del navegador también puede insertarla): el plazo
          // queda como del usuario que lo confirma, y la propuesta sigue en propuestas_ia como rastro.
          origen: "usuario",
        },
      );
      return r.ok ? { ok: true, mensaje: "Plazo creado." } : { ok: false, motivo: r.motivo };
    }
    case "tarea": {
      const { error } = await supabase.from("tareas").insert({
        titulo: datos.titulo,
        expediente_id: datos.expediente_id ?? null,
        responsable_id: datos.responsable_id,
        prioridad: datos.prioridad ?? "media",
        fecha_limite: datos.fecha_limite ?? null,
      });
      return error ? { ok: false, motivo: "No se ha podido crear la tarea (¿el responsable es del despacho y ves el expediente?)." } : { ok: true, mensaje: "Tarea creada." };
    }
    case "borrador":
      return { ok: true, mensaje: "Borrador aceptado: cópialo y envíalo tú. Toga no envía nada." };
    case "memoria": {
      const { data, error } = await supabase.from("expedientes").update({ memoria: datos.memoria }).eq("id", datos.expediente_id as string).select("id");
      return error || !data?.length ? { ok: false, motivo: SIN_PERMISO } : { ok: true, mensaje: "Memoria actualizada." };
    }
    case "evento":
      return crearOMoverEvento(supabase, datos, p.expediente_id);
  }
}

/**
 * Señalamiento o cita propuesto por un dictado. Crear inserta; mover cambia la fecha (y el fin, con la misma
 * duración) solo si el evento sigue donde estaba al proponerlo: si alguien lo ha cambiado entretanto, no se pisa.
 * La RLS de eventos decide quién puede (socio y abogado; la becaria, no).
 */
async function crearOMoverEvento(supabase: SupabaseClient, datos: Record<string, unknown>, expedienteId: string | null): Promise<Resultado> {
  const inicio = instanteMadrid(datos.fecha as string, datos.hora as string);
  const cuando = fechaHoraLegible(datos.fecha as string, datos.hora as string);
  if (new Date(inicio).getTime() <= Date.now()) return { ok: false, motivo: "Esa fecha ya ha pasado: descarta la propuesta y vuelve a dictarla." };
  const nombre = datos.tipo === "cita" ? "Cita" : "Señalamiento";
  if (datos.accion === "crear") {
    const { error } = await supabase.from("eventos").insert({
      expediente_id: datos.expediente_id ?? null,
      tipo: datos.tipo,
      titulo: datos.titulo,
      inicio,
      lugar: datos.lugar ?? null,
    });
    return error ? { ok: false, motivo: SIN_PERMISO } : { ok: true, mensaje: `${nombre} en la agenda: ${cuando}.` };
  }
  const { data: e } = await supabase.from("eventos").select("id, expediente_id, inicio, fin").eq("id", datos.evento_id as string).is("deleted_at", null).maybeSingle();
  const actual = e as { id: string; expediente_id: string | null; inicio: string; fin: string | null } | null;
  if (!actual) return { ok: false, motivo: "Ese evento ya no está en la agenda o no lo ves." };
  // Si entretanto lo han pasado a otro expediente, la propuesta (que se enseñó como de este) ya no vale.
  const otroExpediente = (actual.expediente_id ?? null) !== (expedienteId ?? null);
  if (otroExpediente || new Date(actual.inicio).getTime() !== new Date(datos.inicio_anterior as string).getTime()) {
    return { ok: false, motivo: "El evento ha cambiado desde que se propuso: revisa la agenda y descarta esta propuesta." };
  }
  const fin = actual.fin ? new Date(new Date(inicio).getTime() + (new Date(actual.fin).getTime() - new Date(actual.inicio).getTime())).toISOString() : null;
  const { data, error } = await supabase.from("eventos").update({ inicio, fin, ...(datos.lugar ? { lugar: datos.lugar } : {}) }).eq("id", actual.id).select("id");
  return error || !data?.length ? { ok: false, motivo: SIN_PERMISO } : { ok: true, mensaje: `${nombre} movido al ${cuando}.` };
}

export async function resolverPropuesta(supabase: SupabaseClient, usuarioId: string, id: string, decision: "confirmar" | "descartar"): Promise<Resultado> {
  const { data } = await supabase.from("propuestas_ia").select("id, conversacion_id, expediente_id, tipo, datos, estado, resultado").eq("id", id).maybeSingle();
  const p = data as Propuesta | null;
  if (!p) return { ok: false, motivo: "La propuesta no existe." };
  if (p.estado !== "pendiente") return { ok: false, motivo: "Esta propuesta ya está resuelta." };

  if (decision === "descartar") {
    const { error } = await supabase.from("propuestas_ia").update({ estado: "descartada" }).eq("id", id).eq("estado", "pendiente");
    return error ? { ok: false, motivo: "No se ha podido descartar." } : { ok: true, mensaje: "Descartada." };
  }

  const herramienta = HERRAMIENTAS.find((h) => h.nombre === `proponer_${p.tipo}`);
  const datos = herramienta?.argumentos.safeParse(p.datos);
  if (!herramienta || !datos?.success) return { ok: false, motivo: "La propuesta no es válida." };
  // Primero se reclama (solo una petición pasa de «pendiente» a «confirmada»): dos clics no crean dos veces.
  const { data: reclamada } = await supabase.from("propuestas_ia").update({ estado: "confirmada" }).eq("id", id).eq("estado", "pendiente").select("id");
  if (!reclamada?.length) return { ok: false, motivo: "Esta propuesta ya está resuelta." };
  const r = await crearLoPropuesto(supabase, usuarioId, p, datos.data as Record<string, unknown>);
  if (!r.ok) {
    await supabase.from("propuestas_ia").update({ estado: "pendiente" }).eq("id", id).eq("estado", "confirmada").is("resultado", null);
    return r;
  }
  await supabase.from("propuestas_ia").update({ resultado: r.mensaje }).eq("id", id);
  return { ...r, expedienteId: p.expediente_id };
}
