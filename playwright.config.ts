import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";
const local = !process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/preparacion-global.ts",
  fullyParallel: false,
  // Una sola base de datos para todos los e2e: en serie, para que los recuentos del seed no dependan del orden.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "on-first-retry", locale: "es-ES" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: local
    ? {
        command: "npm run build && npm run start",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 240_000,
        // Proveedor de IA simulado: los e2e no llaman a ningún modelo (y la guarda lo impide en producción).
        // Las lecturas simuladas del seed y de los e2e cuentan para los límites de IA: aquí se suben.
        env: { TOGA_IA_SIMULADA: "1", TOGA_LIMITE_IA_DIARIO: "1000", TOGA_LIMITE_IA_MINUTO: "1000" },
      }
    : undefined,
});
