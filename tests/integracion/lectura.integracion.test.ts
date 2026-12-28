/**
 * Capa 2 · Tarea 5 · Lectura de un documento contra el Supabase local, con la sesión de un abogado (RLS) y un
 * proveedor de IA doble que captura cada petición. Datos ficticios.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { leerDocumento } from "@/lib/ai/extraccion/leer";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { llamadasHoy } from "@/lib/ai/asistente/servidor";
import { comprobarLimiteLectura } from "@/lib/ai/extraccion/limite";
import { leerPendientes } from "@/lib/ai/extraccion/leer-pendientes";
import { registrarLlamada } from "@/lib/ai/registro";
import { elegirProveedor, ErrorProveedor, type Peticion, type Proveedor, type Respuesta } from "@/lib/ai/proveedor";
import { extraccionSimulada } from "@/lib/ai/simulado";
import { JPEG_1X1, pdfConTexto } from "@/lib/documentos/fixtures";
import { registrarDocumentoCon } from "@/lib/documentos/registrar";
import { rutaDocumento } from "@/lib/documentos/rutas";
import { despachoConUsuario } from "./entorno";

type Guion = Array<"valida" | "invalida" | Error>;

/** Proveedor doble: responde según el guion y guarda cada petición tal como saldría hacia el modelo. */
function proveedorGuionizado(guion: Guion = ["valida"]) {
  const peticiones: Peticion[] = [];
  const proveedor: Proveedor = {
    nombre: "simulado",
    modelo: "simulado",
    conversar: () => Promise.reject(new Error("no se usa en la lectura")),
    async leer(p): Promise<Respuesta> {
      const paso = guion[Math.min(peticiones.length, guion.length - 1)];
      peticiones.push(p);
      if (paso instanceof Error) throw paso;
      const salida = paso === "valida" ? extraccionSimulada(p) : { tipo_documental: "recurso de casación", resumen: "" };
      return { salida, modelo: "simulado", tokensEntrada: 10, tokensSalida: 5 };
    },
  };
  return { proveedor, peticiones };
}

const sinEspera = async () => {};

let ctx: Awaited<ReturnType<typeof despachoConUsuario>>;
let clienteId: string;
let expedienteId: string;

const CLIENTE = {
  nombre: "Elena Popescu Ficticia",
  documento_identidad: "99000202Z",
  email: "elena.ficticia@ejemplo.test",
  telefono: "+34 611 223 344",
  direccion: "Calle Imaginaria 12, 41001 Sevilla",
};
const CONTRARIO = { nombre: "Construcciones Inventadas del Sur, S.L.", documento_identidad: "B12345674" };

const TEXTO =
  `DEMANDA. Doña ${CLIENTE.nombre}, con DNI 99.000.202-Z, correo ${CLIENTE.email}, teléfono 611 22 33 44 y ` +
  `domicilio en ${CLIENTE.direccion}, interpone demanda contra ${CONTRARIO.nombre.toUpperCase()} (CIF ${CONTRARIO.documento_identidad}). ` +
  "Procedimiento ordinario 812/2026.";

async function nuevoDocumento(supabase: SupabaseClient, cambios: Record<string, unknown> = {}): Promise<string> {
  const id = crypto.randomUUID();
  const { error } = await supabase.from("documentos").insert({
    id,
    cliente_id: clienteId,
    expediente_id: expedienteId,
    nombre: "demanda.pdf",
    mime: "application/pdf",
    tamano: 100,
    ruta: `${ctx.despachoId}/${id}/demanda.pdf`,
    texto_extraido: TEXTO,
    ...cambios,
  });
  if (error) throw error;
  return id;
}

