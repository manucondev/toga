import { z } from "zod/v4";
import { ErrorHerramienta, type ContextoHerramienta, type Herramienta } from "@/lib/ai/asistente/ejecutar";
import { hoyMadrid, horaMadrid, diaMadrid } from "@/lib/agenda/fechas";
import { fechaHoraLegible, validarFechaDictada } from "@/lib/ai/asistente/fechas-dictado";
import { festivosDelDespacho } from "@/lib/datos/agenda";
import { calcularPlazo } from "@/lib/plazos/calcular";
import { VARIANTES } from "@/lib/plazos/variantes";

export type { Herramienta } from "@/lib/ai/asistente/ejecutar";

/**
 * Herramientas del asistente (CA-4.2, CA-4.3). Registro cerrado: lo que no está aquí no existe para el modelo.
 * Ninguna borra, envía correos o mensajes, modifica datos del cliente ni cierra expedientes (CA-4.4): las de
 * propuesta solo crean una fila en `propuestas_ia`, que el usuario confirma o descarta en el chat.
 * Todas consultan con la sesión del usuario (CA-4.6): lo que la RLS no le deja ver, el asistente tampoco lo ve.
 */

const id = (que: string) => z.uuid({ error: `${que}: tiene que ser un identificador (uuid) obtenido con otra herramienta` });
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "fecha en formato AAAA-MM-DD");
const MAX_TEXTO_DOCUMENTO = 15_000;

function definir<S extends z.ZodType>(h: Herramienta<S>): Herramienta {
  return h as unknown as Herramienta;
}

/** Fecha de una propuesta: nunca pasada y, si viene lo que dijo el usuario, que cuadre con ello (fechas-dictado). */
function comprobarFecha(o: { fecha: string; hora?: string; texto?: string; hoy?: string; exigirHora?: boolean }) {
  const hoy = o.hoy ?? hoyMadrid();
  if (!o.texto) {
    if (o.fecha < hoy) throw new ErrorHerramienta(`Fecha no válida: ${o.fecha} ya ha pasado (hoy es ${hoy}). No se ha propuesto nada.`);
    return;
  }
  const r = validarFechaDictada({ fecha: o.fecha, hora: o.hora, texto: o.texto, hoy, exigirHora: o.exigirHora });
  if (!r.ok) throw new ErrorHerramienta(`Fecha no válida: ${r.motivo} No se ha propuesto nada.`);
}

async function unaFila<T>(consulta: PromiseLike<{ data: unknown; error: unknown }>, que: string): Promise<T> {
  const { data, error } = await consulta;
  if (error || !data) throw new ErrorHerramienta(`No existe ${que} o no tienes acceso.`);
  return data as T;
}

async function proponer(ctx: ContextoHerramienta, tipo: string, expedienteId: string | null, datos: unknown, vista: unknown) {
  // Dictado desde la ficha: el expediente está fijado y nada se propone en otro (ni sin expediente).
  if (ctx.expedienteFijo && expedienteId !== ctx.expedienteFijo) {
    throw new ErrorHerramienta("Este dictado se hizo desde un expediente concreto: propón solo en ese expediente (su id está en el contexto).");
  }
  const { data, error } = await ctx.supabase
    .from("propuestas_ia")
    .insert({ conversacion_id: ctx.conversacionId, usuario_id: ctx.usuarioId, expediente_id: expedienteId, tipo, datos })
    .select("id")
    .single();
  if (error || !data) throw new ErrorHerramienta("No se ha podido crear la propuesta: puede que no tengas acceso a ese expediente.");
  return {
    propuesta_id: data.id,
    estado: "pendiente de que el usuario la confirme o la descarte en el chat",
    vista,
  };
}

