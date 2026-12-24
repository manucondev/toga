import type { SupabaseClient } from "@supabase/supabase-js";
import type { Coincidencia } from "./mensajes";

/** Coincidencias por DNI exacto o nombre similar entre clientes y partes del despacho (CA-1.13). */
export async function buscarCoincidencias(
  supabase: SupabaseClient,
  nombre: string,
  documento: string | null,
  expedienteId: string | null = null,
): Promise<Coincidencia[]> {
  const { data, error } = await supabase.rpc("buscar_conflictos", {
    p_nombre: nombre,
    p_documento: documento,
    p_expediente: expedienteId,
  });
  if (error) throw new Error(`No se ha podido comprobar el conflicto de intereses: ${error.message}`);
  return (data ?? []) as Coincidencia[];
}

/** Deja la decisión de continuar en la bitácora de cada expediente indicado, como actuación del sistema (CA-1.14). */
export async function registrarDecision(supabase: SupabaseClient, expedientes: string[], texto: string) {
  const unicos = [...new Set(expedientes)];
  if (unicos.length === 0) return;
  const { error } = await supabase.from("actuaciones").insert(unicos.map((expediente_id) => ({ expediente_id, tipo: "sistema", texto })));
  if (error) throw new Error(`No se ha podido registrar la decisión en la bitácora: ${error.message}`);
}

/**
 * Si el alta del cliente dejó una decisión sin asunto donde anotarla (coincidía solo con otro cliente), la anota en
 * la bitácora del expediente que se acaba de abrir y la da por registrada (CA-1.14).
 */
export async function registrarDecisionPendiente(supabase: SupabaseClient, clienteId: string, expedienteId: string) {
  const { data, error } = await supabase.from("clientes").select("decision_conflicto_pendiente").eq("id", clienteId).single();
  if (error) throw new Error(`No se ha podido leer la decisión pendiente del cliente: ${error.message}`);
  const texto = data?.decision_conflicto_pendiente as string | null;
  if (!texto) return;
  await registrarDecision(supabase, [expedienteId], texto);
  const { error: errorLimpiar } = await supabase.from("clientes").update({ decision_conflicto_pendiente: null }).eq("id", clienteId);
  if (errorLimpiar) throw new Error(`No se ha podido marcar la decisión como registrada: ${errorLimpiar.message}`);
}

/** Valores enviados en un formulario, para volver a mostrarlos (y reenviarlos) junto al aviso. */
export function valoresDe(formulario: FormData): Record<string, string> {
  const valores: Record<string, string> = {};
  for (const [k, v] of formulario) if (typeof v === "string" && k !== "confirmar" && !k.startsWith("$")) valores[k] = v;
  return valores;
}
