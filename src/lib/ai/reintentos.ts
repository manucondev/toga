import { ErrorProveedor } from "@/lib/ai/proveedor";

/**
 * Reintentos ante errores transitorios del proveedor (CA-2.4): límite de peticiones, 5xx y tiempo agotado.
 * Espera exponencial (1 s, 2 s, 4 s), como máximo 3 reintentos. Cada intento se registra (registro_ia).
 */

export type ResultadoIntento<T> = { ok: true; valor: T } | { ok: false; error: unknown };

export type OpcionesReintentos<T> = {
  dormir?: (ms: number) => Promise<void>;
  registrar?: (r: ResultadoIntento<T>) => Promise<void>;
  maxReintentos?: number;
  esperaInicialMs?: number;
};

const dormirDeVerdad = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function conReintentos<T>(intentar: () => Promise<T>, opciones: OpcionesReintentos<T> = {}): Promise<T> {
  const { dormir = dormirDeVerdad, registrar, maxReintentos = 3, esperaInicialMs = 1000 } = opciones;
  for (let reintento = 0; ; reintento++) {
    let valor: T;
    try {
      valor = await intentar();
    } catch (e) {
      await registrar?.({ ok: false, error: e });
      const transitorio = e instanceof ErrorProveedor && e.transitorio;
      if (!transitorio || reintento >= maxReintentos) throw e;
      await dormir(esperaInicialMs * 2 ** reintento);
      continue;
    }
    await registrar?.({ ok: true, valor });
    return valor;
  }
}
