import type { SupabaseClient } from "@supabase/supabase-js";
import { HERRAMIENTAS } from "@/lib/ai/asistente/herramientas";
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
  tipo: "anotacion" | "plazo" | "tarea" | "borrador" | "memoria";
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
  }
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
