import type { SupabaseClient } from "@supabase/supabase-js";
import { leerDocumento, limiteColgada, type ResultadoLectura } from "@/lib/ai/extraccion/leer";
import type { Proveedor } from "@/lib/ai/proveedor";

/**
 * Lee con IA los documentos que siguen en `pendiente` (CA-2.12), uno tras otro, con la sesión del usuario que
 * se pase (RLS). También los que llevan más de 5 minutos en `leyendo` (after() murió a mitad, CA-2.1). Lo leído,
 * revisado o en error no se toca. Idempotente: una segunda pasada
 * no encuentra nada que leer. Lo usa el workflow «Desplegar base de datos» para que la demo no empiece vacía.
 */
export async function leerPendientes(
  supabase: SupabaseClient,
  usuarioId: string,
  proveedor: Proveedor,
  opciones: { dormir?: (ms: number) => Promise<void>; limite?: number; origen?: "app" | "seed" } = {},
): Promise<Record<ResultadoLectura["estado"], number>> {
  const { data, error } = await supabase
    .from("documentos")
    .select("id")
    .or(`estado_lectura.eq.pendiente,and(estado_lectura.eq.leyendo,updated_at.lt.${limiteColgada()})`)
    .is("deleted_at", null)
    .order("created_at")
    .limit(opciones.limite ?? 200);
  if (error) throw new Error(`No se han podido buscar los documentos pendientes: ${error.message}`);
  const cuenta = { leido: 0, error: 0, omitido: 0 };
  for (const { id } of data ?? []) {
    const r = await leerDocumento(id, { supabase, usuarioId, proveedor, dormir: opciones.dormir, origen: opciones.origen });
    cuenta[r.estado]++;
  }
  return cuenta;
}
