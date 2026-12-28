import type { SupabaseClient } from "@supabase/supabase-js";
import type { ResultadoPlazo } from "@/lib/plazos/calcular";
import { hoyMadrid, instanteMadrid, sumarDias } from "@/lib/agenda/fechas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Capa 3 · Lecturas de plazos, eventos, tareas y festivos, con la sesión del usuario (RLS). */

export type FestivoDespacho = { fecha: string; descripcion: string };

/** Festivos que aplican al despacho: los de su comunidad autónoma y los locales de su ciudad (CA-3.5). */
export async function festivosDelDespacho(supabase?: SupabaseClient): Promise<FestivoDespacho[]> {
  const s = supabase ?? (await crearClienteServidor());
  const { data: despacho } = await s.from("despachos").select("ciudad, comunidad_autonoma").limit(1).maybeSingle();
  if (!despacho) return [];
  const { data } = await s
    .from("festivos")
    .select("fecha, descripcion, municipio")
    .eq("comunidad", despacho.comunidad_autonoma)
    .order("fecha");
  return (data ?? []).filter((f) => f.municipio === null || f.municipio === despacho.ciudad).map(({ fecha, descripcion }) => ({ fecha, descripcion }));
}

export type Plazo = {
  id: string;
  expediente_id: string;
  descripcion: string;
  jurisdiccion: string;
  variante: string | null;
  fecha_inicio: string;
  duracion: number;
  unidad: string;
  vencimiento: string;
  explicacion: ResultadoPlazo;
  estado: "confirmado" | "cumplido";
  origen: string;
  responsable_id?: string | null;
  expedientes?: { numero: string; titulo: string } | null;
};

const CAMPOS_PLAZO = "id, expediente_id, descripcion, jurisdiccion, variante, fecha_inicio, duracion, unidad, vencimiento, explicacion, estado, origen";

export async function plazosDeExpediente(expedienteId: string): Promise<Plazo[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("plazos").select(CAMPOS_PLAZO).eq("expediente_id", expedienteId).order("vencimiento");
  return (data ?? []) as Plazo[];
}

export type Tarea = {
  id: string;
  expediente_id: string | null;
  titulo: string;
  responsable_id: string;
  prioridad: "baja" | "media" | "alta";
  fecha_limite: string | null;
  estado: "pendiente" | "en_curso" | "hecha";
  perfiles?: { nombre: string } | null;
  expedientes?: { id: string; numero: string; titulo: string } | null;
};

const CAMPOS_TAREA = "id, expediente_id, titulo, responsable_id, prioridad, fecha_limite, estado, perfiles(nombre), expedientes(id, numero, titulo)";

/** Señalamientos y citas de un expediente desde hoy (B16): la vista que se prepara, en su ficha. */
export async function eventosDeExpediente(expedienteId: string): Promise<Evento[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("eventos")
    .select("id, expediente_id, tipo, titulo, inicio, fin, lugar")
    .eq("expediente_id", expedienteId)
    .is("deleted_at", null)
    .gte("inicio", instanteMadrid(hoyMadrid(), "00:00"))
    .order("inicio");
  return (data ?? []) as Evento[];
}

export async function tareasDeExpediente(expedienteId: string): Promise<Tarea[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("tareas").select(CAMPOS_TAREA).eq("expediente_id", expedienteId).order("estado").order("fecha_limite", { nullsFirst: false });
  return (data ?? []) as unknown as Tarea[];
}

export async function misTareas(usuarioId: string): Promise<Tarea[]> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("tareas")
    .select(CAMPOS_TAREA)
    .eq("responsable_id", usuarioId)
    .neq("estado", "hecha")
    .order("fecha_limite", { nullsFirst: false });
  return (data ?? []) as unknown as Tarea[];
}

/** Compañeros del despacho, para asignar tareas. */
export async function personasDelDespacho() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("perfiles").select("id, nombre, rol").order("nombre");
  return data ?? [];
}

export type Evento = {
  id: string;
  expediente_id: string | null;
  tipo: "senalamiento" | "cita";
  titulo: string;
  inicio: string;
  fin: string | null;
  lugar: string | null;
  created_by?: string | null;
  expedientes?: { id: string; numero: string; titulo: string; responsable_id?: string | null } | null;
};

/** Todo lo que cae entre dos fechas (AAAA-MM-DD, ambas incluidas): vencimientos, señalamientos, citas y tareas. */
export async function agendaEntre(desde: string, hasta: string) {
  const supabase = await crearClienteServidor();
  const [plazos, eventos, tareas] = await Promise.all([
    supabase.from("plazos").select(`${CAMPOS_PLAZO}, responsable_id, expedientes(id, numero, titulo, responsable_id, perfiles!expedientes_responsable_id_fkey(nombre))`).neq("estado", "cumplido").gte("vencimiento", desde).lte("vencimiento", hasta).order("vencimiento"),
    supabase.from("eventos").select("id, expediente_id, tipo, titulo, inicio, fin, lugar, created_by, expedientes(id, numero, titulo, responsable_id, perfiles!expedientes_responsable_id_fkey(nombre))").gte("inicio", instanteMadrid(desde, "00:00")).lt("inicio", instanteMadrid(sumarDias(hasta, 1), "00:00")).order("inicio"),
    supabase.from("tareas").select(CAMPOS_TAREA).neq("estado", "hecha").gte("fecha_limite", desde).lte("fecha_limite", hasta).order("fecha_limite"),
  ]);
  return {
    plazos: (plazos.data ?? []) as unknown as (Plazo & { expedientes: { id: string; numero: string; titulo: string; responsable_id: string | null } | null })[],
    eventos: (eventos.data ?? []) as unknown as Evento[],
    tareas: (tareas.data ?? []) as unknown as Tarea[],
  };
}

/** Documentos leídos por la IA pendientes de revisar (panel, CA-3.9). */
export async function documentosPorRevisar() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("documentos")
    .select("id, nombre, created_at, expedientes(id, numero)")
    .eq("estado_lectura", "leido")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(8);
  return (data ?? []) as unknown as { id: string; nombre: string; created_at: string; expedientes: { id: string; numero: string } | null }[];
}

export async function ultimosExpedientes() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("expedientes").select("id, numero, titulo, updated_at").is("deleted_at", null).order("updated_at", { ascending: false }).limit(6);
  return data ?? [];
}
