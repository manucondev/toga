import { describe, expect, it } from "vitest";
import { extraer } from "@/lib/ai/extraccion/leer";
import type { Proveedor, Respuesta } from "@/lib/ai/proveedor";
import { extraccionSimulada } from "@/lib/ai/simulado";
import { seudonimizar } from "@/lib/ai/seudonimizar";

/** Proveedor que devuelve, en orden, las salidas dadas (nuestra propia interfaz, no la del SDK). */
function proveedorCon(...salidas: unknown[]): Proveedor & { llamadas: number } {
  const p = {
    nombre: "simulado" as const,
    modelo: "modelo-de-prueba",
    llamadas: 0,
    async leer(): Promise<Respuesta> {
      const salida = salidas[p.llamadas++];
      return { salida, modelo: "modelo-de-prueba", tokensEntrada: 10, tokensSalida: 5 };
    },
    conversar: () => Promise.reject(new Error("no se usa en la lectura")),
  };
  return p;
}

const valida = () =>
  extraccionSimulada({ sistema: "", esquema: undefined as never, contenido: { tipo: "texto", texto: "" }, nombreArchivo: "demanda.pdf" }) as Record<string, unknown>;

async function correr(proveedor: Proveedor, mapa = seudonimizar("Ana Ruiz", [{ tipo: "CLIENTE", valor: "Ana Ruiz" }]).mapa) {
  const registros: string[] = [];
  const r = await extraer({
    proveedor,
    contenido: { tipo: "texto", texto: "x" },
    mapa,
    registrar: async (resultado) => void registros.push(resultado),
  });
  return { r, registros };
}

describe("extraer", () => {
  it("salida_no_json_cuenta_como_invalida_y_hay_segunda_vuelta", async () => {
    const p = proveedorCon('{"tipo_documental": "dem', valida());
    const { r, registros } = await correr(p);
    expect(p.llamadas).toBe(2);
    expect(registros).toEqual(["rechazado", "ok"]);
    expect(r?.datos.tipo_documental).toBe("demanda");
  });

  it("ficha_sin_restaurar_rechaza_la_salida", async () => {
    const conFicha = { ...valida(), partes: [{ nombre: "[PARTE_5E6F]", rol: "demandado", documento: null }] };
    const p = proveedorCon(conFicha, conFicha);
    const { r, registros } = await correr(p);
    expect(r).toBeNull();
    expect(registros).toEqual(["rechazado", "rechazado"]);
  });

  it("ficha_conocida_se_restaura_y_valida", async () => {
    const s = seudonimizar("Ana Ruiz", [{ tipo: "CLIENTE", valor: "Ana Ruiz" }]);
    const ficha = s.texto;
    const p = proveedorCon({ ...valida(), partes: [{ nombre: ficha, rol: "demandante", documento: null }] });
    const { r } = await correr(p, s.mapa);
    expect(r?.datos.partes[0].nombre).toBe("Ana Ruiz");
  });
});
