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

export interface Proveedor {
  readonly nombre: "anthropic" | "simulado";
  readonly modelo: string;
  leer(p: Peticion): Promise<Respuesta>;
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

type Entorno = Record<string, string | undefined>;

export function elegirProveedor(entorno: Entorno = process.env): Proveedor {
  if (entorno.TOGA_IA_SIMULADA === "1") {
    if (entorno.VERCEL_ENV === "production") {
      throw new Error("El proveedor de IA simulado no se puede usar en producción (TOGA_IA_SIMULADA=1).");
    }
    return proveedorSimulado;
  }
  const clave = entorno.ANTHROPIC_API_KEY;
  if (!clave) throw new Error("Falta ANTHROPIC_API_KEY en el servidor.");
  return crearProveedorAnthropic({ apiKey: clave });
}
