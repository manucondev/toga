import { describe, expect, it, vi } from "vitest";
import { z } from "zod/v4";
import { HERRAMIENTAS, herramientasPara, type Herramienta } from "@/lib/ai/asistente/herramientas";
import { ejecutarHerramienta, type ContextoHerramienta } from "@/lib/ai/asistente/ejecutar";

const CONTEXTO = { supabase: {} as never, usuarioId: "u1", conversacionId: "c1", expedienteId: null } satisfies ContextoHerramienta;

describe("herramientas del asistente (CA-4.4)", () => {
  it("lista_de_herramientas_es_exactamente_la_permitida", () => {
    expect(HERRAMIENTAS.map((h) => h.nombre).sort()).toEqual([
      "buscar",
      "leer_bitacora",
      "leer_documento",
      "leer_expediente",
      "leer_memoria",
      "listar_eventos",
      "listar_plazos",
      "listar_tareas",
      "proponer_anotacion",
      "proponer_borrador",
      "proponer_evento",
      "proponer_memoria",
      "proponer_plazo",
      "proponer_tarea",
    ]);
  });

  it("ninguna_herramienta_borra_envia_ni_cierra", () => {
    // Verbos completos: «proponer_borrador» redacta, no borra (y no envía: lo comprueba su propia descripción).
    const prohibidas = /(^|_)(borrar|eliminar|delete|enviar|mandar|send|cerrar|archivar|modificar|actualizar|editar)(_|$)|cliente/i;
    for (const h of HERRAMIENTAS) expect(h.nombre).not.toMatch(prohibidas);
  });

  it("el_borrador_no_se_envia", () => {
    const borrador = HERRAMIENTAS.find((h) => h.nombre === "proponer_borrador")!;
    expect(borrador.descripcion).toMatch(/no envía nada/);
  });

  it("las_de_propuesta_solo_proponen", () => {
    const tipos = Object.fromEntries(HERRAMIENTAS.map((h) => [h.nombre, h.tipo]));
    for (const [nombre, tipo] of Object.entries(tipos)) expect(tipo).toBe(nombre.startsWith("proponer_") ? "propuesta" : "lectura");
  });
});

describe("ejecutarHerramienta (CA-4.5)", () => {
  const espia = vi.fn(async () => ({ hola: "mundo" }));
  const prueba: Herramienta = {
    nombre: "prueba",
    descripcion: "Herramienta de prueba.",
    tipo: "lectura",
    argumentos: z.object({ id: z.uuid(), n: z.number().int().min(1) }),
    ejecutar: espia,
  };

  it("argumento_invalido_no_ejecuta_y_devuelve_error", async () => {
    espia.mockClear();
    const r = await ejecutarHerramienta("prueba", { id: "no-es-un-uuid", n: 0 }, CONTEXTO, [prueba]);
    expect(r.esError).toBe(true);
    expect(r.contenido).toMatch(/id/);
    expect(espia).not.toHaveBeenCalled();
  });

  it("herramienta_desconocida_no_ejecuta", async () => {
    espia.mockClear();
    const r = await ejecutarHerramienta("borrar_expediente", { id: "x" }, CONTEXTO, [prueba]);
    expect(r.esError).toBe(true);
    expect(r.contenido).toMatch(/no existe/);
    expect(espia).not.toHaveBeenCalled();
  });

  it("argumento_valido_ejecuta_con_lo_validado", async () => {
    espia.mockClear();
    const id = "0b9c0d6e-2a3b-4c5d-8e9f-0a1b2c3d4e5f";
    const r = await ejecutarHerramienta("prueba", { id, n: 2, extra: "se ignora" }, CONTEXTO, [prueba]);
    expect(r.esError).toBe(false);
    expect(JSON.parse(r.contenido)).toEqual({ hola: "mundo" });
    expect(espia).toHaveBeenCalledWith({ id, n: 2 }, CONTEXTO);
  });

  it("fallo_al_ejecutar_vuelve_como_error_sin_detalles_internos", async () => {
    const rota: Herramienta = { ...prueba, nombre: "rota", ejecutar: async () => { throw new Error("connection string secreta"); } };
    const r = await ejecutarHerramienta("rota", { id: "0b9c0d6e-2a3b-4c5d-8e9f-0a1b2c3d4e5f", n: 1 }, CONTEXTO, [rota]);
    expect(r.esError).toBe(true);
    expect(r.contenido).not.toMatch(/secreta/);
  });
});

