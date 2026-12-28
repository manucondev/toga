import { sumarDias } from "@/lib/agenda/fechas";

/** «Hoy» (capa 6): plazos, señalamientos, citas y tareas en una sola lista ordenada por urgencia. Funciones puras. */

export type TipoHoy = "plazo" | "senalamiento" | "cita" | "tarea";
export type Urgencia = "vencido" | "hoy" | "semana" | "despues";

export type ElementoHoy = {
  id: string;
  tipo: TipoHoy;
  /** AAAA-MM-DD en hora de Madrid. */
  fecha: string;
  /** HH:MM, solo señalamientos y citas. */
  hora: string | null;
  titulo: string;
  detalle: string | null;
  expediente: { id: string; numero: string; titulo: string } | null;
  responsable: string | null;
  prioridad: "baja" | "media" | "alta" | null;
};

export type DiaHoy = { fecha: string; urgencia: Urgencia; elementos: ElementoHoy[] };
export type Recuento = { plazosVencidos: number; plazosSemana: number; senalamientosSemana: number; tareas: number };

/** «Esta semana» son los próximos 7 días, hoy incluido. */
export function urgencia(fecha: string, hoy: string): Urgencia {
  if (fecha < hoy) return "vencido";
  if (fecha === hoy) return "hoy";
  return fecha <= sumarDias(hoy, 7) ? "semana" : "despues";
}

const ORDEN_TIPO: Record<TipoHoy, number> = { plazo: 0, senalamiento: 1, cita: 1, tarea: 2 };
const ORDEN_PRIORIDAD = { alta: 0, media: 1, baja: 2 } as const;

function comparar(a: ElementoHoy, b: ElementoHoy) {
  return (
    ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo] ||
    (a.hora ?? "").localeCompare(b.hora ?? "") ||
    ORDEN_PRIORIDAD[a.prioridad ?? "media"] - ORDEN_PRIORIDAD[b.prioridad ?? "media"] ||
    a.titulo.localeCompare(b.titulo, "es")
  );
}

/** Agrupa por día, del más antiguo (lo vencido) al más lejano; dentro del día, plazos, luego por hora, luego tareas. */
export function agruparPorDia(elementos: ElementoHoy[], hoy: string): DiaHoy[] {
  const dias = new Map<string, ElementoHoy[]>();
  for (const e of elementos) dias.set(e.fecha, [...(dias.get(e.fecha) ?? []), e]);
  return [...dias.keys()]
    .sort()
    .map((fecha) => ({ fecha, urgencia: urgencia(fecha, hoy), elementos: dias.get(fecha)!.sort(comparar) }));
}

export function recuento(elementos: ElementoHoy[], hoy: string): Recuento {
  const r: Recuento = { plazosVencidos: 0, plazosSemana: 0, senalamientosSemana: 0, tareas: 0 };
  for (const e of elementos) {
    const u = urgencia(e.fecha, hoy);
    if (e.tipo === "plazo" && u === "vencido") r.plazosVencidos++;
    else if (e.tipo === "plazo" && (u === "hoy" || u === "semana")) r.plazosSemana++;
    else if (e.tipo === "senalamiento" && (u === "hoy" || u === "semana")) r.senalamientosSemana++;
    else if (e.tipo === "tarea" && u !== "despues") r.tareas++;
  }
  return r;
}

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** El principio de la frase que va en rojo («1 plazo vencido»), o null si no hay nada vencido. */
export function textoVencidos(r: Recuento): string | null {
  return r.plazosVencidos ? contar(r.plazosVencidos, "plazo vencido", "plazos vencidos") : null;
}

/** «1 plazo vencido, 3 plazos esta semana, 2 señalamientos y 4 tareas tuyas.» Omite lo que es cero. */
export function frase(r: Recuento): string {
  const partes = [
    textoVencidos(r),
    r.plazosSemana && contar(r.plazosSemana, "plazo esta semana", "plazos esta semana"),
    r.senalamientosSemana && contar(r.senalamientosSemana, "señalamiento", "señalamientos"),
    r.tareas && contar(r.tareas, "tarea tuya", "tareas tuyas"),
  ].filter((p): p is string => Boolean(p));
  if (partes.length === 0) return "Nada vence esta semana.";
  const ultima = partes.pop()!;
  return `${partes.length ? `${partes.join(", ")} y ` : ""}${ultima}.`;
}
