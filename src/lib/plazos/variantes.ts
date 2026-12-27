import type { Jurisdiccion, Variante } from "@/lib/plazos/calcular";

/** La regla especial que admite cada jurisdicción (spec §8), con su texto para el formulario. */
export const VARIANTES: Record<Jurisdiccion, { valor: Variante; etiqueta: string } | null> = {
  civil: { valor: "urgente", etiqueta: "Actuación urgente (agosto hábil, LEC 131.3)" },
  penal: { valor: "instruccion", etiqueta: "Fase de instrucción (todos los días hábiles)" },
  social: { valor: "agosto_habil", etiqueta: "Despido u otra modalidad del art. 43.4 LRJS (agosto y Navidad hábiles)" },
  contencioso: { valor: "derechos_fundamentales", etiqueta: "Protección de derechos fundamentales (agosto hábil, LJCA 128.2)" },
  administrativo: null,
};
