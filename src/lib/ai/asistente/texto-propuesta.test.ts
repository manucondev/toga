import { describe, expect, it } from "vitest";
import { cuerpoPropuesta, tituloPropuesta, vencimientoPropuesto } from "./texto-propuesta";

const plazo = { jurisdiccion: "social", fecha_notificacion: "2026-07-29", duracion: 5, unidad: "dias", descripcion: "Anuncio del recurso de suplicación" };

describe("tarjeta de la propuesta (B11)", () => {
  it("calcula el vencimiento con el mismo calculador que el formulario", () => {
    // Caso de calcular.test.ts («social_ordinario_agosto_inhabil»): agosto no cuenta.
    expect(vencimientoPropuesto(plazo, [])).toBe("2026-09-03");
  });

  it("sin fecha de notificación válida no inventa un vencimiento", () => {
    expect(vencimientoPropuesto({ ...plazo, fecha_notificacion: "mañana" }, [])).toBeNull();
  });

  it("las fechas salen en castellano, no en AAAA-MM-DD", () => {
    const texto = cuerpoPropuesta({ tipo: "plazo", datos: plazo }, "2026-09-03");
    expect(texto).toContain("desde la notificación del miércoles 29 de julio de 2026");
    expect(texto).toContain("Vence el jueves 3 de septiembre de 2026");
    expect(texto).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(cuerpoPropuesta({ tipo: "tarea", datos: { titulo: "Llamar", fecha_limite: "2026-12-30" } })).toBe("Llamar · antes del miércoles 30 de diciembre de 2026 · prioridad media");
  });

  it("la anotación lleva el nombre del tipo, no su código", () => {
    expect(cuerpoPropuesta({ tipo: "anotacion", datos: { tipo: "llamada", texto: "Hablado con la clienta" } })).toMatch(/^Llamada: /);
  });
});

describe("tarjeta de un evento propuesto (Salgo del juzgado)", () => {
  const base = { tipo: "senalamiento", titulo: "Vista oral", fecha: "2027-02-15", hora: "10:00", fecha_dicha: "el 15 de febrero a las diez" };
  it("crear: qué, cuándo y dónde, en castellano", () => {
    const texto = cuerpoPropuesta({ tipo: "evento", datos: { ...base, accion: "crear", lugar: "Juzgado de lo Social n.º 3" } });
    expect(texto).toBe("Señalamiento: Vista oral\nLunes 15 de febrero de 2027, a las 10:00 · Juzgado de lo Social n.º 3");
    expect(tituloPropuesta({ tipo: "evento", datos: { ...base, accion: "crear" } })).toBe("Señalamiento nuevo en la agenda");
  });
  it("mover: de cuándo a cuándo", () => {
    const texto = cuerpoPropuesta({ tipo: "evento", datos: { ...base, accion: "mover", inicio_anterior: "2027-01-20T09:00:00+00:00" } });
    expect(texto).toBe("Vista oral\nDel miércoles 20 de enero de 2027, a las 10:00 al lunes 15 de febrero de 2027, a las 10:00");
    expect(tituloPropuesta({ tipo: "evento", datos: { ...base, accion: "mover" } })).toBe("Mover en la agenda");
  });
});