describe("herramientas según el rol (B14)", () => {
  it("a la becaria no se le ofrece proponer plazos ni memorias, que no podría confirmar", () => {
    const nombres = herramientasPara("becario").map((h) => h.nombre);
    expect(nombres).not.toContain("proponer_plazo");
    expect(nombres).not.toContain("proponer_memoria");
    expect(nombres).toContain("proponer_tarea");
    expect(nombres).toContain("proponer_anotacion");
  });
  it("abogado y socio tienen todas", () => {
    expect(herramientasPara("abogado")).toHaveLength(HERRAMIENTAS.length);
    expect(herramientasPara("socio")).toHaveLength(HERRAMIENTAS.length);
  });
});

/**
 * Doble de Supabase que apunta cada operación. Solo contesta a lo que usan las herramientas de propuesta: crear
 * la fila de propuestas_ia y leer un evento. Cualquier escritura en otra tabla queda apuntada y el test la ve.
 */
function supabaseEspia(filas: Record<string, unknown> = {}) {
  const operaciones: Array<{ tabla: string; op: string; datos?: unknown }> = [];
  const supabase = {
    from(tabla: string) {
      let op = "select";
      let datos: unknown;
      const b = {
        select: () => b, eq: () => b, is: () => b, gte: () => b, order: () => b, limit: () => b, neq: () => b,
        insert: (d: unknown) => ((op = "insert"), (datos = d), b),
        update: (d: unknown) => ((op = "update"), (datos = d), b),
        maybeSingle: () => fin(), single: () => fin(),
        then: (ok: (v: unknown) => unknown) => fin().then(ok),
      };
      const fin = async () => {
        operaciones.push({ tabla, op, datos });
        if (tabla === "propuestas_ia" && op === "insert") return { data: { id: "11111111-2222-4333-8444-555555555555" }, error: null };
        return { data: filas[tabla] ?? null, error: null };
      };
      return b;
    },
  };
  return { supabase: supabase as never, operaciones };
}

