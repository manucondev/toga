import { defineConfig } from "vitest/config";

/** Tests de humo contra la API real (cuestan céntimos): `npm run test:humo`. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["src/**/*.humo.test.ts"], environment: "node" },
});
