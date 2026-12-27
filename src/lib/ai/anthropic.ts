import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { AutoParseableOutputFormat } from "@anthropic-ai/sdk/lib/parser";
import type { ContentBlockParam, MessageParam, Tool } from "@anthropic-ai/sdk/resources/messages/messages";
import {
  ErrorProveedor,
  type Contenido,
  type MensajeChat,
  type Peticion,
  type PeticionChat,
  type Proveedor,
  type Respuesta,
  type RespuestaChat,
} from "@/lib/ai/proveedor";

/**
 * Único adaptador de @anthropic-ai/sdk (1.25). Contrato comprobado en los .d.ts instalados el 27-12-2026:
 * `messages.parse()` + `output_config.format` = `zodOutputFormat(esquema)`; bloques `image` (base64 JPEG/PNG)
 * y `document` (base64 PDF); `cache_control: { type: "ephemeral" }` en un bloque de texto del `system`.
 */

export const MODELO_LECTURA = "claude-haiku-5-5";
/** Asistente (spec §7.1). */
export const MODELO_ASISTENTE = "claude-sonnet-5-6";
const MAX_TOKENS_ASISTENTE = 4096;
const MAX_TOKENS = 2048;
const TIEMPO_MAXIMO_MS = 60_000;

/** El SDK no reintenta: cada intento pasa por conReintentos() y queda en registro_ia (CA-2.4). */
export function crearClienteAnthropic(opciones: { apiKey: string; fetch?: typeof fetch }): Anthropic {
  return new Anthropic({ apiKey: opciones.apiKey, maxRetries: 0, timeout: TIEMPO_MAXIMO_MS, fetch: opciones.fetch });
}

/**
 * El JSON Schema sale del esquema Zod, pero el `parse` del SDK solo convierte el JSON: la validación (con
 * normalización de enums) la hace quien llama, porque Haiku 5.5 no garantiza las mayúsculas de un enum y el
 * parse del SDK lanzaría antes de poder normalizar.
 */
function formatoSinValidar(esquema: Peticion["esquema"]): AutoParseableOutputFormat<unknown> {
  const { type, schema } = zodOutputFormat(esquema);
  // Una salida que no es JSON (p. ej. cortada por max_tokens) es una salida inválida, no un fallo del
  // proveedor: llega a quien llama, que la rechaza al validar y hace la segunda llamada (CA-2.3).
  const parse = (texto: string): unknown => {
    try {
      return JSON.parse(texto);
    } catch {
      return { salida_no_json: texto.slice(0, 200) };
    }
  };
  return { type, schema, parse };
}

const INSTRUCCION = "Lee el documento adjunto y devuelve la extracción con el formato indicado.";

function bloques(c: Contenido): ContentBlockParam[] {
  switch (c.tipo) {
    case "texto":
      return [{ type: "text", text: `${INSTRUCCION}\n\n<documento>\n${c.texto}\n</documento>` }];
    case "imagen":
      return [
        { type: "image", source: { type: "base64", media_type: c.mime, data: c.base64 } },
        { type: "text", text: INSTRUCCION },
      ];
    case "pdf":
      return [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: c.base64 } },
        { type: "text", text: INSTRUCCION },
      ];
  }
}

function mensajesApi(mensajes: MensajeChat[]): MessageParam[] {
  return mensajes.map((m): MessageParam =>
    m.rol === "usuario"
      ? {
          role: "user",
          content: m.bloques.map((b) =>
            b.tipo === "texto" ? { type: "text" as const, text: b.texto } : { type: "tool_result" as const, tool_use_id: b.idLlamada, content: b.contenido, is_error: b.esError },
          ),
        }
      : {
          role: "assistant",
          content: m.bloques.map((b) => (b.tipo === "texto" ? { type: "text" as const, text: b.texto } : { type: "tool_use" as const, id: b.id, name: b.nombre, input: b.entrada })),
        },
  );
}

/** Traduce los errores del SDK al contrato de ErrorProveedor. */
export function traducirError(e: unknown): ErrorProveedor {
  if (e instanceof ErrorProveedor) return e;
  if (e instanceof Anthropic.APIConnectionError) {
    // Incluye APIConnectionTimeoutError: red caída o tiempo agotado.
    return new ErrorProveedor(`Sin conexión con el proveedor de IA: ${e.message}`, true);
  }
  if (e instanceof Anthropic.APIError) {
    const estado = e.status;
    const transitorio = estado === 408 || estado === 429 || (estado !== undefined && estado >= 500);
    return new ErrorProveedor(`El proveedor de IA respondió ${estado ?? "sin estado"}: ${e.message}`, transitorio, estado);
  }
  if (e instanceof SyntaxError) return new ErrorProveedor(`La respuesta no es JSON: ${e.message}`, false);
  if (e instanceof Error) return new ErrorProveedor(e.message, false);
  return new ErrorProveedor(String(e), false);
}

export function crearProveedorAnthropic(opciones: { apiKey: string; fetch?: typeof fetch }): Proveedor {
  const cliente = crearClienteAnthropic(opciones);
  return {
    nombre: "anthropic",
    modelo: MODELO_LECTURA,
    async leer(p: Peticion): Promise<Respuesta> {
      try {
        const r = await cliente.messages.parse({
          model: MODELO_LECTURA,
          max_tokens: MAX_TOKENS,
          system: [{ type: "text", text: p.sistema, cache_control: { type: "ephemeral" } }],
          messages: [{ role: "user", content: bloques(p.contenido) }],
          output_config: { format: formatoSinValidar(p.esquema) },
        });
        const u = r.usage;
        return {
          salida: r.parsed_output,
          modelo: r.model,
          tokensEntrada: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
          tokensSalida: u.output_tokens,
        };
      } catch (e) {
        throw traducirError(e);
      }
    },
    async conversar(p: PeticionChat): Promise<RespuestaChat> {
      // La caché de prompts cubre las herramientas y el sistema (CA-7.4): el punto de corte va en la última herramienta.
      const tools: Tool[] = p.herramientas.map((h, i) => ({
        name: h.nombre,
        description: h.descripcion,
        input_schema: h.esquema as Tool["input_schema"],
        ...(i === p.herramientas.length - 1 ? { cache_control: { type: "ephemeral" as const } } : {}),
      }));
      try {
        const r = await cliente.messages.create({
          model: MODELO_ASISTENTE,
          max_tokens: MAX_TOKENS_ASISTENTE,
          system: [{ type: "text", text: p.sistema, cache_control: { type: "ephemeral" } }],
          tools,
          messages: mensajesApi(p.mensajes),
        });
        const bloques: RespuestaChat["bloques"] = [];
        for (const b of r.content) {
          if (b.type === "text") bloques.push({ tipo: "texto", texto: b.text });
          else if (b.type === "tool_use") bloques.push({ tipo: "llamada", id: b.id, nombre: b.name, entrada: b.input });
        }
        const u = r.usage;
        return {
          bloques,
          parada: r.stop_reason === "tool_use" ? "herramientas" : r.stop_reason === "end_turn" || r.stop_reason === "stop_sequence" ? "fin" : "corte",
          modelo: r.model,
          tokensEntrada: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
          tokensSalida: u.output_tokens,
        };
      } catch (e) {
        throw traducirError(e);
      }
    },
  };
}
