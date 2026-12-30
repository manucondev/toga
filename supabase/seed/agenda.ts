/**
 * Capa 3 · Festivos (CA-3.5) y agenda de demo: plazos, señalamientos, citas y tareas. Datos ficticios.
 * Las fechas de la demo se calculan respecto al día en que se ejecuta el seed por primera vez, para que el
 * panel de inicio tenga plazos que vencen esta semana. Idempotente: ids deterministas.
 * Los señalamientos caen siempre en día hábil para su jurisdicción (calendario de src/lib/plazos) y en el órgano
 * judicial de su expediente; las citas y las tareas, en día laborable (sin sábados, domingos ni festivos).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { calcularPlazo, primerDiaHabil, type Jurisdiccion, type Unidad, type Variante } from "../../src/lib/plazos/calcular.ts";
import { FESTIVOS_SEVILLA } from "../../src/lib/plazos/festivos-sevilla.ts";
import { EXPEDIENTES } from "./datos.ts";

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
  /** la fase ya pasó en el expediente (p. ej. papeleta presentada, sentencia dictada) */ cumplido?: true;
};

const PLAZOS: PlazoDemo[] = [
  { clave: "P01", expediente: "E01", descripcion: "Escrito de conclusiones", jurisdiccion: "civil", notificadoHaceDias: 12, duracion: 10, unidad: "dias", responsable: "socia", cumplido: true },
  { clave: "P02", expediente: "E05", descripcion: "Papeleta de conciliación (despido)", jurisdiccion: "social", variante: "agosto_habil", notificadoHaceDias: 16, duracion: 20, unidad: "dias", responsable: "abogado", cumplido: true },
  { clave: "P03", expediente: "E12", descripcion: "Recurso contencioso-administrativo contra la denegación", jurisdiccion: "contencioso", notificadoHaceDias: 40, duracion: 2, unidad: "meses", responsable: "abogado" },
  { clave: "P04", expediente: "E20", descripcion: "Oposición al desahucio: contestación del demandado", jurisdiccion: "civil", notificadoHaceDias: 3, duracion: 10, unidad: "dias", responsable: "abogado" },
  { clave: "P05", expediente: "E17", descripcion: "Alegaciones a la propuesta de sanción", jurisdiccion: "administrativo", notificadoHaceDias: 6, duracion: 10, unidad: "dias", responsable: "abogado" },
  { clave: "P06", expediente: "E11", descripcion: "Escrito de acusación", jurisdiccion: "penal", notificadoHaceDias: 2, duracion: 10, unidad: "dias", responsable: "socia" },
];

/**
 * Señalamiento: el lugar es el órgano judicial de su expediente (más la sala, si la hay) y la fecha, el primer día
 * hábil desde «enDias» según la jurisdicción del expediente y su variante (un despido admite Navidad; un juicio
 * civil, no). Cita: en el despacho, el primer día laborable.
 */
type EventoDemo =
  | { clave: string; expediente: string; tipo: "senalamiento"; titulo: string; enDias: number; hora: string; sala?: string; variante?: Variante }
  | { clave: string; expediente: string | null; tipo: "cita"; titulo: string; enDias: number; hora: string; lugar: string };

const EVENTOS: EventoDemo[] = [
  { clave: "V01", expediente: "E09", tipo: "senalamiento", titulo: "Audiencia previa", enDias: 2, hora: "10:00", sala: "sala 3" },
  { clave: "V02", expediente: "E05", tipo: "senalamiento", titulo: "Acto de conciliación y juicio", enDias: 6, hora: "11:30", variante: "agosto_habil" },
  { clave: "V03", expediente: "E02", tipo: "cita", titulo: "Reunión con la clienta: convenio regulador", enDias: 1, hora: "17:00", lugar: "Despacho" },
  { clave: "V04", expediente: "E14", tipo: "senalamiento", titulo: "Acto de conciliación y juicio", enDias: 9, hora: "09:30" },
  { clave: "V05", expediente: null, tipo: "cita", titulo: "Reunión de equipo", enDias: 3, hora: "09:00", lugar: "Despacho" },
];

type TareaDemo = { clave: string; expediente: string | null; titulo: string; responsable: keyof Usuarios; prioridad: "baja" | "media" | "alta"; enDias: number | null };

