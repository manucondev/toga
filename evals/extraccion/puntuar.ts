import type { Extraccion, TipoDocumental } from "@/lib/ai/extraccion/esquema";
import { fechaLarga } from "../../supabase/seed/documentos";

/**
 * Puntuación de la eval de extracción (CA-2.7). Por caso y campo, de 0 a 1, o null si el campo no aplica
 * (el documento no lo menciona). Las fechas, partes e importes esperados se puntúan por exhaustividad: qué
 * parte de lo esperado aparece en lo obtenido, como conjunto y sin depender del orden. Que el modelo añada
 * fechas o partes que el caso no lista no penaliza si están en el documento: el caso solo sabe lo que el
 * generador escribió seguro. Una fecha que no aparece en el texto del documento en ningún formato es inventada
 * y resta: aciertos / (esperadas + inventadas). Sin texto (PDF escaneado), solo exhaustividad.
 */
export type Esperado = {
  tipo_documental: TipoDocumental;
  fechas: string[];
  partes: string[];
  organo: string | null;
  numero_autos: string | null;
  importes: number[];
  /** CA-3.6: el plazo que concede el documento, «ninguno» si no concede ninguno, o sin puntuar si no aplica. */
  plazo?: { duracion: number; unidad: "dias" | "meses" | "anios" } | "ninguno";
};

export const CAMPOS = ["tipo_documental", "fechas", "partes", "organo", "numero_autos", "importes", "plazo"] as const;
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

/** La fecha (AAAA-MM-DD) aparece en el texto: «5 de marzo de 2026», 05/03/2026, 5/3/2026 o 2026-03-05. */
function fechaEnTexto(iso: string, texto: string): boolean {
  const [a, m, d] = iso.split("-");
  const formas = [iso, fechaLarga(iso), `${d}/${m}/${a}`, `${Number(d)}/${Number(m)}/${a}`];
  const t = texto.toLowerCase().replace(/\s+/g, " ");
  return formas.some((f) => t.includes(f.toLowerCase()));
}

function puntuarFechas(esperadas: string[], obtenidas: Set<string>, texto?: string): number | null {
  if (esperadas.length === 0) return null;
  const aciertos = esperadas.filter((f) => obtenidas.has(f)).length;
  const inventadas = texto === undefined ? 0 : [...obtenidas].filter((f) => !esperadas.includes(f) && !fechaEnTexto(f, texto)).length;
  return aciertos / (esperadas.length + inventadas);
}

export function puntuarCaso(esperado: Esperado, obtenido: Extraccion | null, texto?: string): PuntuacionCaso {
  const fechas = new Set(obtenido?.fechas.map((f) => f.fecha) ?? []);
  const nombres = obtenido?.partes.map((p) => p.nombre) ?? [];
  const cantidades = obtenido?.importes.map((m) => m.cantidad) ?? [];
  const uno = (esperado: string | null, hay: (e: string) => boolean) => (esperado === null ? null : hay(esperado) ? 1 : 0);
  return {
    tipo_documental: obtenido?.tipo_documental === esperado.tipo_documental ? 1 : 0,
    fechas: puntuarFechas([...new Set(esperado.fechas)], fechas, texto),
    partes: proporcion(esperado.partes, (p) => nombres.some((n) => contiene(n, p))),
    organo: uno(esperado.organo, (o) => !!obtenido?.organo && contiene(obtenido.organo, o)),
    numero_autos: uno(esperado.numero_autos, (a) => !!obtenido?.numero_autos && nucleoAutos(obtenido.numero_autos) === nucleoAutos(a)),
    importes: proporcion(esperado.importes, (i) => cantidades.some((c) => Math.abs(c - i) < 0.01)),
    plazo: puntuarPlazo(esperado.plazo, obtenido?.plazo ?? null),
  };
}

function puntuarPlazo(esperado: Esperado["plazo"], obtenido: { duracion: number; unidad: string } | null): number | null {
  if (esperado === undefined) return null;
  if (esperado === "ninguno") return obtenido === null ? 1 : 0;
  return obtenido?.duracion === esperado.duracion && obtenido.unidad === esperado.unidad ? 1 : 0;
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
