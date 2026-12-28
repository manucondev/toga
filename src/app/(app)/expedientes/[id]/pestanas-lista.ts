/** Las pestañas de la ficha del expediente, en el orden en que se ven (B15). */
export const PESTANAS = ["resumen", "documentos", "plazos", "bitacora"] as const;
export type Pestana = (typeof PESTANAS)[number];
