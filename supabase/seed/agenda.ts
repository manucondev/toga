/**
 * Capa 3 · Festivos (CA-3.5) y agenda de demo: plazos, señalamientos, citas y tareas. Datos ficticios.
 * Las fechas de la demo se calculan respecto al día en que se ejecuta el seed por primera vez, para que el
 * panel de inicio tenga plazos que vencen esta semana. Idempotente: ids deterministas.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { calcularPlazo, type Jurisdiccion, type Unidad, type Variante } from "../../src/lib/plazos/calcular.ts";
import { FESTIVOS_SEVILLA } from "../../src/lib/plazos/festivos-sevilla.ts";

type Usuarios = { socia: string; abogado: string; becaria: string };

export const COMUNIDAD_DEMO = "Andalucía";
export const MUNICIPIO_DEMO = "Sevilla";

function hoyMas(dias: number, base = new Date()): string {
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + dias, 12));
  return d.toISOString().slice(0, 10);
}

type PlazoDemo = {
  clave: string; expediente: string; descripcion: string; jurisdiccion: Jurisdiccion; variante?: Variante;
  /** días antes de hoy en que se notificó */ notificadoHaceDias: number; duracion: number; unidad: Unidad; responsable: keyof Usuarios;
};

const PLAZOS: PlazoDemo[] = [
  { clave: "P01", expediente: "E01", descripcion: "Escrito de conclusiones", jurisdiccion: "civil", notificadoHaceDias: 12, duracion: 10, unidad: "dias", responsable: "socia" },
  { clave: "P02", expediente: "E05", descripcion: "Papeleta de conciliación (despido)", jurisdiccion: "social", variante: "agosto_habil", notificadoHaceDias: 16, duracion: 20, unidad: "dias", responsable: "abogado" },
  { clave: "P03", expediente: "E12", descripcion: "Recurso contencioso-administrativo contra la denegación", jurisdiccion: "contencioso", notificadoHaceDias: 40, duracion: 2, unidad: "meses", responsable: "abogado" },
  { clave: "P04", expediente: "E20", descripcion: "Oposición al desahucio: contestación del demandado", jurisdiccion: "civil", notificadoHaceDias: 3, duracion: 10, unidad: "dias", responsable: "abogado" },
  { clave: "P05", expediente: "E03", descripcion: "Alegaciones a la propuesta de sanción", jurisdiccion: "administrativo", notificadoHaceDias: 6, duracion: 10, unidad: "dias", responsable: "abogado" },
  { clave: "P06", expediente: "E11", descripcion: "Escrito de acusación", jurisdiccion: "penal", notificadoHaceDias: 2, duracion: 10, unidad: "dias", responsable: "socia" },
];

type EventoDemo = { clave: string; expediente: string | null; tipo: "senalamiento" | "cita"; titulo: string; enDias: number; hora: string; lugar: string };

const EVENTOS: EventoDemo[] = [
  { clave: "V01", expediente: "E01", tipo: "senalamiento", titulo: "Audiencia previa", enDias: 2, hora: "10:00", lugar: "Juzgado de Primera Instancia n.º 5 de Sevilla, sala 3" },
  { clave: "V02", expediente: "E05", tipo: "senalamiento", titulo: "Acto de conciliación y juicio", enDias: 6, hora: "11:30", lugar: "Juzgado de lo Social n.º 2 de Sevilla" },
  { clave: "V03", expediente: "E02", tipo: "cita", titulo: "Reunión con la clienta: convenio regulador", enDias: 1, hora: "17:00", lugar: "Despacho" },
  { clave: "V04", expediente: "E18", tipo: "senalamiento", titulo: "Juicio rápido", enDias: 9, hora: "09:30", lugar: "Juzgado de lo Penal n.º 4 de Sevilla" },
  { clave: "V05", expediente: null, tipo: "cita", titulo: "Reunión de equipo", enDias: 3, hora: "09:00", lugar: "Despacho" },
];

type TareaDemo = { clave: string; expediente: string | null; titulo: string; responsable: keyof Usuarios; prioridad: "baja" | "media" | "alta"; enDias: number | null };

