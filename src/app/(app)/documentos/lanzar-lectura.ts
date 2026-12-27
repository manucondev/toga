import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { leerDocumento } from "@/lib/ai/extraccion/leer";
import { elegirProveedor } from "@/lib/ai/proveedor";

/**
 * Programa la lectura con IA para después de responder (next/server `after`), con el cliente de Supabase de
 * la sesión del usuario: nunca service_role, la RLS sigue mandando. `after` es best-effort: si el proceso
 * muere a mitad, el documento queda en `leyendo` y leerDocumento lo da por colgado a los 5 minutos.
 */
export function lanzarLectura(supabase: SupabaseClient, usuarioId: string, documentoId: string): void {
  after(async () => {
    try {
      await leerDocumento(documentoId, { supabase, usuarioId, proveedor: elegirProveedor() });
    } catch (e) {
      console.error("Lectura con IA fallida", { documentoId, error: e instanceof Error ? e.message : String(e) });
    }
  });
}
