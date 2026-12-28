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

/** Días entre dos fechas AAAA-MM-DD (negativo si `fecha` ya pasó). */
export function diasHasta(fecha: string, hoy: string): number {
  return Math.round((Date.parse(`${fecha}T12:00:00Z`) - Date.parse(`${hoy}T12:00:00Z`)) / 86_400_000);
}

/** La parte de un plazo ya consumida (de 0 a 1), en días naturales desde que empezó a correr hasta que vence. */
export function transcurrido(inicio: string, vencimiento: string, hoy: string): number {
  const total = diasHasta(vencimiento, inicio);
  if (total <= 0) return hoy >= vencimiento ? 1 : 0;
  return Math.min(1, Math.max(0, diasHasta(hoy, inicio) / total));
}

/**
 * Lo único que va en la tarjeta negra de «Hoy»: el plazo vencido más antiguo; si no hay, el de hoy o el siguiente.
 * Solo plazos, que son lo que no se puede dejar pasar.
 */
export function destacado(elementos: ElementoHoy[], hoy: string): { elemento: ElementoHoy; dias: number } | null {
  const plazo = elementos.filter((e) => e.tipo === "plazo").sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  return plazo ? { elemento: plazo, dias: diasHasta(plazo.fecha, hoy) } : null;
}

export function textoDias(dias: number): string {
  if (dias === -1) return "Vencido ayer";
  if (dias < 0) return `Vencido hace ${-dias} días`;
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  return `Vence en ${dias} días`;
}

const DIA_SEMANA = new Intl.DateTimeFormat("es-ES", { weekday: "long", timeZone: "UTC" });

/** «Hoy», «Mañana» o el día de la semana con mayúscula. */
export function etiquetaDia(fecha: string, hoy: string): string {
  if (fecha === hoy) return "Hoy";
  if (fecha === sumarDias(hoy, 1)) return "Mañana";
  const d = DIA_SEMANA.format(new Date(`${fecha}T12:00:00Z`));
  return d.charAt(0).toUpperCase() + d.slice(1);
}

/** El primer elemento de un tipo entre hoy y dentro de 7 días, para el pie de las tarjetas. */
export function primero(elementos: ElementoHoy[], tipo: TipoHoy, hoy: string): ElementoHoy | null {
  const fin = sumarDias(hoy, 7);
  return (
    elementos
      .filter((e) => e.tipo === tipo && e.fecha >= hoy && e.fecha <= fin)
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? "").localeCompare(b.hora ?? ""))[0] ?? null
  );
}

const FECHA_HOY = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** La fecha junto al título de «Hoy», sin el año: «lunes, 28 de diciembre». */
export function fechaHoy(hoy: string): string {
  return FECHA_HOY.format(new Date(`${hoy}T12:00:00Z`));
}

/** Cómo viene la semana, para el titular de Hoy: según cuánto vence o se celebra en los próximos 7 días. */
export function ritmo(n: number): "tranquila" | "con ritmo" | "intensa" {
  return n <= 2 ? "tranquila" : n <= 5 ? "con ritmo" : "intensa";
}

/** Los siete días (de lunes a domingo) de la semana que contiene `dia`. */
export function semanaDe(dia: string): string[] {
  const dow = (new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => sumarDias(dia, i - dow));
}
