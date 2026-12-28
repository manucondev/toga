import type { SupabaseClient } from "@supabase/supabase-js";
import { instanteMadrid } from "@/lib/agenda/fechas";
import type { Puertos } from "@/lib/ai/asistente/conversar";
import { ejecutarHerramienta, type Herramienta } from "@/lib/ai/asistente/ejecutar";
import { HERRAMIENTAS } from "@/lib/ai/asistente/herramientas";
import { registrarLlamada } from "@/lib/ai/registro";
import type { Entidad } from "@/lib/ai/seudonimizar";

/** Ráfagas (CA-9.5): como mucho estas llamadas de IA por usuario en el último minuto (TOGA_LIMITE_IA_MINUTO o 15). */
export function limitePorMinuto(entorno: Record<string, string | undefined> = process.env): number {
  const n = Number(entorno.TOGA_LIMITE_IA_MINUTO);
  return Number.isInteger(n) && n > 0 ? n : 15;
}

export async function llamadasUltimoMinuto(supabase: SupabaseClient, usuarioId: string): Promise<number> {
  const { count, error } = await supabase
    .from("registro_ia")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", usuarioId)
    .gte("created_at", new Date(Date.now() - 60_000).toISOString());
  if (error) throw new Error("No se ha podido comprobar el límite de IA.");
  return count ?? 0;
}

/** Llamadas de IA del usuario hoy (día de Madrid), para el límite diario (CA-4.11). Las lecturas del seed no cuentan (CA-6.9). */
export async function llamadasHoy(supabase: SupabaseClient, usuarioId: string, hoy: string): Promise<number> {
  const { count, error } = await supabase
    .from("registro_ia")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", usuarioId)
    .eq("origen", "app")
    .gte("created_at", instanteMadrid(hoy, "00:00"));
  if (error) throw new Error("No se ha podido comprobar el límite diario de IA.");
  return count ?? 0;
}

/**
 * Puertos reales del asistente, siempre con la sesión del usuario que chatea (nunca service_role): lo que la
 * RLS no le deja ver no llega al modelo (CA-4.6), y el registro y el límite son los suyos (CA-4.10, CA-4.11).
 */
export function puertosSupabase(
  supabase: SupabaseClient,
  o: { usuarioId: string; conversacionId: string; expedienteId: string | null; hoy: string; herramientas?: ReadonlyArray<Herramienta>; expedienteFijo?: string | null },
): Puertos {
  return {
    llamadasHoy: () => llamadasHoy(supabase, o.usuarioId, o.hoy),
    entidades: () => entidadesConocidas(supabase),
    registrar(f) {
      return registrarLlamada(supabase, { ...f, usuarioId: o.usuarioId, funcion: "asistente", documentoId: null });
    },
    ejecutar(nombre, entrada) {
      return ejecutarHerramienta(nombre, entrada, { supabase, usuarioId: o.usuarioId, conversacionId: o.conversacionId, expedienteId: o.expedienteId, hoy: o.hoy, expedienteFijo: o.expedienteFijo ?? null }, o.herramientas ?? HERRAMIENTAS);
    },
  };
}

/** Datos de personas que conoce Toga y ve el usuario (RLS): se sustituyen por fichas antes de ir al modelo. */
export async function entidadesConocidas(supabase: SupabaseClient): Promise<Entidad[]> {
  const [clientes, partes] = await Promise.all([
    supabase.from("clientes").select("nombre, documento_identidad, email, telefono, direccion").is("deleted_at", null).limit(2000),
    supabase.from("partes").select("nombre, rol, documento_identidad").is("deleted_at", null).limit(5000),
  ]);
  if (clientes.error || partes.error) throw new Error("No se han podido cargar los datos para seudonimizar.");
  const e: Entidad[] = [];
  for (const c of clientes.data ?? []) {
    e.push({ tipo: "CLIENTE", valor: c.nombre });
    if (c.documento_identidad) e.push({ tipo: "DNI", valor: c.documento_identidad });
    if (c.email) e.push({ tipo: "EMAIL", valor: c.email });
    if (c.telefono) e.push({ tipo: "TELEFONO", valor: c.telefono });
    if (c.direccion) e.push({ tipo: "DIRECCION", valor: c.direccion });
  }
  for (const p of partes.data ?? []) {
    e.push({ tipo: p.rol === "contrario" ? "CONTRARIO" : "PARTE", valor: p.nombre });
    if (p.documento_identidad) e.push({ tipo: "DNI", valor: p.documento_identidad });
  }
  return e;
}
