import { describe, expect, it } from "vitest";
import { gruposPara } from "./barra-lateral";

const enlaces = (rol: Parameters<typeof gruposPara>[0]) => gruposPara(rol).flatMap((g) => g.entradas.map((e) => e.texto));

describe("menú por rol (capa 6: lo que un rol no puede usar no aparece)", () => {
  it("la socia ve todo, Actividad de la IA incluida", () => {
    expect(enlaces("socio")).toEqual(["Hoy", "Expedientes", "Clientes", "Agenda", "Mis tareas", "Asistente", "Importar", "Conecta tu IA", "Actividad de la IA"]);
  });

  it("el abogado importa, pero no ve la Actividad de la IA", () => {
    expect(enlaces("abogado")).toContain("Importar");
    expect(enlaces("abogado")).not.toContain("Actividad de la IA");
  });

  it("la becaria no ve Importar ni Actividad de la IA; el grupo Despacho sigue con Conecta tu IA", () => {
    expect(enlaces("becario")).not.toContain("Importar");
    expect(enlaces("becario")).not.toContain("Actividad de la IA");
    expect(gruposPara("becario").find((g) => g.titulo === "Despacho")?.entradas.map((e) => e.texto)).toEqual(["Conecta tu IA"]);
  });
});
