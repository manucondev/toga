import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { HERRAMIENTAS } from "@/lib/ai/asistente/herramientas";
import { mapaVacio } from "@/lib/ai/seudonimizar";
import { crearServidorMcp, type PuertosMcp } from "@/lib/mcp/servidor";

/** Datos ficticios. Cliente MCP real del SDK contra el servidor, por un transporte en memoria. */
async function conectar(opciones: { resultado?: string; limite?: boolean } = {}) {
  const ejecutadas: Array<{ nombre: string; entrada: unknown }> = [];
  const registradas: Array<{ herramienta: string; resultado: string }> = [];
  const mapa = mapaVacio();
  const puertos: PuertosMcp = {
    entidades: async () => [{ tipo: "CLIENTE", valor: "Elena Popescu" }, { tipo: "DNI", valor: "X9900123A" }],
    ejecutar: async (nombre, entrada) => {
      ejecutadas.push({ nombre, entrada });
      return { esError: false, contenido: opciones.resultado ?? JSON.stringify({ cliente: "Elena Popescu", dni: "X9900123A" }) };
    },
    registrar: async (herramienta, resultado) => void registradas.push({ herramienta, resultado }),
    dentroDelLimite: async () => !opciones.limite,
  };
  const servidor = crearServidorMcp(puertos, mapa);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const cliente = new Client({ name: "prueba", version: "1.0.0" });
  await Promise.all([servidor.connect(a), cliente.connect(b)]);
  return { cliente, ejecutadas, registradas, mapa };
}

describe("servidor MCP (CA-5.7)", () => {
  it("expone_exactamente_las_herramientas_del_asistente", async () => {
    const { cliente } = await conectar();
    const { tools } = await cliente.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(HERRAMIENTAS.map((h) => h.nombre).sort());
  });

  it("lo_que_sale_va_seudonimizado_y_las_fichas_se_restauran_al_entrar (CA-4.8)", async () => {
    const { cliente, ejecutadas, registradas, mapa } = await conectar();
    const r = await cliente.callTool({ name: "buscar", arguments: { texto: "Popescu" } });
    const texto = (r.content as Array<{ text: string }>)[0].text;
    expect(texto).not.toContain("Elena Popescu");
    expect(texto).not.toContain("X9900123A");
    const ficha = /\[CLIENTE_[0-9A-F]{4}\]/.exec(texto)![0];
    expect(registradas).toEqual([{ herramienta: "buscar", resultado: "ok" }]);

    await cliente.callTool({ name: "buscar", arguments: { texto: ficha } });
    expect(ejecutadas[1].entrada).toEqual({ texto: "Elena Popescu" });
    expect(mapa.fichas[ficha]).toBe("Elena Popescu");
  });

  it("argumentos_invalidos_no_ejecutan (CA-4.5)", async () => {
    const { cliente, ejecutadas } = await conectar();
    const r = await cliente.callTool({ name: "leer_expediente", arguments: { expediente_id: "no-es-un-uuid" } });
    expect(r.isError).toBe(true);
    expect(ejecutadas).toHaveLength(0);
  });

  it("limite_por_minuto (CA-9.5)", async () => {
    const { cliente, ejecutadas } = await conectar({ limite: true });
    const r = await cliente.callTool({ name: "buscar", arguments: { texto: "x" } });
    expect(r.isError).toBe(true);
    expect(ejecutadas).toHaveLength(0);
  });
});
