import type { SupabaseClient } from "@supabase/supabase-js";
import { costeEstimado } from "@/lib/ai/coste";

/**
 * Una fila de registro_ia por intento de llamada a un modelo (CA-2.4, CA-7.6). Se escribe con la sesión del
 * usuario: la RLS exige que sea de su despacho y a su nombre. Si no se puede registrar, se lanza: una llamada
 * sin rastro de auditoría no se da por buena.
 */
export type FilaRegistroIa = {
  usuarioId: string;
  expedienteId: string | null;
  documentoId: string | null;
  funcion: "lectura" | "asistente" | "importacion" | "mcp";
  modelo: string;
  tokensEntrada: number;
  tokensSalida: number;
  seudonimizado: boolean;
  resultado: "ok" | "error" | "rechazado";
  detalle?: string | null;
  /** 'seed' solo para las lecturas del seed (CA-6.9): no cuentan para el límite diario. Por defecto, 'app'. */
  origen?: "app" | "seed";
};

export async function registrarLlamada(supabase: SupabaseClient, f: FilaRegistroIa): Promise<void> {
  const { error } = await supabase.from("registro_ia").insert({
    usuario_id: f.usuarioId,
    expediente_id: f.expedienteId,
    documento_id: f.documentoId,
    funcion: f.funcion,
    modelo: f.modelo,
    tokens_entrada: f.tokensEntrada,
    tokens_salida: f.tokensSalida,
    coste_estimado: costeEstimado(f.modelo, f.tokensEntrada, f.tokensSalida),
    seudonimizado: f.seudonimizado,
    resultado: f.resultado,
    detalle: f.detalle?.slice(0, 500) ?? null,
    origen: f.origen ?? "app",
  });
  if (error) throw new Error(`No se pudo escribir en registro_ia: ${error.message}`);
}
