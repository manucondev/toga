import type { z } from "zod";
import type { Coincidencia } from "@/lib/conflictos/mensajes";

/**
 * Estado que devuelven las Server Actions de formulario: un mensaje por campo y uno general.
 * `conflictos` y `valores`: aviso de conflicto de intereses con los datos enviados (CA-1.14).
 * `mensaje`: el aviso que se enseña al guardar, si dice algo más que «guardado» (B12).
 */
export type EstadoFormulario = { errores: Record<string, string>; conflictos?: Coincidencia[]; valores?: Record<string, string>; ok?: boolean; mensaje?: string };

/** Primer mensaje de cada campo, con la ruta del campo como clave. */
export function erroresDeCampo(error: z.ZodError): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const issue of error.issues) {
    const campo = issue.path.join(".") || "general";
    errores[campo] ??= issue.message;
  }
  return errores;
}

/** Traduce un error de Supabase a un mensaje para el usuario, sin detalles técnicos. */
export function mensajeErrorBaseDeDatos(error: { code?: string } | null, que: string): string {
  if (error?.code === "42501" || error?.code === "PGRST116") return `No tienes permiso para modificar ${que}.`;
  return "No se ha podido guardar. Inténtalo de nuevo en unos segundos.";
}
