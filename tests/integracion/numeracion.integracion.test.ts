import { describe, expect, it } from "vitest";
import { despachoConUsuario } from "./entorno";

describe("numeracion_concurrente_sin_duplicados", () => {
  it("diez expedientes creados a la vez reciben números distintos y consecutivos", async () => {
    const { usuario, despachoId } = await despachoConUsuario("abogado");
    const { data: cliente, error } = await usuario
      .from("clientes")
      .insert({ tipo: "fisica", nombre: "Cliente Ficticio Concurrente" })
      .select("id")
      .single();
    if (error) throw error;

    const resultados = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        usuario
          .from("expedientes")
          .insert({ cliente_id: cliente.id, titulo: `Asunto ${i}`, materia: "Civil", jurisdiccion: "civil" })
          .select("numero")
          .single(),
      ),
    );
    for (const r of resultados) expect(r.error).toBeNull();

    const anio = new Date().getFullYear();
    const numeros = resultados.map((r) => r.data!.numero as string).sort();
    const esperados = Array.from({ length: 10 }, (_, i) => `${anio}/${String(i + 1).padStart(4, "0")}`);
    expect(numeros).toEqual(esperados);
    expect(despachoId).toBeTruthy();
  });
});