export const HERRAMIENTAS: ReadonlyArray<Herramienta> = [
  definir({
    nombre: "buscar",
    descripcion: "Busca clientes, expedientes y documentos del despacho por nombre, número, DNI o palabras. Devuelve sus identificadores.",
    tipo: "lectura",
    argumentos: z.object({ texto: z.string().trim().min(2).max(200) }),
    async ejecutar({ texto }, ctx) {
      const { data, error } = await ctx.supabase.rpc("buscar", { q: texto, limite: 10 });
      if (error) throw new ErrorHerramienta("La búsqueda ha fallado.");
      return (data as Array<{ tipo: string; id: string; titulo: string; subtitulo: string }>).map(({ tipo, id, titulo, subtitulo }) => ({ tipo, id, titulo, subtitulo }));
    },
  }),
  definir({
    nombre: "leer_expediente",
    descripcion: "Ficha de un expediente: número, título, cliente, materia, jurisdicción, órgano, autos, estado, partes y documentos (con su id).",
    tipo: "lectura",
    argumentos: z.object({ expediente_id: id("expediente_id") }),
    async ejecutar({ expediente_id }, ctx) {
      const e = await unaFila<{ id: string; documentos: unknown } & Record<string, unknown>>(
        ctx.supabase
          .from("expedientes")
          .select("id, numero, titulo, materia, jurisdiccion, organo_judicial, numero_autos, estado, confidencial, clientes(id, nombre), partes(nombre, rol), documentos(id, nombre, tipo_documental, deleted_at)")
          .eq("id", expediente_id)
          .is("deleted_at", null)
          .maybeSingle(),
        "ese expediente",
      );
      const docs = (e.documentos as Array<{ id: string; nombre: string; tipo_documental: string | null; deleted_at: string | null }>)
        .filter((d) => !d.deleted_at)
        .map((d) => ({ id: d.id, nombre: d.nombre, tipo: d.tipo_documental, enlace: `/documentos/${d.id}` }));
      return { ...e, documentos: docs, enlace: `/expedientes/${e.id}` };
    },
  }),
  definir({
    nombre: "leer_memoria",
    descripcion: "Memoria del expediente: resumen vivo con hechos, estado y próximos pasos. Léela primero al trabajar en un expediente.",
    tipo: "lectura",
    argumentos: z.object({ expediente_id: id("expediente_id") }),
    async ejecutar({ expediente_id }, ctx) {
      const e = await unaFila<{ numero: string; memoria: string }>(ctx.supabase.from("expedientes").select("numero, memoria").eq("id", expediente_id).is("deleted_at", null).maybeSingle(), "ese expediente");
      return { numero: e.numero, memoria: e.memoria || "(sin memoria todavía)" };
    },
  }),
  definir({
    nombre: "leer_documento",
    descripcion: "Texto extraído de un documento, con su enlace. Cita el documento con su enlace al usarlo en una respuesta.",
    tipo: "lectura",
    argumentos: z.object({ documento_id: id("documento_id") }),
    async ejecutar({ documento_id }, ctx) {
      const d = await unaFila<{ id: string; nombre: string; tipo_documental: string | null; created_at: string; texto_extraido: string | null; expedientes: unknown }>(
        ctx.supabase.from("documentos").select("id, nombre, tipo_documental, created_at, texto_extraido, expedientes(numero)").eq("id", documento_id).is("deleted_at", null).maybeSingle(),
        "ese documento",
      );
      const texto = d.texto_extraido ?? "";
      return {
        nombre: d.nombre,
        enlace: `/documentos/${d.id}`,
        tipo: d.tipo_documental,
        subido: d.created_at.slice(0, 10),
        expediente: (d.expedientes as unknown as { numero: string } | null)?.numero ?? null,
        texto: texto ? texto.slice(0, MAX_TEXTO_DOCUMENTO) : "(sin texto extraíble: es una imagen o un PDF escaneado)",
        recortado: texto.length > MAX_TEXTO_DOCUMENTO,
      };
    },
  }),
  definir({
    nombre: "listar_plazos",
    descripcion: "Plazos pendientes (no cumplidos), del expediente indicado o de todos los que ve el usuario, ordenados por vencimiento.",
    tipo: "lectura",
    argumentos: z.object({ expediente_id: id("expediente_id").optional() }),
    async ejecutar({ expediente_id }, ctx) {
      let q = ctx.supabase.from("plazos").select("descripcion, vencimiento, jurisdiccion, origen, expedientes(id, numero)").neq("estado", "cumplido").order("vencimiento").limit(30);
      if (expediente_id) q = q.eq("expediente_id", expediente_id);
      const { data, error } = await q;
      if (error) throw new ErrorHerramienta("No se ha podido consultar Toga ahora mismo.");
      return data ?? [];
    },
  }),
  definir({
    nombre: "listar_tareas",
    descripcion: "Tareas sin hacer, del expediente indicado o del usuario que chatea (mias: true).",
    tipo: "lectura",
    argumentos: z.object({ expediente_id: id("expediente_id").optional(), mias: z.boolean().optional() }),
    async ejecutar({ expediente_id, mias }, ctx) {
      let q = ctx.supabase.from("tareas").select("titulo, prioridad, fecha_limite, estado, perfiles(nombre), expedientes(numero)").neq("estado", "hecha").order("fecha_limite", { nullsFirst: false }).limit(30);
      if (expediente_id) q = q.eq("expediente_id", expediente_id);
      if (mias || !expediente_id) q = q.eq("responsable_id", ctx.usuarioId);
      const { data, error } = await q;
      if (error) throw new ErrorHerramienta("No se ha podido consultar Toga ahora mismo.");
      return data ?? [];
    },
  }),
  definir({
    nombre: "listar_eventos",
    descripcion: "Señalamientos y citas de la agenda desde hoy, del expediente indicado o de todos los que ve el usuario, con su id (para moverlos con proponer_evento), en hora de Madrid.",
    tipo: "lectura",
    argumentos: z.object({ expediente_id: id("expediente_id").optional() }),
    async ejecutar({ expediente_id }, ctx) {
      const desde = ctx.hoy ?? hoyMadrid();
      let q = ctx.supabase.from("eventos").select("id, tipo, titulo, inicio, lugar, expedientes(numero)").is("deleted_at", null).gte("inicio", `${desde}T00:00:00Z`).order("inicio").limit(30);
      if (expediente_id) q = q.eq("expediente_id", expediente_id);
      const { data, error } = await q;
      if (error) throw new ErrorHerramienta("No se ha podido consultar Toga ahora mismo.");
      return ((data ?? []) as Array<{ id: string; tipo: string; titulo: string; inicio: string; lugar: string | null; expedientes: unknown }>).map((e) => ({
        id: e.id, tipo: e.tipo, titulo: e.titulo, fecha: diaMadrid(e.inicio), hora: horaMadrid(e.inicio), lugar: e.lugar, expediente: (e.expedientes as { numero: string } | null)?.numero ?? null,
      }));
    },
  }),
  definir({
    nombre: "leer_bitacora",
    descripcion: "Últimas anotaciones de la bitácora de un expediente (notas, llamadas, reuniones, escritos), de la más reciente a la más antigua.",
    tipo: "lectura",
    argumentos: z.object({ expediente_id: id("expediente_id"), limite: z.number().int().min(1).max(50).optional() }),
    async ejecutar({ expediente_id, limite }, ctx) {
      const { data, error } = await ctx.supabase.from("actuaciones").select("fecha, tipo, texto").eq("expediente_id", expediente_id).is("deleted_at", null).order("fecha", { ascending: false }).limit(limite ?? 15);
      if (error) throw new ErrorHerramienta("No se ha podido consultar Toga ahora mismo.");
      return data ?? [];
    },
  }),
  definir({
    nombre: "proponer_anotacion",
    descripcion: "Propone una anotación en la bitácora de un expediente. No se guarda hasta que el usuario la confirma.",
    tipo: "propuesta",
    argumentos: z.object({
      expediente_id: id("expediente_id"),
      tipo: z.enum(["nota", "llamada", "reunion", "escrito"]),
      texto: z.string().trim().min(1).max(5000),
    }),
    async ejecutar(a, ctx) {
      return proponer(ctx, "anotacion", a.expediente_id, a, a);
    },
  }),
  definir({
    nombre: "proponer_plazo",
    descripcion: "Propone un plazo procesal. Indica la fecha de notificación, la duración y la unidad; el vencimiento lo calcula Toga con las reglas procesales y los festivos (nunca lo calcules tú). Variante solo si aplica: civil «urgente», penal «instruccion», social «agosto_habil» (modalidades del art. 43.4 LRJS), contencioso «derechos_fundamentales».",
    tipo: "propuesta",
    argumentos: z
      .object({
        expediente_id: id("expediente_id"),
        descripcion: z.string().trim().min(1).max(200),
        jurisdiccion: z.enum(["civil", "penal", "social", "contencioso", "administrativo"]),
        variante: z.enum(["urgente", "instruccion", "derechos_fundamentales", "agosto_habil"]).optional(),
        fecha_notificacion: fecha,
        duracion: z.number().int().min(1).max(3650),
        unidad: z.enum(["dias", "meses", "anios"]),
      })
      .refine((a) => !a.variante || VARIANTES[a.jurisdiccion]?.valor === a.variante, { message: "esa variante no existe en esa jurisdicción", path: ["variante"] }),
    async ejecutar(a, ctx) {
      const calculo = calcularPlazo({ jurisdiccion: a.jurisdiccion, variante: a.variante, fechaNotificacion: a.fecha_notificacion, duracion: a.duracion, unidad: a.unidad, festivos: await festivosDelDespacho(ctx.supabase) });
      return proponer(ctx, "plazo", a.expediente_id, a, { ...a, vencimiento_calculado: calculo.vencimiento, avisos: calculo.avisos });
    },
  }),
  definir({
    nombre: "proponer_tarea",
    descripcion: "Propone una tarea. Sin responsable_id, la tarea es para el usuario que chatea.",
    tipo: "propuesta",
    argumentos: z.object({
      titulo: z.string().trim().min(1).max(200),
      expediente_id: id("expediente_id").optional(),
      responsable_id: id("responsable_id").optional(),
      prioridad: z.enum(["baja", "media", "alta"]).optional(),
      fecha_limite: fecha.optional(),
      fecha_dicha: z.string().trim().min(2).max(200).optional().describe("Si la fecha límite sale de lo que dijo el usuario, sus palabras exactas («antes del día 5»): Toga comprueba que la fecha cuadra."),
    }),
    async ejecutar(a, ctx) {
      if (a.fecha_limite) comprobarFecha({ fecha: a.fecha_limite, texto: a.fecha_dicha, hoy: ctx.hoy });
      const datos = { ...a, expediente_id: a.expediente_id ?? ctx.expedienteFijo ?? undefined, responsable_id: a.responsable_id ?? ctx.usuarioId, prioridad: a.prioridad ?? "media" };
      return proponer(ctx, "tarea", datos.expediente_id ?? null, datos, datos);
    },
  }),
  definir({
    nombre: "proponer_evento",
    descripcion:
      "Propone un señalamiento o una cita en la agenda: crear uno nuevo (accion «crear») o mover uno que ya existe a otra fecha (accion «mover», con su evento_id de listar_eventos). Da la fecha (AAAA-MM-DD) y la hora (HH:MM) en hora de Madrid y, en fecha_dicha, las palabras exactas del usuario para esa fecha («el 15 de febrero a las diez»): Toga comprueba que cuadran y rechaza fechas pasadas o ambiguas.",
    tipo: "propuesta",
    argumentos: z
      .object({
        accion: z.enum(["crear", "mover"]),
        evento_id: id("evento_id").optional(),
        expediente_id: id("expediente_id").optional(),
        tipo: z.enum(["senalamiento", "cita"]).optional(),
        titulo: z.string().trim().min(1).max(200).optional(),
        fecha,
        hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "hora en formato HH:MM"),
        fecha_dicha: z.string().trim().min(2).max(200),
        lugar: z.string().trim().max(200).optional(),
        /** Al mover: cuándo estaba (lo pone Toga al proponer, no el modelo). */
        inicio_anterior: z.string().max(40).optional(),
      })
      .refine((a) => a.accion !== "mover" || !!a.evento_id, { message: "para mover hace falta evento_id (de listar_eventos)", path: ["evento_id"] })
      .refine((a) => a.accion !== "crear" || (!!a.tipo && !!a.titulo), { message: "para crear hacen falta tipo y titulo", path: ["titulo"] }),
    async ejecutar(a, ctx) {
      comprobarFecha({ fecha: a.fecha, hora: a.hora, texto: a.fecha_dicha, hoy: ctx.hoy, exigirHora: true });
      const cuando = fechaHoraLegible(a.fecha, a.hora);
      if (a.accion === "crear") {
        const datos = { ...a, expediente_id: a.expediente_id ?? ctx.expedienteFijo ?? undefined, inicio_anterior: undefined };
        return proponer(ctx, "evento", datos.expediente_id ?? null, datos, { accion: "crear", tipo: a.tipo, titulo: a.titulo, cuando });
      }
      const e = await unaFila<{ id: string; tipo: "senalamiento" | "cita"; titulo: string; inicio: string; lugar: string | null; expediente_id: string | null }>(
        ctx.supabase.from("eventos").select("id, tipo, titulo, inicio, lugar, expediente_id").eq("id", a.evento_id!).is("deleted_at", null).maybeSingle(),
        "ese evento",
      );
      if (a.expediente_id && e.expediente_id !== a.expediente_id) throw new ErrorHerramienta("Ese evento no es de ese expediente.");
      const datos = { ...a, tipo: e.tipo, titulo: e.titulo, expediente_id: e.expediente_id ?? undefined, lugar: a.lugar ?? e.lugar ?? undefined, inicio_anterior: e.inicio };
      const antes = fechaHoraLegible(diaMadrid(e.inicio), horaMadrid(e.inicio));
      return proponer(ctx, "evento", e.expediente_id, datos, { accion: "mover", titulo: e.titulo, antes, cuando });
    },
  }),
  definir({
    nombre: "proponer_borrador",
    descripcion: "Redacta un borrador de correo o de escrito para que el usuario lo revise y lo copie. Toga no envía nada: el usuario decide qué hacer con él.",
    tipo: "propuesta",
    argumentos: z.object({
      clase: z.enum(["correo", "escrito"]),
      expediente_id: id("expediente_id").optional(),
      asunto: z.string().trim().min(1).max(200),
      texto: z.string().trim().min(1).max(20_000),
    }),
    async ejecutar(a, ctx) {
      const datos = { ...a, expediente_id: a.expediente_id ?? ctx.expedienteFijo ?? undefined };
      return proponer(ctx, "borrador", datos.expediente_id ?? null, datos, { clase: a.clase, asunto: a.asunto });
    },
  }),
  definir({
    nombre: "proponer_memoria",
    descripcion: "Propone la nueva memoria completa del expediente (hechos, estado y próximos pasos), que sustituye a la actual si el usuario la confirma.",
    tipo: "propuesta",
    argumentos: z.object({ expediente_id: id("expediente_id"), memoria: z.string().trim().min(1).max(10_000) }),
    async ejecutar(a, ctx) {
      return proponer(ctx, "memoria", a.expediente_id, a, { longitud: a.memoria.length });
    },
  }),
];

/**
 * Las herramientas que se ofrecen según el rol (B14): la becaria no puede crear plazos ni eventos ni cambiar la memoria
 * (RLS), así que el asistente no se lo propone. La RLS sigue siendo la barrera; esto evita el callejón sin salida.
 */
const SOLO_LETRADOS = new Set(["proponer_plazo", "proponer_memoria", "proponer_evento"]);
export function herramientasPara(rol: string): ReadonlyArray<Herramienta> {
  return rol === "becario" ? HERRAMIENTAS.filter((h) => !SOLO_LETRADOS.has(h.nombre)) : HERRAMIENTAS;
}
