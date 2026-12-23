import { defineConfig } from "vitest/config";

// Tests de integración contra el Supabase local (en CI, job base-datos). `npm run test:integracion`.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["tests/integracion/**/*.integracion.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    // Comparten una base de datos y varios ejecutan el seed: en paralelo chocarían al crear los mismos usuarios.
    fileParallelism: false,
  },
});
