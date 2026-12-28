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
      "listar_plazos",
      "listar_tareas",
      "proponer_anotacion",
      "proponer_borrador",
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
