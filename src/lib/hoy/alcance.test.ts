import { describe, expect, it } from "vitest";
import { alcanceDe, esMio, etiquetas, fraseAlcance } from "./alcance";

describe("«Míos / Despacho» en Hoy y en la Agenda (B13)", () => {
  it("por defecto, «Míos» para abogado y becaria y «Despacho» para la socia", () => {
    expect(alcanceDe("abogado", undefined)).toBe("mios");
    expect(alcanceDe("becario", undefined)).toBe("mios");
    expect(alcanceDe("socio", undefined)).toBe("despacho");
  });

  it("el parámetro de la URL manda, y uno raro se ignora", () => {
    expect(alcanceDe("socio", "mios")).toBe("mios");
    expect(alcanceDe("abogado", "despacho")).toBe("despacho");
    expect(alcanceDe("abogado", "todo")).toBe("mios");
    expect(alcanceDe("abogado", ["despacho"])).toBe("mios");
  });

  it("es mío si soy el responsable, el responsable del expediente o quien lo creó", () => {
    const yo = "u1";
    expect(esMio({ responsableId: "u1" }, yo)).toBe(true);
    expect(esMio({ responsableId: "u2", expedienteResponsableId: "u1" }, yo)).toBe(true);
    expect(esMio({ creadoPor: "u1" }, yo)).toBe(true);
    expect(esMio({ responsableId: "u2", expedienteResponsableId: "u3", creadoPor: null }, yo)).toBe(false);
    expect(esMio({}, yo)).toBe(false);
  });

  it("los recuentos dicen de quién son", () => {
    const r = { plazosVencidos: 1, plazosSemana: 3, senalamientosSemana: 1, tareas: 2 };
    expect(fraseAlcance(r, "mios")).toBe("1 plazo vencido, 3 plazos tuyos esta semana, 1 señalamiento tuyo y 2 tareas tuyas.");
    expect(fraseAlcance(r, "despacho")).toBe("1 plazo vencido, 3 plazos del despacho esta semana, 1 señalamiento del despacho y 2 tareas del despacho.");
    expect(etiquetas("mios").plazos).toEqual({ que: "Plazos", de: "tuyos", semana: true, completa: "plazos tuyos esta semana", uno: "plazo tuyo esta semana" });
    // «1 señalamiento tuyo», no «1 señalamientos tuyos», para lectores de pantalla.
    expect(etiquetas("mios").senalamientos.uno).toBe("señalamiento tuyo esta semana");
    expect(etiquetas("mios").tareas.de).toBe("tuyas");
    expect(etiquetas("despacho").senalamientos.completa).toBe("señalamientos del despacho esta semana");
    // En el móvil la tarjeta mide un tercio de la pantalla: «Señalamientos» solo puede partirse por su guion blando.
    expect(etiquetas("mios").senalamientos.que).toBe("Señala\u00ADmientos");
    expect(etiquetas("mios").senalamientos.que.replace("\u00AD", "")).toBe("Señalamientos");
  });
});
