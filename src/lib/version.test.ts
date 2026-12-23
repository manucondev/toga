import { describe, expect, it } from "vitest";
import { NOMBRE_APP } from "@/lib/version";

describe("vitest_ejecuta_en_ci", () => {
  it("resuelve el alias @/ y ejecuta un test de src/lib", () => {
    expect(NOMBRE_APP).toBe("Toga");
  });
});
