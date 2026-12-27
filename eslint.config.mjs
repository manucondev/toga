import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Toda llamada a un modelo pasa por src/lib/ai/ y el SDK solo lo importa su adaptador (spec §3).
  {
    files: ["**/*.{ts,tsx,mjs}"],
    ignores: ["src/lib/ai/anthropic.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ group: ["@anthropic-ai/sdk", "@anthropic-ai/sdk/*"], message: "Usa src/lib/ai/proveedor.ts." }],
      }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
