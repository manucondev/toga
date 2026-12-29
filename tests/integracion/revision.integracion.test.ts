/**
 * Capa 2 · Tarea 6 · Revisión de la propuesta de la IA contra el Supabase local, con sesiones reales (RLS).
 * Datos ficticios.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Extraccion } from "@/lib/ai/extraccion/esquema";
import type { PropuestaGuardada } from "@/lib/ai/extraccion/leer";
import { resolverDatoCon } from "@/lib/ai/extraccion/resolver";
import { clienteAnonimo, despachoConUsuario } from "./entorno";

let ctx: Awaited<ReturnType<typeof despachoConUsuario>>;
let becaria: SupabaseClient;
let becariaId: string;
let clienteId: string;

const ABOGADO = () => ({ id: ctx.usuarioId, nombre: "Abogado de prueba" });

const DATOS: Extraccion = {
  tipo_documental: "sentencia",
  resumen: "Sentencia.\nEstima la demanda.\nCondena en costas.",
  fechas: [{ fecha: "2026-11-14", significado: "Fecha de la sentencia" }],
  partes: [{ nombre: "Constructora Ficticia Revisión, S.L.", rol: "demandada", documento: null }],
  importes: [{ cantidad: 12450.5, concepto: "Principal" }],
  organo: null,
  numero_autos: "Procedimiento ordinario 812/2026",
  cliente_detectado: { nombre: null, documento: null, email: null, telefono: null, direccion: null },
};

async function expedienteConDocumento(datos: Extraccion = DATOS, numeroAutos: string | null = null) {
  const { data: e, error: e1 } = await ctx.usuario
    .from("expedientes")
    .insert({ cliente_id: clienteId, titulo: "Asunto de revisión", materia: "Civil", jurisdiccion: "civil", numero_autos: numeroAutos })
    .select("id")
    .single();
  if (e1) throw e1;
  const propuesta: PropuestaGuardada = { datos, seudonimizado: true, modelo: "simulado", revision: {} };
  const { data: d, error: e2 } = await ctx.usuario
    .from("documentos")
    .insert({
      cliente_id: clienteId, expediente_id: e.id, nombre: "sentencia.pdf", mime: "application/pdf", tamano: 10,
      ruta: `${ctx.despachoId}/${crypto.randomUUID()}/sentencia.pdf`, estado_lectura: "leido", extraccion: propuesta,
    })
    .select("id")
    .single();
  if (e2) throw e2;
  return { expedienteId: e.id as string, documentoId: d.id as string };
}

async function fila(tabla: string, id: string) {
  const { data, error } = await ctx.admin.from(tabla).select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

beforeAll(async () => {
  ctx = await despachoConUsuario("abogado");
  const { data: c, error } = await ctx.usuario.from("clientes").insert({ tipo: "fisica", nombre: "Cliente Revisión Ficticio" }).select("id").single();
  if (error) throw error;
  clienteId = c.id;

  // Una becaria del mismo despacho.
  const email = `becaria-${crypto.randomUUID().slice(0, 8)}@prueba.test`;
  const password = `Prueba-${crypto.randomUUID().slice(0, 8)}-x9`;
  const { data: creada, error: e1 } = await ctx.admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (e1) throw e1;
  becariaId = creada.user.id;
  const { error: e2 } = await ctx.admin.from("perfiles").insert({ id: becariaId, despacho_id: ctx.despachoId, nombre: "Becaria", rol: "becario" });
  if (e2) throw e2;
  becaria = clienteAnonimo();
  const { error: e3 } = await becaria.auth.signInWithPassword({ email, password });
  if (e3) throw e3;
});

describe("resolverDatoCon", () => {
  it("aplicar_no_pisa_sin_confirmar", async () => {
    const { expedienteId, documentoId } = await expedienteConDocumento(DATOS, "Ordinario 100/2025");
    expect((await fila("expedientes", expedienteId)).numero_autos).toBe("Ordinario 100/2025");

    const r = await resolverDatoCon(ctx.usuario, ABOGADO(), { documentoId, clave: "numero_autos", decision: "aceptar" });
    expect(r).toMatchObject({ ok: true });
    expect((await fila("expedientes", expedienteId)).numero_autos).toBe("Procedimiento ordinario 812/2026");
  });

  it("aceptado_deja_actuacion_ia", async () => {
    const { expedienteId, documentoId } = await expedienteConDocumento();
    await resolverDatoCon(ctx.usuario, ABOGADO(), { documentoId, clave: "numero_autos", decision: "aceptar", valor: "Ordinario 812/2026" });
    await resolverDatoCon(ctx.usuario, ABOGADO(), { documentoId, clave: "tipo_documental", decision: "descartar" });

    const { data: actuaciones } = await ctx.admin.from("actuaciones").select("origen, texto").eq("expediente_id", expedienteId);
    expect(actuaciones).toHaveLength(1);
    expect(actuaciones![0].origen).toBe("ia_confirmada");
    expect(actuaciones![0].texto).toContain("Ordinario 812/2026");
    expect((await fila("documentos", documentoId)).tipo_documental).toBeNull();
  });

  it("todo_resuelto_pasa_a_revisado", async () => {
    const { expedienteId, documentoId } = await expedienteConDocumento();
    const resolver = (clave: string, decision: "aceptar" | "descartar") =>
      resolverDatoCon(ctx.usuario, ABOGADO(), { documentoId, clave, decision });
    expect(await resolver("tipo_documental", "aceptar")).toEqual({ ok: true, estado: "leido" });
    expect(await resolver("numero_autos", "descartar")).toEqual({ ok: true, estado: "leido" });
    expect(await resolver("partes.0", "aceptar")).toEqual({ ok: true, estado: "revisado" });

    const doc = await fila("documentos", documentoId);
    expect(doc.estado_lectura).toBe("revisado");
    expect(doc.tipo_documental).toBe("sentencia");
    expect(doc.extraccion.revision).toEqual({ tipo_documental: "aceptado", numero_autos: "descartado", "partes.0": "aceptado" });
    const { data: partes } = await ctx.admin.from("partes").select("nombre, rol").eq("expediente_id", expedienteId);
    expect(partes).toEqual([{ nombre: "Constructora Ficticia Revisión, S.L.", rol: "contrario" }]);
    // Resuelto una vez, no se vuelve a aplicar.
    expect(await resolver("partes.0", "aceptar")).toMatchObject({ ok: false });
  });

  it("lo_que_ya_coincide_se_cierra_solo_al_resolver_lo_demas", async () => {
    const { documentoId } = await expedienteConDocumento(DATOS, "Procedimiento ordinario 812/2026");
    const resolver = (clave: string, decision: "aceptar" | "descartar") =>
      resolverDatoCon(ctx.usuario, ABOGADO(), { documentoId, clave, decision });
    expect(await resolver("tipo_documental", "aceptar")).toEqual({ ok: true, estado: "leido" });
    expect(await resolver("partes.0", "descartar")).toEqual({ ok: true, estado: "revisado" });
    const doc = await fila("documentos", documentoId);
    expect(doc.extraccion.revision).toEqual({ tipo_documental: "aceptado", numero_autos: "descartado", "partes.0": "descartado" });
  });

  it("becario_no_aplica", async () => {
    const { expedienteId, documentoId } = await expedienteConDocumento();
    const r = await resolverDatoCon(becaria, { id: becariaId, nombre: "Becaria" }, { documentoId, clave: "numero_autos", decision: "aceptar" });
    expect(r).toMatchObject({ ok: false });
    // Descartar no toca ninguna ficha: solo lo frena la RLS de documentos en resolver_dato_ia.
    const descartar = await resolverDatoCon(becaria, { id: becariaId, nombre: "Becaria" }, { documentoId, clave: "tipo_documental", decision: "descartar" });
    expect(descartar).toMatchObject({ ok: false });
    expect((await fila("expedientes", expedienteId)).numero_autos).toBeNull();
    const doc = await fila("documentos", documentoId);
    expect(doc.extraccion.revision).toEqual({});
    const { count } = await ctx.admin.from("actuaciones").select("id", { count: "exact", head: true }).eq("expediente_id", expedienteId);
    expect(count).toBe(0);
  });

  it("fallo_en_la_bitacora_no_deja_la_ficha_cambiada", async () => {
    // Aceptar es una transacción: marcar, aplicar a la ficha y anotar en la bitácora, o nada (CA-2.5, CA-2.9).
    const { expedienteId, documentoId } = await expedienteConDocumento();
    const aceptar = (texto: string) =>
      ctx.usuario.rpc("resolver_dato_ia", { p_documento: documentoId, p_clave: "numero_autos", p_decision: "aceptado", p_valor: "Ordinario 812/2026", p_actuacion: texto });

    const fallida = await aceptar(" ");
    expect(fallida.error).not.toBeNull();
    expect((await fila("expedientes", expedienteId)).numero_autos).toBeNull();
    expect((await fila("documentos", documentoId)).extraccion.revision).toEqual({});

    const buena = await aceptar("Dato aceptado de la lectura con IA: número de autos.");
    expect(buena.error).toBeNull();
    expect((await fila("expedientes", expedienteId)).numero_autos).toBe("Ordinario 812/2026");
  });

  it("pendientes_los_calcula_la_base_de_datos", async () => {
    // Llamar a la función a mano no puede dar el documento por revisado sin resolver todos sus datos (CA-9.3).
    const { documentoId } = await expedienteConDocumento();
    const r = await ctx.usuario.rpc("resolver_dato_ia", { p_documento: documentoId, p_clave: "tipo_documental", p_decision: "descartado" });
    expect(r).toMatchObject({ error: null, data: "leido" });
    const inventada = await ctx.usuario.rpc("resolver_dato_ia", { p_documento: documentoId, p_clave: "partes.7", p_decision: "descartado" });
    expect(inventada.data).toBeNull();
    expect((await fila("documentos", documentoId)).estado_lectura).toBe("leido");
  });

  it("documento_borrado_no_se_revisa", async () => {
    const { documentoId } = await expedienteConDocumento();
    await ctx.admin.from("documentos").update({ deleted_at: new Date().toISOString() }).eq("id", documentoId);
    const r = await resolverDatoCon(ctx.usuario, ABOGADO(), { documentoId, clave: "tipo_documental", decision: "aceptar" });
    expect(r).toMatchObject({ ok: false });
    expect((await fila("documentos", documentoId)).tipo_documental).toBeNull();
  });

  it("parte_aceptada_pasa_por_conflictos", async () => {
    const datos = { ...DATOS, partes: [{ nombre: "Cliente Revisión Ficticio", rol: "demandado", documento: null }] };
    const { expedienteId, documentoId } = await expedienteConDocumento(datos);

    const aviso = await resolverDatoCon(ctx.usuario, ABOGADO(), { documentoId, clave: "partes.0", decision: "aceptar" });
    expect(aviso).toMatchObject({ ok: false, conflictos: [expect.objectContaining({ nombre: "Cliente Revisión Ficticio" })] });
    const { count } = await ctx.admin.from("partes").select("id", { count: "exact", head: true }).eq("expediente_id", expedienteId);
    expect(count).toBe(0);

    const confirmada = await resolverDatoCon(ctx.usuario, ABOGADO(), { documentoId, clave: "partes.0", decision: "aceptar", confirmar: true });
    expect(confirmada).toMatchObject({ ok: true });
    const { data: actuaciones } = await ctx.admin.from("actuaciones").select("origen").eq("expediente_id", expedienteId);
    // La decisión ante el conflicto (sistema) y el dato aceptado (IA confirmada).
    expect(actuaciones!.map((a) => a.origen).sort()).toEqual(["ia_confirmada", "usuario"]);
  });
});
