import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod/v4";

/**
 * Ejecución de una herramienta pedida por el modelo (CA-4.5). Los argumentos son entrada no fiable (spec §7.4):
 * se validan con el esquema Zod de la herramienta y, si no pasan, se devuelve el error al modelo sin ejecutar
 * nada. Un nombre que no está en el registro tampoco ejecuta nada.
 */

export type ContextoHerramienta = {
  /** Cliente de Supabase con la sesión del usuario que chatea: la RLS decide qué ve y qué puede proponer (CA-4.6). */
  supabase: SupabaseClient;
  usuarioId: string;
  conversacionId: string;
  expedienteId: string | null;
  /** Día de hoy en Madrid (AAAA-MM-DD). Por defecto, el del reloj: se fija en los tests. */
  hoy?: string;
  /**
   * Expediente fijado por un dictado hecho desde su ficha («Salgo del juzgado»): las propuestas solo pueden ir a
   * ese expediente, aunque el texto mencione otro.
   */
  expedienteFijo?: string | null;
};

export type Herramienta<S extends z.ZodType = z.ZodType> = {
  nombre: string;
  descripcion: string;
  tipo: "lectura" | "propuesta";
  argumentos: S;
  ejecutar: (args: z.output<S>, ctx: ContextoHerramienta) => Promise<unknown>;
};

export type ResultadoHerramienta = { esError: boolean; contenido: string };

/** Error pensado para el modelo: su mensaje se le devuelve tal cual (sin detalles internos). */
export class ErrorHerramienta extends Error {}

export async function ejecutarHerramienta(
  nombre: string,
  entrada: unknown,
  ctx: ContextoHerramienta,
  registro: ReadonlyArray<Herramienta>,
): Promise<ResultadoHerramienta> {
  const h = registro.find((x) => x.nombre === nombre);
  if (!h) return { esError: true, contenido: `La herramienta «${nombre}» no existe. Usa solo las herramientas disponibles.` };
  const args = h.argumentos.safeParse(entrada);
  if (!args.success) {
    const motivos = args.error.issues.map((i) => `${i.path.join(".") || "(argumentos)"}: ${i.message}`).join("; ");
    return { esError: true, contenido: `Argumentos no válidos para «${nombre}»: ${motivos}. No se ha ejecutado nada.` };
  }
  try {
    const resultado = await h.ejecutar(args.data, ctx);
    return { esError: false, contenido: JSON.stringify(resultado ?? null) };
  } catch (e) {
    if (e instanceof ErrorHerramienta) return { esError: true, contenido: e.message };
    return { esError: true, contenido: `No se ha podido ejecutar «${nombre}». Prueba de otra forma o dilo al usuario.` };
  }
}