async function documento(id: string) {
  const { data, error } = await ctx.admin.from("documentos").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

async function registro(id: string) {
  const { data, error } = await ctx.admin.from("registro_ia").select("*").eq("documento_id", id).order("created_at");
  if (error) throw error;
  return data;
}

beforeAll(async () => {
  ctx = await despachoConUsuario("abogado");
  const { data: c, error: e1 } = await ctx.usuario.from("clientes").insert({ tipo: "fisica", ...CLIENTE }).select("id").single();
  if (e1) throw e1;
  clienteId = c.id;
  const { data: e, error: e2 } = await ctx.usuario
    .from("expedientes")
    .insert({ cliente_id: clienteId, titulo: "Reclamación de obra", materia: "Civil", jurisdiccion: "civil" })
    .select("id")
    .single();
  if (e2) throw e2;
  expedienteId = e.id;
  const { error: e3 } = await ctx.usuario.from("partes").insert({ expediente_id: expedienteId, rol: "contrario", ...CONTRARIO });
  if (e3) throw e3;
});

function deps(proveedor: Proveedor) {
  return { supabase: ctx.usuario, usuarioId: ctx.usuarioId, proveedor, dormir: sinEspera };
}

describe("leerDocumento: validación", () => {
  it("respuesta_invalida_reintenta_una_vez", async () => {
    const id = await nuevoDocumento(ctx.usuario);
    const p = proveedorGuionizado(["invalida", "valida"]);
    await leerDocumento(id, deps(p.proveedor));

    const doc = await documento(id);
    expect(doc.estado_lectura).toBe("leido");
    expect(doc.extraccion.datos.numero_autos).toBe("812/2026");
    // La ficha del cliente que devuelve el modelo vuelve a ser el nombre real antes de guardarse.
    expect(doc.extraccion.datos.cliente_detectado.nombre).toBe(CLIENTE.nombre);
    expect((await registro(id)).map((r) => r.resultado)).toEqual(["rechazado", "ok"]);
  });

  it("dos_respuestas_invalidas_dejan_error", async () => {
    const id = await nuevoDocumento(ctx.usuario);
    const p = proveedorGuionizado(["invalida", "invalida", "valida"]);
    await leerDocumento(id, deps(p.proveedor));

    const doc = await documento(id);
    expect(doc.estado_lectura).toBe("error");
    expect(doc.extraccion).toBeNull();
    expect(doc.error_lectura).toMatch(/no.*válid/i);
    expect(p.peticiones).toHaveLength(2);
  });

  it("error_del_proveedor_deja_error_y_registro", async () => {
    const id = await nuevoDocumento(ctx.usuario);
    const p = proveedorGuionizado([new ErrorProveedor("petición inválida", false, 400)]);
    await leerDocumento(id, deps(p.proveedor));

    expect((await documento(id)).estado_lectura).toBe("error");
    expect((await registro(id)).map((r) => [r.resultado, r.seudonimizado])).toEqual([["error", true]]);
  });

  it("sin_clave_deja_error_legible", async () => {
    // Sin ANTHROPIC_API_KEY el documento no se queda en «pendiente» para siempre: error con motivo (CA-2.1).
    const id = await nuevoDocumento(ctx.usuario);
    await leerDocumento(id, deps(elegirProveedor({})));

    const doc = await documento(id);
    expect(doc.estado_lectura).toBe("error");
    expect(doc.error_lectura).toMatch(/no está configurada/);
  });
});

async function subir(ruta: string, bytes: Uint8Array, tipo: string) {
  const { error } = await ctx.usuario.storage.from("documentos").upload(ruta, bytes, { contentType: tipo });
  if (error) throw error;
}

describe("leerDocumento: qué se envía al modelo", () => {
  it("carga_sin_datos_conocidos", async () => {
    const id = await nuevoDocumento(ctx.usuario);
    const p = proveedorGuionizado();
    await leerDocumento(id, deps(p.proveedor));

    const carga = JSON.stringify(p.peticiones[0].contenido);
    for (const dato of [CLIENTE.nombre, "99.000.202-Z", CLIENTE.email, "611 22 33 44", CLIENTE.direccion, CONTRARIO.nombre.toUpperCase(), CONTRARIO.documento_identidad]) {
      expect(carga, dato).not.toContain(dato);
    }
    expect((await registro(id)).every((r) => r.seudonimizado)).toBe(true);
  });

  it("imagen_sin_seudonimizar_queda_registrada", async () => {
    const id = crypto.randomUUID();
    const ruta = `${ctx.despachoId}/${id}/foto.jpg`;
    await subir(ruta, JPEG_1X1, "image/jpeg");
    await nuevoDocumento(ctx.usuario, { id, nombre: "foto.jpg", mime: "image/jpeg", ruta, texto_extraido: null });
    const p = proveedorGuionizado();
    await leerDocumento(id, deps(p.proveedor));

    expect(p.peticiones[0].contenido).toMatchObject({ tipo: "imagen", mime: "image/jpeg" });
    expect((await registro(id)).map((r) => r.seudonimizado)).toEqual([false]);
    expect((await documento(id)).extraccion.seudonimizado).toBe(false);
  });

  it("heic_usa_la_copia_jpeg", async () => {
    const id = crypto.randomUUID();
    const ruta = `${ctx.despachoId}/${id}/parte.heic`;
    const rutaPrevia = `${ctx.despachoId}/${id}/vista-previa.jpg`;
    await subir(rutaPrevia, JPEG_1X1, "image/jpeg");
    await nuevoDocumento(ctx.usuario, { id, nombre: "parte.heic", mime: "image/heic", ruta, ruta_vista_previa: rutaPrevia, texto_extraido: null });
    const p = proveedorGuionizado();
    await leerDocumento(id, deps(p.proveedor));

    expect(p.peticiones[0].contenido).toEqual({ tipo: "imagen", mime: "image/jpeg", base64: Buffer.from(JPEG_1X1).toString("base64") });
    expect((await documento(id)).estado_lectura).toBe("leido");
  });

  it("heic_sin_copia_queda_en_error", async () => {
    const id = crypto.randomUUID();
    await nuevoDocumento(ctx.usuario, { id, nombre: "parte.heic", mime: "image/heic", ruta: `${ctx.despachoId}/${id}/parte.heic`, texto_extraido: null });
    const p = proveedorGuionizado();
    await leerDocumento(id, deps(p.proveedor));

    const doc = await documento(id);
    expect(doc.estado_lectura).toBe("error");
    expect(doc.error_lectura).toMatch(/HEIC/);
    expect(p.peticiones).toHaveLength(0);
  });
});

describe("leerDocumento: una sola lectura", () => {
  it("documento_ya_leido_no_se_relee", async () => {
    for (const estado of ["leido", "revisado"]) {
      const id = await nuevoDocumento(ctx.usuario, { estado_lectura: estado });
      const p = proveedorGuionizado();
      expect(await leerDocumento(id, deps(p.proveedor))).toEqual({ estado: "omitido" });
      expect(p.peticiones, estado).toHaveLength(0);
    }
  });

  it("lectura_concurrente_una_llamada", async () => {
    const id = await nuevoDocumento(ctx.usuario);
    const p = proveedorGuionizado();
    const resultados = await Promise.all([leerDocumento(id, deps(p.proveedor)), leerDocumento(id, deps(p.proveedor))]);
    expect(p.peticiones).toHaveLength(1);
    expect(resultados.map((r) => r.estado).sort()).toEqual(["leido", "omitido"]);
  });

  it("documento_borrado_durante_la_lectura", async () => {
    const id = await nuevoDocumento(ctx.usuario);
    const base = proveedorGuionizado();
    const borraMientrasLee: Proveedor = {
      ...base.proveedor,
      async leer(p) {
        const { error } = await ctx.usuario.rpc("borrar", { p_tabla: "documentos", p_id: id });
        if (error) throw error;
        return base.proveedor.leer(p);
      },
    };
    await leerDocumento(id, deps(borraMientrasLee));

    const doc = await documento(id);
    expect(doc.deleted_at).not.toBeNull();
    expect(doc.extraccion).toBeNull();
    expect(doc.estado_lectura).toBe("leyendo");
  });
});

describe("registrar un documento", () => {
  it("subida_lanza_la_lectura", async () => {
    const id = crypto.randomUUID();
    const nombre = "demanda-subida.pdf";
    const ruta = rutaDocumento(ctx.despachoId, id, nombre);
    // pdfConTexto dibuja una sola línea en una página estrecha: lo que se sale no se extrae.
    await subir(ruta, await pdfConTexto("Demanda. Procedimiento ordinario 812/2026."), "application/pdf");

    const lecturas: Promise<unknown>[] = [];
    const p = proveedorGuionizado();
    const r = await registrarDocumentoCon(
      ctx.usuario,
      ctx.usuarioId,
      { documentoId: id, ruta, nombre, clienteId, expedienteId },
      (documentoId) => void lecturas.push(leerDocumento(documentoId, deps(p.proveedor))),
    );
    expect(r).toMatchObject({ ok: true, documentoId: id });
    await Promise.all(lecturas);

    const doc = await documento(id);
    expect(doc.estado_lectura).toBe("leido");
    expect(doc.extraccion.datos.numero_autos).toBe("812/2026");
  });
});

describe("leer los pendientes (CA-2.12)", () => {
  it("leer_pendientes_del_seed", async () => {
    // Un despacho propio, para no depender de lo que dejen los demás tests.
    const otro = await despachoConUsuario("abogado");
    const { data: c } = await otro.usuario.from("clientes").insert({ tipo: "fisica", nombre: "Cliente Pendientes Ficticio" }).select("id").single();
    const nuevo = async (estado: string) => {
      const id = crypto.randomUUID();
      const { error } = await otro.usuario.from("documentos").insert({
        id, cliente_id: c!.id, nombre: "escrito.pdf", mime: "application/pdf", tamano: 10,
        ruta: `${otro.despachoId}/${id}/escrito.pdf`, texto_extraido: "Escrito ficticio. Autos 55/2026.", estado_lectura: estado,
      });
      if (error) throw error;
      return id;
    };
    const pendientes = [await nuevo("pendiente"), await nuevo("pendiente")];
    const enError = await nuevo("error");
    await nuevo("leido");

    const p = proveedorGuionizado();
    expect(await leerPendientes(otro.usuario, otro.usuarioId, p.proveedor, { dormir: sinEspera })).toEqual({ leido: 2, error: 0, omitido: 0 });
    expect(p.peticiones).toHaveLength(2);
    for (const id of pendientes) {
      const { data } = await otro.admin.from("documentos").select("estado_lectura").eq("id", id).single();
      expect(data!.estado_lectura).toBe("leido");
    }
    const { data: e } = await otro.admin.from("documentos").select("estado_lectura").eq("id", enError).single();
    expect(e!.estado_lectura).toBe("error");

    // Idempotente: la segunda pasada no llama al modelo.
    expect(await leerPendientes(otro.usuario, otro.usuarioId, p.proveedor, { dormir: sinEspera })).toEqual({ leido: 0, error: 0, omitido: 0 });
    expect(p.peticiones).toHaveLength(2);
  });
});

describe("límite diario y lecturas del seed (CA-6.9)", () => {
  it("las_lecturas_del_seed_no_gastan_el_limite_diario", async () => {
    const otro = await despachoConUsuario("abogado");
    const { data: c } = await otro.usuario.from("clientes").insert({ tipo: "fisica", nombre: "Cliente Límite Ficticio" }).select("id").single();
    const nuevo = async () => {
      const id = crypto.randomUUID();
      const { error } = await otro.usuario.from("documentos").insert({
        id, cliente_id: c!.id, nombre: "escrito.pdf", mime: "application/pdf", tamano: 10,
        ruta: `${otro.despachoId}/${id}/escrito.pdf`, texto_extraido: "Escrito ficticio. Autos 57/2026.", estado_lectura: "pendiente",
      });
      if (error) throw error;
      return id;
    };
    await nuevo();
    const p = proveedorGuionizado();
    const hoy = hoyMadrid();

    // La lectura del seed deja su rastro en registro_ia, pero no cuenta para el límite.
    expect(await leerPendientes(otro.usuario, otro.usuarioId, p.proveedor, { dormir: sinEspera, origen: "seed" })).toEqual({ leido: 1, error: 0, omitido: 0 });
    const { count } = await otro.admin.from("registro_ia").select("id", { count: "exact", head: true }).eq("usuario_id", otro.usuarioId);
    expect(count).toBe(1);
    expect(await llamadasHoy(otro.usuario, otro.usuarioId, hoy)).toBe(0);

    // Una lectura desde la app sí cuenta.
    await leerDocumento(await nuevo(), { supabase: otro.usuario, usuarioId: otro.usuarioId, proveedor: p.proveedor, dormir: sinEspera });
    expect(await llamadasHoy(otro.usuario, otro.usuarioId, hoy)).toBe(1);
  });
});

describe("lecturas colgadas (CA-2.1)", () => {
  it("leer_pendientes_recupera_lecturas_colgadas", async () => {
    // Si after() muere a mitad, el documento queda en «leyendo»: pasados 5 minutos se vuelve a leer.
    const otro = await despachoConUsuario("abogado");
    const { data: c } = await otro.usuario.from("clientes").insert({ tipo: "fisica", nombre: "Cliente Colgadas Ficticio" }).select("id").single();
    const nuevo = async (minutos: number) => {
      const id = crypto.randomUUID();
      const { error } = await otro.usuario.from("documentos").insert({
        id, cliente_id: c!.id, nombre: "escrito.pdf", mime: "application/pdf", tamano: 10,
        ruta: `${otro.despachoId}/${id}/escrito.pdf`, texto_extraido: "Escrito ficticio. Autos 56/2026.", estado_lectura: "leyendo",
        updated_at: new Date(Date.now() - minutos * 60_000).toISOString(),
      });
      if (error) throw error;
      return id;
    };
    const colgada = await nuevo(10);
    const enCurso = await nuevo(1);

    const p = proveedorGuionizado();
    expect(await leerPendientes(otro.usuario, otro.usuarioId, p.proveedor, { dormir: sinEspera })).toEqual({ leido: 1, error: 0, omitido: 0 });
    const estado = async (id: string) => (await otro.admin.from("documentos").select("estado_lectura").eq("id", id).single()).data!.estado_lectura;
    expect(await estado(colgada)).toBe("leido");
    expect(await estado(enCurso)).toBe("leyendo");
  });
});

describe("la lectura respeta los límites de IA (M-1)", () => {
  async function preparar() {
    const otro = await despachoConUsuario("abogado");
    const { data: c } = await otro.usuario.from("clientes").insert({ tipo: "fisica", nombre: "Cliente Gasto Ficticio" }).select("id").single();
    const id = crypto.randomUUID();
    const { error } = await otro.usuario.from("documentos").insert({
      id, cliente_id: c!.id, nombre: "escaneado.pdf", mime: "application/pdf", tamano: 10,
      ruta: `${otro.despachoId}/${id}/escaneado.pdf`, texto_extraido: "Escrito ficticio.", estado_lectura: "pendiente",
    });
    if (error) throw error;
    const gastar = (n: number, origen: "app" | "seed" = "app") =>
      Promise.all(Array.from({ length: n }, () =>
        registrarLlamada(otro.usuario, { usuarioId: otro.usuarioId, expedienteId: null, documentoId: null, funcion: "asistente", modelo: "simulado", tokensEntrada: 1, tokensSalida: 1, seudonimizado: true, resultado: "ok", origen }),
      ));
    return { otro, id, gastar };
  }

  it("lectura_respeta_el_limite_diario", async () => {
    const { otro, id, gastar } = await preparar();
    await gastar(3);
    const r = await comprobarLimiteLectura(otro.usuario, otro.usuarioId, id, { diario: 3, porMinuto: 100 });
    expect(r).toEqual({ ok: false, motivo: expect.stringMatching(/límite diario/) });
    const { data } = await otro.admin.from("documentos").select("estado_lectura, error_lectura").eq("id", id).single();
    // Queda en error con el motivo: «Reintentar» la vuelve a lanzar cuando haya cupo.
    expect(data).toEqual({ estado_lectura: "error", error_lectura: expect.stringMatching(/límite diario/) });
  });

  it("lectura_respeta_el_limite_por_minuto", async () => {
    const { otro, id, gastar } = await preparar();
    await gastar(2);
    const r = await comprobarLimiteLectura(otro.usuario, otro.usuarioId, id, { diario: 100, porMinuto: 2 });
    expect(r).toEqual({ ok: false, motivo: expect.stringMatching(/minuto/) });
  });

  it("con_cupo_la_lectura_sigue_y_el_documento_no_cambia", async () => {
    const { otro, id, gastar } = await preparar();
    await gastar(2);
    await gastar(5, "seed"); // las lecturas del seed no cuentan para el límite diario (CA-6.9)
    expect(await comprobarLimiteLectura(otro.usuario, otro.usuarioId, id, { diario: 3, porMinuto: 100 })).toEqual({ ok: true });
    const { data } = await otro.admin.from("documentos").select("estado_lectura").eq("id", id).single();
    expect(data!.estado_lectura).toBe("pendiente");
  });
});
