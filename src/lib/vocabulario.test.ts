import { describe, expect, it } from "vitest";
import { puedeCambiarTarea } from "./vocabulario";

describe("quién cambia el estado de una tarea (B14)", () => {
  it("la becaria solo las suyas; abogado y socio, todas", () => {
    expect(puedeCambiarTarea("becario", "lucia", "lucia")).toBe(true);
    expect(puedeCambiarTarea("becario", "lucia", "javier")).toBe(false);
    expect(puedeCambiarTarea("abogado", "javier", "ana")).toBe(true);
    expect(puedeCambiarTarea("socio", "ana", null)).toBe(true);
  });
});
