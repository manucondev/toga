import { defineConfig } from "vitest/config";

/** Eval de extracción contra el modelo real (CA-2.7): `npm run eval:extraccion`. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["evals/**/*.eval.ts"], environment: "node", testTimeout: 15 * 60_000 },
});
