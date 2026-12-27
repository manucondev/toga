import type { Extraccion, TipoDocumental } from "@/lib/ai/extraccion/esquema";

/**
 * Puntuación de la eval de extracción (CA-2.7). Por caso y campo, de 0 a 1, o null si el campo no aplica
 * (el documento no lo menciona). Las fechas, partes e importes esperados se puntúan por exhaustividad: qué
 * parte de lo esperado aparece en lo obtenido, como conjunto y sin depender del orden. Que el modelo añada
 * fechas o partes que el caso no lista no penaliza: el caso solo sabe lo que el generador escribió seguro.
 */
export type Esperado = {
  tipo_documental: TipoDocumental;
  fechas: string[];
  partes: string[];
  organo: string | null;
  numero_autos: string | null;
  importes: number[];
};

export const CAMPOS = ["tipo_documental", "fechas", "partes", "organo", "numero_autos", "importes"] as const;
export type Campo = (typeof CAMPOS)[number];
export type PuntuacionCaso = Record<Campo, number | null>;

function proporcion<T>(esperados: T[], hay: (e: T) => boolean): number | null {
  if (esperados.length === 0) return null;
  return esperados.filter(hay).length / esperados.length;
}

/** Minúsculas, sin tildes, «n.º»/«nº» igual, solo letras, cifras y espacios. */
function normal(v: string): string {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/n\.?\s*[ºo°]/g, "num")
    .replace(/[^a-z0-9/ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const contiene = (a: string, b: string) => normal(a).includes(normal(b)) || normal(b).includes(normal(a));

/** El número de autos se compara por su núcleo «NNN/AAAA»: la clase del procedimiento varía al escribirla. */
const nucleoAutos = (v: string) => /\d+\/\d{4}/.exec(v)?.[0] ?? normal(v);

export function puntuarCaso(esperado: Esperado, obtenido: Extraccion | null): PuntuacionCaso {
  const fechas = new Set(obtenido?.fechas.map((f) => f.fecha) ?? []);
  const nombres = obtenido?.partes.map((p) => p.nombre) ?? [];
  const cantidades = obtenido?.importes.map((m) => m.cantidad) ?? [];
  const uno = (esperado: string | null, hay: (e: string) => boolean) => (esperado === null ? null : hay(esperado) ? 1 : 0);
  return {
    tipo_documental: obtenido?.tipo_documental === esperado.tipo_documental ? 1 : 0,
    fechas: proporcion([...new Set(esperado.fechas)], (f) => fechas.has(f)),
    partes: proporcion(esperado.partes, (p) => nombres.some((n) => contiene(n, p))),
    organo: uno(esperado.organo, (o) => !!obtenido?.organo && contiene(obtenido.organo, o)),
    numero_autos: uno(esperado.numero_autos, (a) => !!obtenido?.numero_autos && nucleoAutos(obtenido.numero_autos) === nucleoAutos(a)),
    importes: proporcion(esperado.importes, (i) => cantidades.some((c) => Math.abs(c - i) < 0.01)),
  };
}

export type Resumen = Record<Campo, number | null>;

/** Precisión media por campo, contando solo los casos donde el campo aplica. */
export function resumir(casos: PuntuacionCaso[]): Resumen {
  const r = {} as Resumen;
  for (const campo of CAMPOS) {
    const valores = casos.map((c) => c[campo]).filter((v): v is number => v !== null);
    r[campo] = valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null;
  }
  return r;
}

/** Umbral para cerrar la capa (CA-2.7): tipo documental ≥ 90 % y fechas ≥ 85 %. */
export const UMBRALES: Partial<Record<Campo, number>> = { tipo_documental: 0.9, fechas: 0.85 };

export function codigoSalida(r: Resumen): 0 | 1 {
  const EPS = 1e-9;
  return Object.entries(UMBRALES).every(([campo, minimo]) => (r[campo as Campo] ?? 0) + EPS >= minimo!) ? 0 : 1;
}
