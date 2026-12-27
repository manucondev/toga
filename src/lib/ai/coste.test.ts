import { describe, expect, it } from "vitest";
import { costeEstimado } from "@/lib/ai/coste";

describe("costeEstimado", () => {
  it("coste_estimado", () => {
    // Haiku 5.5: 0,10 $ por millón de tokens de entrada y 0,50 $ por millón de salida (spec §7.1).
    expect(costeEstimado("claude-haiku-5-5", 10_000, 1_000)).toBeCloseTo(0.0015, 10);
    expect(costeEstimado("simulado", 10_000, 1_000)).toBe(0);
  });
});
