import { z } from "zod";
import { ESTADOS_VALIDOS, JURISDICCIONES_VALIDAS } from "@/lib/esquemas/expediente";

export type FiltrosExpedientes = {
  estado?: (typeof ESTADOS_VALIDOS)[number];
  materia?: string;
  jurisdiccion?: (typeof JURISDICCIONES_VALIDAS)[number];
  responsable?: string;
};

type Parametros = Record<string, string | string[] | undefined>;

const primero = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Filtros de la lista de expedientes a partir de la URL (CA-1.5). Lo que no es válido se ignora. */
export function leerFiltros(p: Parametros): FiltrosExpedientes {
  const filtros: FiltrosExpedientes = {};
  const estado = z.enum(ESTADOS_VALIDOS).safeParse(primero(p.estado));
  if (estado.success) filtros.estado = estado.data;
  const jurisdiccion = z.enum(JURISDICCIONES_VALIDAS).safeParse(primero(p.jurisdiccion));
  if (jurisdiccion.success) filtros.jurisdiccion = jurisdiccion.data;
  const responsable = z.uuid().safeParse(primero(p.responsable));
  if (responsable.success) filtros.responsable = responsable.data;
  const materia = primero(p.materia)?.trim().slice(0, 100);
  if (materia) filtros.materia = materia;
  return filtros;
}
