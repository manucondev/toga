import type { SupabaseClient } from "@supabase/supabase-js";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { limiteDiario } from "@/lib/ai/asistente/conversar";
import { limitePorMinuto, llamadasHoy, llamadasUltimoMinuto } from "@/lib/ai/asistente/servidor";

export type Limites = { diario: number; porMinuto: number };
export type ResultadoLimite = { ok: true } | { ok: false; motivo: string };

/**
 * La lectura de documentos pasa por los mismos límites que el asistente y la importación (M-1, CA-4.11, CA-9.5):
 * llamadas por minuto y por día del usuario, según registro_ia. Si no hay cupo, el documento queda en `error`
 * con el motivo y sin llamar al modelo; «Reintentar» lo vuelve a lanzar cuando lo haya. Las lecturas del seed no
 * pasan por aquí (CA-6.9).
 */
export async function comprobarLimiteLectura(
  supabase: SupabaseClient,
  usuarioId: string,
  documentoId: string,
  limites: Limites = { diario: limiteDiario(), porMinuto: limitePorMinuto() },
): Promise<ResultadoLimite> {
  let motivo: string | null = null;
  if ((await llamadasUltimoMinuto(supabase, usuarioId)) >= limites.porMinuto) {
    motivo = "Demasiadas llamadas a la IA en el último minuto. Espera un momento y pulsa «Reintentar».";
  } else if ((await llamadasHoy(supabase, usuarioId, hoyMadrid())) >= limites.diario) {
    motivo = `Has llegado al límite diario de ${limites.diario} llamadas a la IA. Pulsa «Reintentar» mañana.`;
  }
  if (!motivo) return { ok: true };
  await supabase
    .from("documentos")
    .update({ estado_lectura: "error", error_lectura: motivo })
    .eq("id", documentoId)
    .in("estado_lectura", ["pendiente", "error"])
    .is("deleted_at", null);
  return { ok: false, motivo };
}
