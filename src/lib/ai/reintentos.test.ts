import { describe, expect, it } from "vitest";
import { ErrorProveedor } from "@/lib/ai/proveedor";
import { conReintentos } from "@/lib/ai/reintentos";

/** Devuelve, en cada llamada, el siguiente resultado de la lista (un Error se lanza). */
function secuencia(resultados: Array<string | Error>) {
  let i = 0;
  const llamada = async () => {
    const r = resultados[i++];
    if (r instanceof Error) throw r;
    return r;
  };
  return { llamada, llamadas: () => i };
}

function sueloFalso() {
  const esperas: number[] = [];
  return { dormir: async (ms: number) => void esperas.push(ms), esperas };
}

const transitorio = (estado?: number) => new ErrorProveedor("fallo", true, estado);

describe("conReintentos", () => {
  it("reintenta_429_y_5xx", async () => {
    const s = secuencia([transitorio(429), transitorio(503), transitorio(), "bien"]);
    const suelo = sueloFalso();
    await expect(conReintentos(s.llamada, { dormir: suelo.dormir })).resolves.toBe("bien");
    expect(s.llamadas()).toBe(4);
    expect(suelo.esperas).toEqual([1000, 2000, 4000]);
  });

  it("no_reintenta_400", async () => {
    const s = secuencia([new ErrorProveedor("petición inválida", false, 400), "bien"]);
    await expect(conReintentos(s.llamada, { dormir: sueloFalso().dormir })).rejects.toMatchObject({ estado: 400 });
    expect(s.llamadas()).toBe(1);
  });

  it("maximo_tres_reintentos", async () => {
    const s = secuencia([transitorio(529), transitorio(529), transitorio(529), transitorio(529), "bien"]);
    await expect(conReintentos(s.llamada, { dormir: sueloFalso().dormir })).rejects.toMatchObject({ estado: 529 });
    expect(s.llamadas()).toBe(4);
  });

  it("cada_intento_en_registro", async () => {
    const filas: unknown[] = [];
    const s = secuencia([transitorio(429), "bien"]);
    await conReintentos(s.llamada, {
      dormir: sueloFalso().dormir,
      registrar: async (r) => void filas.push(r.ok ? { resultado: "ok", valor: r.valor } : { resultado: "error", detalle: String(r.error) }),
    });
    expect(filas).toEqual([
      { resultado: "error", detalle: "ErrorProveedor: fallo" },
      { resultado: "ok", valor: "bien" },
    ]);
  });
});
