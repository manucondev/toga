/** Anotación manual en la bitácora (CA-1.15). "sistema" no se puede elegir: lo escribe la app. */
import { z } from "zod";

export const esquemaAnotacion = z.object({
  expediente_id: z.uuid({ error: "El expediente no existe." }),
  tipo: z.enum(["nota", "llamada", "reunion", "escrito"], { error: "Elige el tipo de anotación." }),
  texto: z.string().trim().min(1, "Escribe la anotación.").max(5000, "La anotación es demasiado larga."),
});
