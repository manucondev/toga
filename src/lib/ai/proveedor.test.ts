import { describe, expect, it } from "vitest";
import { elegirProveedor } from "@/lib/ai/proveedor";

describe("elegirProveedor", () => {
  it("simulado_bloqueado_en_produccion", () => {
    expect(() => elegirProveedor({ VERCEL_ENV: "production", TOGA_IA_SIMULADA: "1", ANTHROPIC_API_KEY: "x" })).toThrow(
      /simulad/i,
    );
    expect(elegirProveedor({ VERCEL_ENV: "preview", TOGA_IA_SIMULADA: "1" }).nombre).toBe("simulado");
    expect(elegirProveedor({ ANTHROPIC_API_KEY: "clave-de-prueba" }).nombre).toBe("anthropic");
  });
});