const TAREAS: TareaDemo[] = [
  { clave: "T01", expediente: "E01", titulo: "Preparar el interrogatorio de la audiencia previa", responsable: "socia", prioridad: "alta", enDias: 1 },
  { clave: "T02", expediente: "E05", titulo: "Pedir al cliente las nóminas de los últimos 12 meses", responsable: "abogado", prioridad: "alta", enDias: 2 },
  { clave: "T03", expediente: "E20", titulo: "Revisar la contestación del arrendatario", responsable: "abogado", prioridad: "media", enDias: 4 },
  { clave: "T04", expediente: "E02", titulo: "Ordenar la documentación del convenio regulador", responsable: "becaria", prioridad: "media", enDias: 1 },
  { clave: "T05", expediente: "E10", titulo: "Escanear las escrituras de la herencia", responsable: "becaria", prioridad: "baja", enDias: 7 },
  { clave: "T06", expediente: null, titulo: "Actualizar la plantilla de hoja de encargo", responsable: "socia", prioridad: "baja", enDias: null },
];

export function filasFestivos() {
  return FESTIVOS_SEVILLA.map((f) => ({
    fecha: f.fecha,
    ambito: f.ambito,
    comunidad: COMUNIDAD_DEMO,
    municipio: f.ambito === "local" ? MUNICIPIO_DEMO : null,
    descripcion: f.descripcion,
    fuente: f.fuente,
  }));
}

export async function sembrarAgenda(
  admin: SupabaseClient,
  despachoId: string,
  usuarios: Usuarios,
  idSemilla: (clave: string) => string,
  insertarFaltan: (admin: SupabaseClient, tabla: string, filas: Array<{ id: string }>) => Promise<number>,
  log: (m: string) => void,
) {
  // Festivos: datos públicos; upsert por su clave natural.
  const { error } = await admin.from("festivos").upsert(filasFestivos(), { onConflict: "fecha,ambito,comunidad,municipio", ignoreDuplicates: true });
  if (error) throw new Error(`festivos: ${error.message}`);

  const plazos = PLAZOS.map((p) => {
    const fechaInicio = hoyMas(-p.notificadoHaceDias);
    const r = calcularPlazo({ jurisdiccion: p.jurisdiccion, variante: p.variante, fechaNotificacion: fechaInicio, duracion: p.duracion, unidad: p.unidad, festivos: FESTIVOS_SEVILLA });
    return {
      id: idSemilla(`plazo:${p.clave}`),
      despacho_id: despachoId,
      expediente_id: idSemilla(`expediente:${p.expediente}`),
      descripcion: p.descripcion,
      jurisdiccion: p.jurisdiccion,
      variante: p.variante ?? null,
      fecha_inicio: fechaInicio,
      duracion: p.duracion,
      unidad: p.unidad,
      vencimiento: r.vencimiento,
      explicacion: r,
      responsable_id: usuarios[p.responsable],
      created_by: usuarios[p.responsable],
    };
  });
  log(`Plazos nuevos: ${await insertarFaltan(admin, "plazos", plazos)}`);

  const eventos = EVENTOS.map((e) => ({
    id: idSemilla(`evento:${e.clave}`),
    despacho_id: despachoId,
    expediente_id: e.expediente ? idSemilla(`expediente:${e.expediente}`) : null,
    tipo: e.tipo,
    titulo: e.titulo,
    inicio: `${hoyMas(e.enDias)}T${e.hora}:00+01:00`,
    lugar: e.lugar,
    created_by: usuarios.socia,
  }));
  log(`Eventos nuevos: ${await insertarFaltan(admin, "eventos", eventos)}`);

  const tareas = TAREAS.map((t) => ({
    id: idSemilla(`tarea:${t.clave}`),
    despacho_id: despachoId,
    expediente_id: t.expediente ? idSemilla(`expediente:${t.expediente}`) : null,
    titulo: t.titulo,
    responsable_id: usuarios[t.responsable],
    prioridad: t.prioridad,
    fecha_limite: t.enDias === null ? null : hoyMas(t.enDias),
    created_by: usuarios.socia,
  }));
  log(`Tareas nuevas: ${await insertarFaltan(admin, "tareas", tareas)}`);
}
