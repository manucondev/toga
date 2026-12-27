import type { z } from "zod/v4";
import { crearProveedorAnthropic } from "@/lib/ai/anthropic";
import { proveedorSimulado } from "@/lib/ai/simulado";

/**
 * Único punto de entrada a los modelos (spec §3): el resto de la app solo conoce esta interfaz.
 * Las implementaciones son Anthropic (anthropic.ts) y la simulada para tests y e2e (simulado.ts).
 */

export type Contenido =
  | { tipo: "texto"; texto: string }
  | { tipo: "imagen"; mime: "image/jpeg" | "image/png"; base64: string }
  | { tipo: "pdf"; base64: string };

export type Peticion = {
  sistema: string;
  contenido: Contenido;
  esquema: z.ZodType;
  /** Solo lo usa el proveedor simulado para elegir su respuesta; no se envía a ningún modelo. */
  nombreArchivo?: string;
};

export type Respuesta = { salida: unknown; modelo: string; tokensEntrada: number; tokensSalida: number };

/** Conversación con herramientas (asistente, capa 4), independiente del proveedor. */
export type BloqueTexto = { tipo: "texto"; texto: string };
export type BloqueLlamada = { tipo: "llamada"; id: string; nombre: string; entrada: unknown };
export type BloqueResultado = { tipo: "resultado"; idLlamada: string; contenido: string; esError: boolean };
export type MensajeChat =
  | { rol: "usuario"; bloques: Array<BloqueTexto | BloqueResultado> }
  | { rol: "asistente"; bloques: Array<BloqueTexto | BloqueLlamada> };
export type DefinicionHerramienta = { nombre: string; descripcion: string; esquema: Record<string, unknown> };
export type PeticionChat = { sistema: string; mensajes: MensajeChat[]; herramientas: DefinicionHerramienta[] };
export type RespuestaChat = {
  bloques: Array<BloqueTexto | BloqueLlamada>;
  /** herramientas: el modelo espera los resultados; fin: ha terminado; corte: se quedó sin tokens u otro motivo. */
  parada: "fin" | "herramientas" | "corte";
  modelo: string;
  tokensEntrada: number;
  tokensSalida: number;
};

export interface Proveedor {
  readonly nombre: "anthropic" | "simulado";
  readonly modelo: string;
  leer(p: Peticion): Promise<Respuesta>;
  conversar(p: PeticionChat): Promise<RespuestaChat>;
}

/** Error de un proveedor. `transitorio`: límite de peticiones, 5xx o tiempo agotado; se puede reintentar (CA-2.4). */
export class ErrorProveedor extends Error {
  constructor(
    message: string,
    readonly transitorio: boolean,
    readonly estado?: number,
  ) {
    super(message);
    this.name = "ErrorProveedor";
  }
}

/** Falta configuración del servidor (la clave): no se reintenta y el motivo lo ve el usuario. */
export class ErrorConfiguracion extends ErrorProveedor {
  constructor(message: string) {
    super(message, false);
    this.name = "ErrorConfiguracion";
  }
}

/** Sin clave no se lanza al elegir: cada lectura falla con ErrorConfiguracion y el documento pasa a error. */
function proveedorSinConfigurar(): Proveedor {
  return {
    nombre: "anthropic",
    modelo: "sin-configurar",
    leer: () => Promise.reject(new ErrorConfiguracion("Falta ANTHROPIC_API_KEY en el servidor.")),
    conversar: () => Promise.reject(new ErrorConfiguracion("Falta ANTHROPIC_API_KEY en el servidor.")),
  };
}

type Entorno = Record<string, string | undefined>;

export function elegirProveedor(entorno: Entorno = process.env): Proveedor {
  if (entorno.TOGA_IA_SIMULADA === "1") {
    if (entorno.VERCEL_ENV === "production") {
      throw new Error("El proveedor de IA simulado no se puede usar en producción (TOGA_IA_SIMULADA=1).");
    }
    return proveedorSimulado;
  }
  const clave = entorno.ANTHROPIC_API_KEY;
  if (!clave) return proveedorSinConfigurar();
  return crearProveedorAnthropic({ apiKey: clave });
}
