import { describe, expect, it } from "vitest";
import { trozosConEnlaces, vistaConversacion } from "@/lib/ai/asistente/vista";
import type { MensajeChat } from "@/lib/ai/proveedor";

const DOC = "0b9c0d6e-2a3b-4c5d-8e9f-0a1b2c3d4e5f";

describe("enlaces del asistente (CA-4.7)", () => {
  it("solo_enlaza_documentos_y_expedientes_de_toga", () => {
    const t = `Según [la sentencia](/documentos/${DOC}) y [esto](https://malicioso.example/x) o [otro](javascript:alert(1)).`;
    expect(trozosConEnlaces(t)).toEqual([
      { tipo: "texto", texto: "Según " },
      { tipo: "enlace", texto: "la sentencia", href: `/documentos/${DOC}` },
      { tipo: "texto", texto: " y [esto](https://malicioso.example/x) o [otro](javascript:alert(1))." },
    ]);
  });
});

describe("vistaConversacion", () => {
  it("muestra_textos_restaurados_y_propuestas_sin_las_llamadas_internas", () => {
    const mapa = { fichas: { "[CLIENTE_1A2B]": "Elena Popescu" }, codigos: {} };
    const mensajes: MensajeChat[] = [
      { rol: "usuario", bloques: [{ tipo: "texto", texto: "Tarea para [CLIENTE_1A2B]" }] },
      { rol: "asistente", bloques: [{ tipo: "llamada", id: "t1", nombre: "proponer_tarea", entrada: {} }] },
      { rol: "usuario", bloques: [{ tipo: "resultado", idLlamada: "t1", contenido: JSON.stringify({ propuesta_id: DOC }), esError: false }] },
      { rol: "asistente", bloques: [{ tipo: "texto", texto: "Te dejo propuesta la tarea para [CLIENTE_1A2B]." }] },
    ];
    expect(vistaConversacion(mensajes, mapa)).toEqual([
      { tipo: "usuario", texto: "Tarea para Elena Popescu" },
      { tipo: "propuesta", id: DOC },
      { tipo: "asistente", texto: "Te dejo propuesta la tarea para Elena Popescu." },
    ]);
  });
});
