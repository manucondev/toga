import { describe, expect, it } from "vitest";
import { CASOS_NORMALIZACION } from "@/lib/dni.casos";
import { normalizarDocumentoIdentidad } from "@/lib/dni";
import { clienteAnonimo } from "./entorno";

describe("sql_y_ts_normalizan_igual", () => {
  it.each(CASOS_NORMALIZACION)("%j", async (entrada, esperado) => {
    const { data, error } = await clienteAnonimo().rpc("normalizar_documento_identidad", { valor: entrada });
    expect(error).toBeNull();
    expect(data).toBe(esperado);
    expect(normalizarDocumentoIdentidad(entrada)).toBe(data);
  });
});
