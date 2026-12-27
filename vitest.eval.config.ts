import { defineConfig } from "vitest/config";

/** Evals contra el modelo real: `npm run eval:extraccion` (CA-2.7) y `npm run eval:asistente` (CA-4.12). */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["evals/**/*.eval.ts"], environment: "node", testTimeout: 15 * 60_000 },
});
