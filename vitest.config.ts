import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["src/**/*.test.ts", "supabase/seed/**/*.test.ts", "evals/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/*.humo.test.ts"], // llamadas reales: npm run test:humo
    environment: "node",
  },
});
