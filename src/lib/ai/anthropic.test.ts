import { describe, expect, it } from "vitest";
import { crearProveedorAnthropic } from "@/lib/ai/anthropic";
import { esquemaParaModelo } from "@/lib/ai/extraccion/esquema";
import { ErrorProveedor } from "@/lib/ai/proveedor";

/**
 * Doble del SDK: el cliente real de @anthropic-ai/sdk con un fetch que captura la petición HTTP. Así se
 * comprueba la petición que construye la versión instalada, no una imitación.
 */
function fetchFalso(respuestas: Array<() => Response>) {
  const peticiones: Array<{ url: string; cuerpo: Record<string, unknown> }> = [];
  const f = async (url: string | URL | Request, init?: RequestInit) => {
    peticiones.push({ url: String(url), cuerpo: JSON.parse(String(init?.body ?? "{}")) });
    const r = respuestas[Math.min(peticiones.length - 1, respuestas.length - 1)];
    return r();
  };
  return { fetch: f as typeof fetch, peticiones };
}

function mensaje(salida: unknown) {
  return () =>
    Response.json({
      id: "msg_prueba", type: "message", role: "assistant", model: "claude-haiku-5-5",
      content: [{ type: "text", text: JSON.stringify(salida) }],
      stop_reason: "end_turn", stop_sequence: null,
      usage: { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 0, cache_read_input_tokens: 900 },
    });
}

const PETICION = { sistema: "Eres un lector de documentos.", contenido: { tipo: "texto" as const, texto: "Hola" }, esquema: esquemaParaModelo };

describe("adaptador de Anthropic", () => {
  it("peticion_con_cache_control", async () => {
    const f = fetchFalso([mensaje({ tipo_documental: "Sentencia" })]);
    const r = await crearProveedorAnthropic({ apiKey: "clave-de-prueba", fetch: f.fetch }).leer(PETICION);

    const cuerpo = f.peticiones[0].cuerpo;
    expect(cuerpo.system).toEqual([{ type: "text", text: "Eres un lector de documentos.", cache_control: { type: "ephemeral" } }]);
    expect(cuerpo.model).toBe("claude-haiku-5-5");
    expect(cuerpo.output_config).toMatchObject({ format: { type: "json_schema" } });
    // La salida llega sin validar (la normalización la hace quien llama) y los tokens cuentan la caché.
    expect(r).toEqual({ salida: { tipo_documental: "Sentencia" }, modelo: "claude-haiku-5-5", tokensEntrada: 1000, tokensSalida: 50 });
  });

  it("salida_cortada_llega_como_salida_invalida", async () => {
    // Cortada por max_tokens: no es JSON. No es un error del proveedor: es una salida que no valida (CA-2.3).
    const cortada = () =>
      Response.json({
        id: "msg_prueba", type: "message", role: "assistant", model: "claude-haiku-5-5",
        content: [{ type: "text", text: '{"tipo_documental": "sente' }],
        stop_reason: "max_tokens", stop_sequence: null,
        usage: { input_tokens: 100, output_tokens: 2048 },
      });
    const f = fetchFalso([cortada]);
    const r = await crearProveedorAnthropic({ apiKey: "clave-de-prueba", fetch: f.fetch }).leer(PETICION);
    expect(r.salida).toEqual({ salida_no_json: '{"tipo_documental": "sente' });
    expect(r.tokensSalida).toBe(2048);
  });

  it("sdk_sin_reintentos_propios", async () => {
    const error = (estado: number) => () =>
      Response.json({ type: "error", error: { type: "api_error", message: "fallo" } }, { status: estado });
    const f = fetchFalso([error(500)]);
    const leer = crearProveedorAnthropic({ apiKey: "clave-de-prueba", fetch: f.fetch }).leer(PETICION);
    await expect(leer).rejects.toMatchObject({ name: "ErrorProveedor", transitorio: true, estado: 500 });
    expect(f.peticiones).toHaveLength(1);

    const g = fetchFalso([error(400)]);
    const mala = crearProveedorAnthropic({ apiKey: "clave-de-prueba", fetch: g.fetch }).leer(PETICION);
    await expect(mala).rejects.toBeInstanceOf(ErrorProveedor);
    await expect(mala).rejects.toMatchObject({ transitorio: false, estado: 400 });
  });
});

describe("adaptador de Anthropic: conversar (capa 4)", () => {
  const herramientas = [{ nombre: "buscar", descripcion: "Busca.", esquema: { type: "object", properties: { texto: { type: "string" } }, required: ["texto"] } }];

  it("traduce_herramientas_y_mensajes_y_la_llamada_de_vuelta", async () => {
    const f = fetchFalso([
      () =>
        Response.json({
          id: "msg_1", type: "message", role: "assistant", model: "claude-sonnet-5-6",
          content: [{ type: "text", text: "Busco." }, { type: "tool_use", id: "toolu_1", name: "buscar", input: { texto: "[CLIENTE_1A2B]" } }],
          stop_reason: "tool_use", stop_sequence: null,
          usage: { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
        }),
    ]);
    const r = await crearProveedorAnthropic({ apiKey: "clave-de-prueba", fetch: f.fetch }).conversar({
      sistema: "Eres el asistente.",
      herramientas,
      mensajes: [
        { rol: "usuario", bloques: [{ tipo: "texto", texto: "Hola" }] },
        { rol: "asistente", bloques: [{ tipo: "llamada", id: "toolu_0", nombre: "buscar", entrada: { texto: "x" } }] },
        { rol: "usuario", bloques: [{ tipo: "resultado", idLlamada: "toolu_0", contenido: "[]", esError: true }] },
      ],
    });
    const cuerpo = f.peticiones[0].cuerpo;
    expect(cuerpo.model).toBe("claude-sonnet-5-6");
    expect(cuerpo.tools).toEqual([{ name: "buscar", description: "Busca.", input_schema: herramientas[0].esquema, cache_control: { type: "ephemeral" } }]);
    expect(cuerpo.messages).toEqual([
      { role: "user", content: [{ type: "text", text: "Hola" }] },
      { role: "assistant", content: [{ type: "tool_use", id: "toolu_0", name: "buscar", input: { texto: "x" } }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_0", content: "[]", is_error: true }] },
    ]);
    expect(r).toEqual({
      bloques: [{ tipo: "texto", texto: "Busco." }, { tipo: "llamada", id: "toolu_1", nombre: "buscar", entrada: { texto: "[CLIENTE_1A2B]" } }],
      parada: "herramientas", modelo: "claude-sonnet-5-6", tokensEntrada: 10, tokensSalida: 5,
    });
  });

  it("error_del_api_se_traduce", async () => {
    const f = fetchFalso([() => Response.json({ type: "error", error: { type: "overloaded_error", message: "Overloaded" } }, { status: 529 })]);
    await expect(crearProveedorAnthropic({ apiKey: "k", fetch: f.fetch }).conversar({ sistema: "s", herramientas, mensajes: [{ rol: "usuario", bloques: [{ tipo: "texto", texto: "a" }] }] }))
      .rejects.toMatchObject({ transitorio: true, estado: 529 });
  });
});