describe("proponer_evento (Salgo del juzgado, CA-6.37 a CA-6.40)", () => {
  const evento = HERRAMIENTAS.find((h) => h.nombre === "proponer_evento")!;
  const EXP = "0b9c0d6e-2a3b-4c5d-8e9f-0a1b2c3d4e5f";
  const EVENTO = "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
  const HOY = "2026-12-28";
  const crear = { accion: "crear", expediente_id: EXP, tipo: "senalamiento", titulo: "Vista oral", fecha: "2027-02-15", hora: "10:00", fecha_dicha: "el 15 de febrero a las diez" };
  const ctx = (s: ReturnType<typeof supabaseEspia>, extra: Partial<ContextoHerramienta> = {}) => ({ ...CONTEXTO, supabase: s.supabase, hoy: HOY, ...extra });

  it("existe_y_es_de_propuesta", () => {
    expect(evento?.tipo).toBe("propuesta");
  });

  it("valida_los_argumentos: mover sin evento_id o crear sin título no pasan", () => {
    expect(evento.argumentos.safeParse(crear).success).toBe(true);
    expect(evento.argumentos.safeParse({ ...crear, accion: "mover" }).success).toBe(false);
    expect(evento.argumentos.safeParse({ ...crear, titulo: undefined }).success).toBe(false);
    expect(evento.argumentos.safeParse({ ...crear, hora: "25:00" }).success).toBe(false);
    expect(evento.argumentos.safeParse({ ...crear, fecha: "15/02/2027" }).success).toBe(false);
    expect(evento.argumentos.safeParse({ ...crear, tipo: "juicio" }).success).toBe(false);
  });

  it("proponer_solo_crea_la_propuesta: no escribe en eventos", async () => {
    const s = supabaseEspia();
    const r = await ejecutarHerramienta("proponer_evento", crear, ctx(s), HERRAMIENTAS);
    expect(r.esError).toBe(false);
    expect(s.operaciones.filter((o) => o.op !== "select")).toEqual([
      { tabla: "propuestas_ia", op: "insert", datos: expect.objectContaining({ tipo: "evento", expediente_id: EXP }) },
    ]);
    expect(JSON.parse(r.contenido).vista).toMatchObject({ cuando: "lunes 15 de febrero de 2027, a las 10:00" });
  });

  it("una_fecha_pasada_o_que_no_cuadra_no_crea_propuesta", async () => {
    for (const malo of [{ fecha: "2026-12-20", fecha_dicha: "el 20 de diciembre a las diez" }, { fecha: "2027-02-16" }, { fecha_dicha: "la semana que viene a las diez" }]) {
      const s = supabaseEspia();
      const r = await ejecutarHerramienta("proponer_evento", { ...crear, ...malo }, ctx(s), HERRAMIENTAS);
      expect(r.esError, JSON.stringify(malo)).toBe(true);
      expect(s.operaciones.filter((o) => o.op !== "select")).toEqual([]);
    }
  });

  it("mover_guarda_como_estaba_el_evento_para_que_se_vea_el_cambio", async () => {
    const s = supabaseEspia({ eventos: { id: EVENTO, tipo: "senalamiento", titulo: "Vista oral", inicio: "2027-01-20T09:00:00+00:00", fin: null, lugar: null, expediente_id: EXP } });
    const r = await ejecutarHerramienta("proponer_evento", { accion: "mover", evento_id: EVENTO, fecha: "2027-02-15", hora: "10:00", fecha_dicha: "el 15 de febrero a las diez" }, ctx(s), HERRAMIENTAS);
    expect(r.esError).toBe(false);
    const insert = s.operaciones.find((o) => o.op === "insert")!;
    expect(insert.datos).toMatchObject({ tipo: "evento", expediente_id: EXP, datos: { accion: "mover", evento_id: EVENTO, titulo: "Vista oral", inicio_anterior: "2027-01-20T09:00:00+00:00" } });
    expect(s.operaciones.some((o) => o.tabla === "eventos" && o.op !== "select")).toBe(false);
  });

  it("mover_un_evento_que_no_ve_es_error", async () => {
    const s = supabaseEspia();
    const r = await ejecutarHerramienta("proponer_evento", { accion: "mover", evento_id: EVENTO, fecha: "2027-02-15", hora: "10:00", fecha_dicha: "el 15 de febrero a las diez" }, ctx(s), HERRAMIENTAS);
    expect(r.esError).toBe(true);
    expect(s.operaciones.some((o) => o.op === "insert")).toBe(false);
  });

  it("con_el_expediente_fijado_por_el_dictado_no_propone_en_otro", async () => {
    const s = supabaseEspia();
    const otro = "2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a";
    const r = await ejecutarHerramienta("proponer_evento", { ...crear, expediente_id: otro }, ctx(s, { expedienteFijo: EXP }), HERRAMIENTAS);
    expect(r.esError).toBe(true);
    expect(s.operaciones.some((o) => o.op === "insert")).toBe(false);
  });

  it("la_becaria_no_lo_recibe (la RLS no le deja crear ni mover eventos)", () => {
    expect(herramientasPara("becario").map((h) => h.nombre)).not.toContain("proponer_evento");
    expect(herramientasPara("abogado").map((h) => h.nombre)).toContain("proponer_evento");
  });
});

describe("proponer_tarea con fecha dictada", () => {
  const CTX = (s: ReturnType<typeof supabaseEspia>) => ({ ...CONTEXTO, supabase: s.supabase, hoy: "2026-12-28" });
  it("rechaza_una_fecha_limite_pasada", async () => {
    const s = supabaseEspia();
    const r = await ejecutarHerramienta("proponer_tarea", { titulo: "Pedir informe", fecha_limite: "2026-12-01" }, CTX(s), HERRAMIENTAS);
    expect(r.esError).toBe(true);
  });
  it("con_fecha_dicha_comprueba_que_cuadra", async () => {
    const ok = await ejecutarHerramienta("proponer_tarea", { titulo: "Pedir informe", fecha_limite: "2027-01-05", fecha_dicha: "antes del día 5" }, CTX(supabaseEspia()), HERRAMIENTAS);
    expect(ok.esError).toBe(false);
    const mal = await ejecutarHerramienta("proponer_tarea", { titulo: "Pedir informe", fecha_limite: "2027-01-06", fecha_dicha: "antes del día 5" }, CTX(supabaseEspia()), HERRAMIENTAS);
    expect(mal.esError).toBe(true);
  });
});
