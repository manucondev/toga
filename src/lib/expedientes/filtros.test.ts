import { describe, expect, it } from "vitest";
import { leerFiltros } from "@/lib/expedientes/filtros";

describe("leerFiltros", () => {
  it("lee estado, materia, jurisdicción y responsable de la URL y descarta valores desconocidos", () => {
    expect(
      leerFiltros({
        estado: "en_tramite",
        materia: " Despido ",
        jurisdiccion: "social",
        responsable: "5b1f0e0a-1c2d-4e3f-8a9b-0c1d2e3f4a5b",
      }),
    ).toEqual({ estado: "en_tramite", materia: "Despido", jurisdiccion: "social", responsable: "5b1f0e0a-1c2d-4e3f-8a9b-0c1d2e3f4a5b" });
    expect(leerFiltros({ estado: "borrado", jurisdiccion: "x", responsable: "Ana", materia: "" })).toEqual({});
    expect(leerFiltros({ estado: ["abierto", "cerrado"] })).toEqual({ estado: "abierto" });
  });
});
