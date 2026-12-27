/** Resumen del análisis de una importación (importacion_analizar, SQL). */
export type Resumen = { filas: number; clientes_nuevos: number; duplicados: number; expedientes: number; sin_cliente: number; errores: number };

export type FilaAnalizada = {
  fila: number;
  estado: "ok" | "error" | "sin_cliente";
  grupo?: number;
  duplicado?: string | null;
  motivo?: string;
  errores?: Array<{ campo: string; mensaje: string }>;
  expediente?: { titulo: string | null } | null;
};

export type Analisis = { resumen: Resumen; filas: FilaAnalizada[]; grupos: Array<{ grupo: number; cliente: { nombre: string | null }; existente_id: string | null; existente_nombre: string | null }> };

const n = (v: number, uno: string, varios: string) => `${v} ${v === 1 ? uno : varios}`;

/** «32 filas · 3 duplicados que se fusionarán · 1 expediente sin cliente que no se importará» (CA-5.4). */
export function textoInforme(r: Resumen): string {
  return [
    n(r.filas, "fila", "filas"),
    n(r.clientes_nuevos, "cliente nuevo", "clientes nuevos"),
    n(r.expedientes, "expediente", "expedientes"),
    r.duplicados ? n(r.duplicados, "duplicado que se fusionará", "duplicados que se fusionarán") : null,
    r.sin_cliente ? n(r.sin_cliente, "expediente sin cliente que no se importará", "expedientes sin cliente que no se importarán") : null,
    r.errores ? n(r.errores, "fila con errores que no se importará", "filas con errores que no se importarán") : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