const TAREAS: TareaDemo[] = [
  { clave: "T01", expediente: "E09", titulo: "Preparar la proposición de prueba de la audiencia previa", responsable: "socia", prioridad: "alta", enDias: 1 },
  { clave: "T02", expediente: "E05", titulo: "Pedir al cliente las nóminas de los últimos 12 meses", responsable: "abogado", prioridad: "alta", enDias: 2 },
  { clave: "T03", expediente: "E20", titulo: "Revisar la contestación del arrendatario", responsable: "abogado", prioridad: "media", enDias: 4 },
  { clave: "T04", expediente: "E02", titulo: "Ordenar la documentación del convenio regulador", responsable: "becaria", prioridad: "media", enDias: 1 },
  { clave: "T05", expediente: "E10", titulo: "Escanear las escrituras de la herencia", responsable: "becaria", prioridad: "baja", enDias: 7 },
  { clave: "T06", expediente: null, titulo: "Actualizar la plantilla de hoja de encargo", responsable: "socia", prioridad: "baja", enDias: null },
];

function expediente(clave: string) {
  const e = EXPEDIENTES.find((x) => x.clave === clave);
  if (!e) throw new Error(`agenda de demo: no existe el expediente ${clave}`);
  return e;
}

/** Primer día laborable (sin sábados, domingos ni festivos de Sevilla): para citas y tareas. */
const laborable = (iso: string) => primerDiaHabil(iso, "administrativo", null, FESTIVOS_SEVILLA);

/** Los eventos de la demo con su fecha y lugar resueltos respecto a `base` (el día en que se ejecuta el seed). */
export function eventosDemo(base = new Date()) {
  return EVENTOS.map((e) => {
    if (e.tipo === "cita") return { clave: e.clave, expediente: e.expediente, tipo: e.tipo, titulo: e.titulo, fecha: laborable(hoyMas(e.enDias, base)), hora: e.hora, lugar: e.lugar };
    const exp = expediente(e.expediente);
    if (!exp.organo_judicial) throw new Error(`agenda de demo: ${e.clave} es un señalamiento en un expediente sin órgano judicial`);
    return {
      clave: e.clave, expediente: e.expediente, tipo: e.tipo, titulo: e.titulo,
      fecha: primerDiaHabil(hoyMas(e.enDias, base), exp.jurisdiccion, e.variante, FESTIVOS_SEVILLA),
      hora: e.hora,
      lugar: e.sala ? `${exp.organo_judicial}, ${e.sala}` : exp.organo_judicial,
    };
  });
}

/** Los plazos de la demo con su vencimiento calculado respecto a `base`. */
export function plazosDemo(base = new Date()) {
  return PLAZOS.map((p) => {
    const fechaInicio = hoyMas(-p.notificadoHaceDias, base);
    const resultado = calcularPlazo({ jurisdiccion: p.jurisdiccion, variante: p.variante, fechaNotificacion: fechaInicio, duracion: p.duracion, unidad: p.unidad, festivos: FESTIVOS_SEVILLA });
    return { ...p, fechaInicio, resultado };
  });
}

/** Las tareas de la demo con su fecha límite resuelta respecto a `base`. */
export function tareasDemo(base = new Date()) {
  return TAREAS.map((t) => ({ ...t, fechaLimite: t.enDias === null ? null : laborable(hoyMas(t.enDias, base)) }));
}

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

  const plazos = plazosDemo().map(({ fechaInicio, resultado: r, ...p }) => {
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
      estado: p.cumplido ? "cumplido" : "confirmado",
      created_by: usuarios[p.responsable],
    };
  });
  log(`Plazos nuevos: ${await insertarFaltan(admin, "plazos", plazos)}`);

  const eventos = eventosDemo().map((e) => ({
    id: idSemilla(`evento:${e.clave}`),
    despacho_id: despachoId,
    expediente_id: e.expediente ? idSemilla(`expediente:${e.expediente}`) : null,
    tipo: e.tipo,
    titulo: e.titulo,
    inicio: `${e.fecha}T${e.hora}:00+01:00`,
    lugar: e.lugar,
    created_by: usuarios.socia,
  }));
  log(`Eventos nuevos: ${await insertarFaltan(admin, "eventos", eventos)}`);

  const tareas = tareasDemo().map((t) => ({
    id: idSemilla(`tarea:${t.clave}`),
    despacho_id: despachoId,
    expediente_id: t.expediente ? idSemilla(`expediente:${t.expediente}`) : null,
    titulo: t.titulo,
    responsable_id: usuarios[t.responsable],
    prioridad: t.prioridad,
    fecha_limite: t.fechaLimite,
    created_by: usuarios.socia,
  }));
  log(`Tareas nuevas: ${await insertarFaltan(admin, "tareas", tareas)}`);
}
