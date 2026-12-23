/**
 * Esquema de la ficha de cliente (CA-1.2, CA-9.3): el mismo en el formulario y en la Server Action.
 * Mensajes en español claro, pensados para quien no es técnico.
 */
import { z } from "zod";
import { normalizarDocumentoIdentidad, validarDocumentoIdentidad } from "@/lib/dni";
import { opcional } from "./comun";

export const esquemaCliente = z.object({
  tipo: z.enum(["fisica", "juridica"], { error: "Elige el tipo de cliente." }),
  nombre: z.string().trim().min(1, "Escribe el nombre o la razón social."),
  documento_identidad: opcional(
    z
      .string()
      .refine((v) => validarDocumentoIdentidad(v).valido, "El DNI, NIE o CIF no es válido: revisa los números y la letra.")
      .transform(normalizarDocumentoIdentidad),
  ),
  email: opcional(z.email("El email no tiene un formato válido.")),
  telefono: opcional(z.string().max(40, "El teléfono es demasiado largo.")),
  direccion: opcional(z.string().max(300, "La dirección es demasiado larga.")),
  notas: opcional(z.string().max(5000, "Las notas son demasiado largas.")),
});

export type DatosCliente = z.infer<typeof esquemaCliente>;
