import { z } from "zod";

/** Campo de formulario opcional: vacío, solo espacios o ausente cuentan como "sin valor". */
export function opcional<T extends z.ZodType>(esquema: T) {
  return z.preprocess(
    (v) => (v === null || v === undefined || (typeof v === "string" && v.trim() === "") ? undefined : typeof v === "string" ? v.trim() : v),
    esquema.optional(),
  );
}
