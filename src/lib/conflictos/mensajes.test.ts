import { describe, expect, it } from "vitest";
import { describirCoincidencia, textoDecision, type Coincidencia } from "@/lib/conflictos/mensajes";

const comoCliente: Coincidencia = {
  origen: "cliente", id: "c1", nombre: "Rafael Jiménez Soto", documento_identidad: "99000327R", rol: null,
  expediente_id: null, expediente_numero: null, expediente_titulo: null, cliente_id: "c1", coincidencia: "dni",
};
const comoContrario: Coincidencia = {
  origen: "parte", id: "p1", nombre: "Rafael Jiménez Soto", documento_identidad: "99000327R", rol: "contrario",
  expediente_id: "e9", expediente_numero: "2026/0009", expediente_titulo: "Molestias por obras", cliente_id: "c7", coincidencia: "dni",
};

describe("mensajes del aviso de conflicto (CA-1.14)", () => {
  it("describe dónde figura la persona, como pide la spec", () => {
    expect(describirCoincidencia(comoContrario)).toBe("Figura como parte contraria en el 2026/0009");
    expect(describirCoincidencia({ ...comoContrario, rol: "perito" })).toBe("Figura como perito en el 2026/0009");
    expect(describirCoincidencia(comoCliente)).toBe("Es cliente del despacho");
  });

  it("la decisión de continuar queda escrita con quién decidió y por qué hubo aviso", () => {
    expect(
      textoDecision({ persona: "Rafael Jiménez Soto", accion: "añadirlo como testigo", autor: "Javier Morales", coincidencias: [comoCliente, comoContrario] }),
    ).toBe(
      "Posible conflicto de intereses: Rafael Jiménez Soto. Es cliente del despacho; figura como parte contraria en el 2026/0009. " +
        "Javier Morales decidió continuar y añadirlo como testigo.",
    );
  });
});
