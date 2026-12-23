/** Esquema de una parte del expediente (contrario, perito, testigo…): mismo en formulario y Server Action. */
import { z } from "zod";
import { normalizarDocumentoIdentidad, validarDocumentoIdentidad } from "@/lib/dni";
import { opcional } from "./comun";

export const esquemaParte = z.object({
  expediente_id: z.uuid({ error: "El expediente no existe." }),
  rol: z.enum(["contrario", "procurador_contrario", "perito", "testigo", "otro"], { error: "Elige el papel en el asunto." }),
  nombre: z.string().trim().min(1, "Escribe el nombre o la razón social.").max(300, "El nombre es demasiado largo."),
  documento_identidad: opcional(
    z
      .string()
      .refine((v) => validarDocumentoIdentidad(v).valido, "El DNI, NIE o CIF no es válido: revisa los números y la letra.")
      .transform(normalizarDocumentoIdentidad),
  ),
});
