import { defineConfig } from "vitest/config";

/** Scripts de operación que usan el código de la app (alias @/): `npm run seed:leer`. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["scripts/**/*.run.ts"], environment: "node", testTimeout: 20 * 60_000 },
});
