import { describe, expect, it } from "vitest";
import { crearProveedorAnthropic } from "@/lib/ai/anthropic";
import { esquemaParaModelo, validarExtraccion } from "@/lib/ai/extraccion/esquema";
import { PROMPT_LECTURA } from "@/lib/ai/extraccion/prompt";

/**
 * Llamada real mínima a la API (menos de una décima de céntimo). Fuera del run normal (vitest.config.ts la
 * excluye): `npm run test:humo`, con ANTHROPIC_API_KEY (la clave de desarrollo) en el entorno o en .env.local.
 */
const activo = !!process.env.ANTHROPIC_API_KEY;

describe.skipIf(!activo)("humo de Anthropic", () => {
  it("humo_anthropic_real", async () => {
    const proveedor = crearProveedorAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? "" });
    const r = await proveedor.leer({
      sistema: PROMPT_LECTURA,
      esquema: esquemaParaModelo,
      contenido: {
        tipo: "texto",
        texto:
          "JUZGADO DE PRIMERA INSTANCIA N.º 5 DE SEVILLA. Procedimiento ordinario 812/2026. SENTENCIA n.º 201/2026, " +
          "de 14 de noviembre de 2026. Demandante: [CLIENTE_1A2B]. Demandada: [CONTRARIO_3C4D]. FALLO: estimo la demanda " +
          "y condeno a la demandada a pagar 12.450,50 euros más intereses y costas.",
      },
    });
    const v = validarExtraccion(r.salida);
    expect(v.ok ? [] : v.errores).toEqual([]);
    expect(v.ok && v.datos.tipo_documental).toBe("sentencia");
    expect(r.tokensEntrada).toBeGreaterThan(0);
  }, 60_000);
});
