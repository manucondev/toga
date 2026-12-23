/**
 * Esquema del expediente (CA-1.3, CA-9.3): mismo esquema en el formulario y en la Server Action.
 * El número AAAA/NNNN no se pide: lo asigna la base de datos.
 */
import { z } from "zod";
import { opcional } from "./comun";

export const JURISDICCIONES_VALIDAS = ["civil", "penal", "social", "contencioso", "administrativo"] as const;
export const ESTADOS_VALIDOS = ["abierto", "en_tramite", "suspendido", "cerrado"] as const;

export const esquemaExpediente = z.object({
  cliente_id: z.uuid({ error: "Elige el cliente del expediente." }),
  titulo: z.string({ error: "Escribe un título que identifique el asunto." }).trim().min(1, "Escribe un título que identifique el asunto."),
  materia: z
    .string({ error: "Indica la materia (por ejemplo, Despido o Familia)." })
    .trim()
    .min(1, "Indica la materia (por ejemplo, Despido o Familia)."),
  jurisdiccion: z.enum(JURISDICCIONES_VALIDAS, { error: "Elige la jurisdicción." }),
  estado: opcional(z.enum(ESTADOS_VALIDOS, { error: "Elige un estado de la lista." })).transform((v) => v ?? "abierto"),
  organo_judicial: opcional(z.string().max(200, "El nombre del órgano es demasiado largo.")),
  numero_autos: opcional(z.string().max(100, "El número de autos es demasiado largo.")),
  responsable_id: opcional(z.uuid({ error: "Elige un responsable de la lista." })),
  // Casilla de formulario: llega "on" si está marcada y no llega si no.
  confidencial: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
});

export type DatosExpediente = z.infer<typeof esquemaExpediente>;
