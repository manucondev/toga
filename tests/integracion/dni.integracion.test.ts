import { describe, expect, it } from "vitest";
import { CASOS_NORMALIZACION, CASOS_VALIDACION } from "@/lib/dni.casos";
import { normalizarDocumentoIdentidad, validarDocumentoIdentidad } from "@/lib/dni";
import { clienteAnonimo } from "./entorno";

describe("sql_y_ts_normalizan_igual", () => {
  it.each(CASOS_NORMALIZACION)("%j", async (entrada, esperado) => {
    const { data, error } = await clienteAnonimo().rpc("normalizar_documento_identidad", { valor: entrada });
    expect(error).toBeNull();
    expect(data).toBe(esperado);
    expect(normalizarDocumentoIdentidad(entrada)).toBe(data);
  });
});

// CA-0.7: la base de datos valida la letra de control con la misma regla que el formulario.
describe("sql_y_ts_validan_igual", () => {
  it.each(CASOS_VALIDACION)("%j", async (valor, valido) => {
    const { data, error } = await clienteAnonimo().rpc("documento_identidad_valido", { valor });
    expect(error).toBeNull();
    expect(data).toBe(valido);
    expect(validarDocumentoIdentidad(valor).valido).toBe(valido);
  });
});
