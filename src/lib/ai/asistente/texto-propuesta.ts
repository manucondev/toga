import { diaMadrid, horaMadrid, mayusculaInicial } from "@/lib/agenda/fechas";
import { fechaHoraLegible } from "@/lib/ai/asistente/fechas-dictado";
import type { Propuesta } from "@/lib/ai/asistente/propuestas";
import { calcularPlazo, fechaLegible, type Jurisdiccion, type Unidad, type Variante } from "@/lib/plazos/calcular";
import { TIPOS_ACTUACION } from "@/lib/vocabulario";

/** Lo que la tarjeta de una propuesta enseña además de lo propuesto (B11): a qué expediente va y cuándo vence. */
export type ContextoPropuesta = { expediente: { numero: string; titulo: string } | null; vencimiento: string | null };

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const legible = (v: unknown) => (typeof v === "string" && FECHA.test(v) ? fechaLegible(v) : String(v));

/**
 * El vencimiento de un plazo propuesto, con el mismo calculador que el formulario y los festivos del despacho.
 * Es una vista previa: al confirmar, el servidor lo vuelve a calcular (CA-3.6). null si faltan datos.
 */
export function vencimientoPropuesto(datos: Record<string, unknown>, festivos: { fecha: string; descripcion: string }[]): string | null {
  const { jurisdiccion, variante, fecha_notificacion, duracion, unidad } = datos;
  if (typeof fecha_notificacion !== "string" || !FECHA.test(fecha_notificacion) || typeof duracion !== "number") return null;
  try {
    return calcularPlazo({
      jurisdiccion: jurisdiccion as Jurisdiccion,
      variante: (variante as Variante | undefined) ?? null,
      fechaNotificacion: fecha_notificacion,
      duracion,
      unidad: unidad as Unidad,
      festivos,
    }).vencimiento;
  } catch {
    return null;
  }
}

/** El texto de la propuesta, con las fechas en castellano y el tipo de anotación con su nombre. */
export function cuerpoPropuesta(p: Pick<Propuesta, "tipo" | "datos">, vencimiento: string | null = null): string {
  const d = p.datos as Record<string, string | number | undefined>;
  switch (p.tipo) {
    case "anotacion":
      return `${TIPOS_ACTUACION[d.tipo as keyof typeof TIPOS_ACTUACION] ?? d.tipo}: ${d.texto}`;
    case "plazo": {
      const unidad = d.unidad === "dias" ? "días hábiles" : d.unidad === "meses" ? "meses" : "años";
      const base = `${d.descripcion}: ${d.duracion} ${unidad} desde la notificación del ${legible(d.fecha_notificacion)}.`;
      return vencimiento
        ? `${base}\nVence el ${fechaLegible(vencimiento)}. Toga lo vuelve a calcular al confirmar.`
        : `${base} El vencimiento lo calcula Toga al confirmar.`;
    }
    case "tarea":
      return `${d.titulo}${d.fecha_limite ? ` · antes del ${legible(d.fecha_limite)}` : ""} · prioridad ${d.prioridad ?? "media"}`;
    case "borrador":
      return `${d.clase === "correo" ? "Correo" : "Escrito"}: ${d.asunto}\n\n${d.texto}`;
    case "memoria":
      return String(d.memoria);
    case "evento": {
      const cuando = fechaHoraLegible(String(d.fecha), String(d.hora));
      if (d.accion === "mover") {
        const antes = typeof d.inicio_anterior === "string" ? fechaHoraLegible(diaMadrid(d.inicio_anterior), horaMadrid(d.inicio_anterior)) : "su fecha actual";
        return `${d.titulo}\nDel ${antes} al ${cuando}`;
      }
      return `${d.tipo === "cita" ? "Cita" : "Señalamiento"}: ${d.titulo}\n${mayusculaInicial(cuando)}${d.lugar ? ` · ${d.lugar}` : ""}`;
    }
  }
}

const TITULOS = { anotacion: "Anotación en la bitácora", plazo: "Plazo", tarea: "Tarea", borrador: "Borrador", memoria: "Nueva memoria del expediente" } as const;

/** Cabecera de la tarjeta: en un evento, si es nuevo o se mueve. */
export function tituloPropuesta(p: Pick<Propuesta, "tipo" | "datos">): string {
  if (p.tipo !== "evento") return TITULOS[p.tipo];
  if (p.datos.accion === "mover") return "Mover en la agenda";
  return p.datos.tipo === "cita" ? "Cita nueva en la agenda" : "Señalamiento nuevo en la agenda";
}
