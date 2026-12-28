import { diaCorto, diaMadrid, hoyMadrid, horaMadrid, sumarDias } from "@/lib/agenda/fechas";

/** Una fila del historial del asistente (B10): título, expediente (o «General») y fecha corta. */
export type FilaHistorial = {
  id: string;
  titulo: string;
  numero: string | null;
  cuando: string;
  pendientes: number;
};

type Conversacion = { id: string; titulo: string; updated_at: string; expedientes: { numero: string } | { numero: string }[] | null };

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** «10:24» si es de hoy, «ayer», «lun 21» en la última semana y «21 dic» (con año si no es este) antes. */
export function fechaRelativa(iso: string, ahora = new Date()): string {
  const hoy = hoyMadrid(ahora);
  const dia = diaMadrid(iso);
  if (dia === hoy) return horaMadrid(iso);
  if (dia === sumarDias(hoy, -1)) return "ayer";
  if (dia > sumarDias(hoy, -7)) return `${DIAS[new Date(`${dia}T12:00:00Z`).getUTCDay()]} ${Number(dia.slice(8))}`;
  return diaCorto(dia, hoy);
}

/**
 * Las conversaciones con propuestas pendientes primero (son las que piden algo), y dentro de cada grupo, la más
 * reciente arriba. `pendientes`: cuántas propuestas pendientes tiene cada conversación.
 */
export function historial(conversaciones: Conversacion[], pendientes: Map<string, number>, ahora = new Date()): FilaHistorial[] {
  return [...conversaciones]
    .sort((a, b) => Number((pendientes.get(b.id) ?? 0) > 0) - Number((pendientes.get(a.id) ?? 0) > 0) || b.updated_at.localeCompare(a.updated_at))
    .map((c) => {
      const exp = Array.isArray(c.expedientes) ? c.expedientes[0] : c.expedientes;
      return { id: c.id, titulo: c.titulo, numero: exp?.numero ?? null, cuando: fechaRelativa(c.updated_at, ahora), pendientes: pendientes.get(c.id) ?? 0 };
    });
}
