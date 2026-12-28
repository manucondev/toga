/**
 * Capa 4 · El asistente con sesiones reales contra el Supabase local (CA-4.3, CA-4.6). Datos ficticios.
 * Las herramientas y la confirmación de propuestas usan la sesión del usuario: la RLS decide.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { responder } from "@/lib/ai/asistente/conversar";
import { resolverPropuesta } from "@/lib/ai/asistente/propuestas";
import { puertosSupabase } from "@/lib/ai/asistente/servidor";
import type { PeticionChat, Proveedor, RespuestaChat } from "@/lib/ai/proveedor";
import { mapaVacio } from "@/lib/ai/seudonimizar";
import { clienteAnonimo, despachoConUsuario } from "./entorno";

let ctx: Awaited<ReturnType<typeof despachoConUsuario>>;
let becaria: SupabaseClient;
let becariaId: string;
let normal: string;
let reservado: string;
let documentoReservado: string;
const SECRETO = "Acuerdo reservado con la aseguradora por 90.000 euros";
const HOY = hoyMadrid();

async function conversacion(cliente: SupabaseClient, expedienteId: string | null = null) {
  const { data, error } = await cliente.from("conversaciones_ia").insert({ expediente_id: expedienteId }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

function proveedorGuion(guion: Array<(p: PeticionChat) => RespuestaChat["bloques"]>) {
  const peticiones: PeticionChat[] = [];
  const proveedor: Proveedor = {
    nombre: "simulado",
    modelo: "guion",
    leer: () => Promise.reject(new Error("no se usa")),
    async conversar(p) {
      peticiones.push(structuredClone(p));
      const bloques = guion[Math.min(peticiones.length - 1, guion.length - 1)](p);
      return { bloques, parada: bloques.some((b) => b.tipo === "llamada") ? "herramientas" : "fin", modelo: "guion", tokensEntrada: 1, tokensSalida: 1 };
    },
  };
  return { proveedor, peticiones };
}

beforeAll(async () => {
  ctx = await despachoConUsuario("socio");
  const { data: c, error } = await ctx.usuario.from("clientes").insert({ tipo: "fisica", nombre: "Cliente Asistente Ficticio" }).select("id").single();
  if (error) throw error;
  const crear = async (titulo: string, confidencial: boolean, memoria: string) => {
    const { data, error: e } = await ctx.usuario
      .from("expedientes")
      .insert({ cliente_id: c.id, titulo, materia: "Civil", jurisdiccion: "civil", confidencial, memoria })
      .select("id")
      .single();
    if (e) throw e;
    return data.id as string;
  };
  normal = await crear("Asunto normal del asistente", false, "Reclamación de cantidad en curso.");
  reservado = await crear("Asunto reservado del asistente", true, SECRETO);
  const { data: d, error: e2 } = await ctx.usuario
    .from("documentos")
    .insert({ cliente_id: c.id, expediente_id: reservado, nombre: "acuerdo.pdf", mime: "application/pdf", tamano: 10, ruta: `${ctx.despachoId}/${crypto.randomUUID()}/acuerdo.pdf`, texto_extraido: SECRETO })
    .select("id")
    .single();
  if (e2) throw e2;
  documentoReservado = d.id;

  const email = `becaria-${crypto.randomUUID().slice(0, 8)}@prueba.test`;
  const password = `Prueba-${crypto.randomUUID().slice(0, 8)}-x9`;
  const { data: creada, error: e3 } = await ctx.admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (e3) throw e3;
  becariaId = creada.user.id;
  const { error: e4 } = await ctx.admin.from("perfiles").insert({ id: becariaId, despacho_id: ctx.despachoId, nombre: "Becaria", rol: "becario" });
  if (e4) throw e4;
  becaria = clienteAnonimo();
  const { error: e5 } = await becaria.auth.signInWithPassword({ email, password });
  if (e5) throw e5;
});

describe("asistente con RLS (CA-4.6)", () => {
  it("becario_no_obtiene_confidenciales_por_el_asistente", async () => {
    const conv = await conversacion(becaria);
    const puertos = puertosSupabase(becaria, { usuarioId: becariaId, conversacionId: conv, expedienteId: null, hoy: HOY });

    expect((await puertos.ejecutar("leer_memoria", { expediente_id: reservado })).esError).toBe(true);
    expect((await puertos.ejecutar("leer_expediente", { expediente_id: reservado })).esError).toBe(true);
    expect((await puertos.ejecutar("leer_documento", { documento_id: documentoReservado })).esError).toBe(true);
    const busqueda = await puertos.ejecutar("buscar", { texto: "Asunto reservado del asistente" });
    expect(busqueda.contenido).not.toContain(reservado);

    // De punta a punta: el modelo pide la memoria del confidencial y no le llega.
    const { proveedor, peticiones } = proveedorGuion([
      () => [{ tipo: "llamada", id: "t1", nombre: "leer_memoria", entrada: { expediente_id: reservado } }],
      () => [{ tipo: "texto", texto: "No tengo acceso." }],
    ]);
    await responder({ proveedor, puertos, conversacion: { mensajes: [], mapa: mapaVacio(), contexto: null }, texto: "Dime la memoria", hoy: HOY });
    expect(JSON.stringify(peticiones)).not.toContain("90.000");
  });

  it("el_socio_si_lo_ve_y_la_llamada_queda_registrada", async () => {
    const conv = await conversacion(ctx.usuario, reservado);
    const puertos = puertosSupabase(ctx.usuario, { usuarioId: ctx.usuarioId, conversacionId: conv, expedienteId: reservado, hoy: HOY });
    const r = await puertos.ejecutar("leer_memoria", { expediente_id: reservado });
    expect(r.contenido).toContain("90.000");
    const antes = await puertos.llamadasHoy();
    await puertos.registrar({ expedienteId: reservado, modelo: "guion", tokensEntrada: 1, tokensSalida: 1, seudonimizado: true, resultado: "ok" });
    expect(await puertos.llamadasHoy()).toBe(antes + 1);
  });
});

describe("propuestas (CA-4.3)", () => {
  it("confirmar_crea_con_la_sesion_del_usuario", async () => {
    const conv = await conversacion(ctx.usuario, normal);
    const puertos = puertosSupabase(ctx.usuario, { usuarioId: ctx.usuarioId, conversacionId: conv, expedienteId: normal, hoy: HOY });
    const r = await puertos.ejecutar("proponer_tarea", { titulo: "Llamar al perito (asistente)", expediente_id: normal });
    const { propuesta_id } = JSON.parse(r.contenido) as { propuesta_id: string };
    // Hasta confirmar, no hay tarea.
    expect((await ctx.admin.from("tareas").select("id").eq("titulo", "Llamar al perito (asistente)")).data).toHaveLength(0);
    expect(await resolverPropuesta(ctx.usuario, ctx.usuarioId, propuesta_id, "confirmar")).toMatchObject({ ok: true });
    expect((await ctx.admin.from("tareas").select("id").eq("titulo", "Llamar al perito (asistente)")).data).toHaveLength(1);
    expect(await resolverPropuesta(ctx.usuario, ctx.usuarioId, propuesta_id, "confirmar")).toMatchObject({ ok: false });
  });

  it("plazo_propuesto_lo_calcula_el_calculador", async () => {
    const conv = await conversacion(ctx.usuario, normal);
    const puertos = puertosSupabase(ctx.usuario, { usuarioId: ctx.usuarioId, conversacionId: conv, expedienteId: normal, hoy: HOY });
    const r = await puertos.ejecutar("proponer_plazo", { expediente_id: normal, descripcion: "Recurso (asistente)", jurisdiccion: "civil", fecha_notificacion: "2026-07-24", duracion: 10, unidad: "dias" });
    expect(r.esError).toBe(false);
    const { propuesta_id } = JSON.parse(r.contenido) as { propuesta_id: string };
    expect(await resolverPropuesta(ctx.usuario, ctx.usuarioId, propuesta_id, "confirmar")).toMatchObject({ ok: true });
    const { data } = await ctx.admin.from("plazos").select("vencimiento, origen").eq("descripcion", "Recurso (asistente)").single();
    expect(data).toEqual({ vencimiento: "2026-09-07", origen: "usuario" });
  });

  it("becario_no_cambia_la_memoria_aunque_confirme", async () => {
    const conv = await conversacion(becaria, normal);
    const puertos = puertosSupabase(becaria, { usuarioId: becariaId, conversacionId: conv, expedienteId: normal, hoy: HOY });
    const r = await puertos.ejecutar("proponer_memoria", { expediente_id: normal, memoria: "Memoria cambiada por la becaria" });
    const { propuesta_id } = JSON.parse(r.contenido) as { propuesta_id: string };
    expect(await resolverPropuesta(becaria, becariaId, propuesta_id, "confirmar")).toMatchObject({ ok: false });
    const { data } = await ctx.admin.from("expedientes").select("memoria").eq("id", normal).single();
    expect(data!.memoria).toBe("Reclamación de cantidad en curso.");
    const { data: p } = await ctx.admin.from("propuestas_ia").select("estado").eq("id", propuesta_id).single();
    expect(p!.estado).toBe("pendiente");
  });

  it("descartar_no_crea_nada", async () => {
    const conv = await conversacion(ctx.usuario, normal);
    const puertos = puertosSupabase(ctx.usuario, { usuarioId: ctx.usuarioId, conversacionId: conv, expedienteId: normal, hoy: HOY });
    const r = await puertos.ejecutar("proponer_anotacion", { expediente_id: normal, tipo: "nota", texto: "Nota descartada (asistente)" });
    const { propuesta_id } = JSON.parse(r.contenido) as { propuesta_id: string };
    expect(await resolverPropuesta(ctx.usuario, ctx.usuarioId, propuesta_id, "descartar")).toMatchObject({ ok: true });
    expect((await ctx.admin.from("actuaciones").select("id").eq("texto", "Nota descartada (asistente)")).data).toHaveLength(0);
  });
});

describe("Salgo del juzgado: eventos propuestos (CA-6.38, CA-6.39)", () => {
  /** Fechas siempre futuras: el próximo año, para que el test no caduque. */
  const anio = Number(HOY.slice(0, 4)) + 1;
  const dia = (mes: string, d: string) => `${anio}-${mes}-${d}`;

  it("crear_y_mover_solo_al_confirmar_y_una_sola_vez", async () => {
    const conv = await conversacion(ctx.usuario, normal);
    const puertos = puertosSupabase(ctx.usuario, { usuarioId: ctx.usuarioId, conversacionId: conv, expedienteId: normal, hoy: HOY, expedienteFijo: normal });
    const titulo = `Vista dictada ${crypto.randomUUID().slice(0, 6)}`;
    const r = await puertos.ejecutar("proponer_evento", { accion: "crear", tipo: "senalamiento", titulo, fecha: dia("02", "15"), hora: "10:00", fecha_dicha: `el 15 de febrero de ${anio} a las diez` });
    expect(r.esError, r.contenido).toBe(false);
    const { propuesta_id } = JSON.parse(r.contenido) as { propuesta_id: string };
    // Hasta confirmar, la agenda no cambia.
    expect((await ctx.admin.from("eventos").select("id").eq("titulo", titulo)).data).toHaveLength(0);
    expect(await resolverPropuesta(ctx.usuario, ctx.usuarioId, propuesta_id, "confirmar")).toMatchObject({ ok: true });
    expect(await resolverPropuesta(ctx.usuario, ctx.usuarioId, propuesta_id, "confirmar")).toMatchObject({ ok: false });
    const { data: creados } = await ctx.admin.from("eventos").select("id, inicio, expediente_id").eq("titulo", titulo);
    expect(creados).toHaveLength(1);
    expect(creados![0].expediente_id).toBe(normal);
    expect(new Date(creados![0].inicio).toISOString()).toBe(new Date(`${dia("02", "15")}T10:00:00+01:00`).toISOString());

    // Mover: lo propone con el id que da listar_eventos y se mueve al confirmar.
    const lista = JSON.parse((await puertos.ejecutar("listar_eventos", { expediente_id: normal })).contenido) as Array<{ id: string; titulo: string }>;
    const ev = lista.find((e) => e.titulo === titulo)!;
    const m = await puertos.ejecutar("proponer_evento", { accion: "mover", evento_id: ev.id, fecha: dia("03", "01"), hora: "09:30", fecha_dicha: `el 1 de marzo de ${anio} a las nueve y media` });
    expect(m.esError, m.contenido).toBe(false);
    const movida = (JSON.parse(m.contenido) as { propuesta_id: string }).propuesta_id;
    expect(await resolverPropuesta(ctx.usuario, ctx.usuarioId, movida, "confirmar")).toMatchObject({ ok: true });
    const { data: tras } = await ctx.admin.from("eventos").select("inicio").eq("id", ev.id).single();
    expect(new Date(tras!.inicio).toISOString()).toBe(new Date(`${dia("03", "01")}T09:30:00+01:00`).toISOString());
  });

  it("con_el_expediente_fijado_no_propone_en_otro", async () => {
    const conv = await conversacion(ctx.usuario, normal);
    const puertos = puertosSupabase(ctx.usuario, { usuarioId: ctx.usuarioId, conversacionId: conv, expedienteId: normal, hoy: HOY, expedienteFijo: normal });
    const r = await puertos.ejecutar("proponer_anotacion", { expediente_id: reservado, tipo: "nota", texto: "No debería" });
    expect(r.esError).toBe(true);
  });

  it("la_becaria_no_lo_confirma_aunque_tenga_la_propuesta", async () => {
    const conv = await conversacion(becaria, normal);
    const puertos = puertosSupabase(becaria, { usuarioId: becariaId, conversacionId: conv, expedienteId: normal, hoy: HOY });
    const titulo = `Vista de la becaria ${crypto.randomUUID().slice(0, 6)}`;
    const r = await puertos.ejecutar("proponer_evento", { accion: "crear", expediente_id: normal, tipo: "senalamiento", titulo, fecha: dia("02", "15"), hora: "10:00", fecha_dicha: `el 15 de febrero de ${anio} a las diez` });
    const { propuesta_id } = JSON.parse(r.contenido) as { propuesta_id: string };
    expect(await resolverPropuesta(becaria, becariaId, propuesta_id, "confirmar")).toMatchObject({ ok: false });
    expect((await ctx.admin.from("eventos").select("id").eq("titulo", titulo)).data).toHaveLength(0);
  });
});
