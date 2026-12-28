import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { entrarComo } from "./ayudas";

/**
 * Solo lectura: mide el TTFB de páginas con sesión (mediana de 5 cargas) y guarda capturas de las pantallas
 * principales en test-results/capturas, que CI sube como artefacto. Sirve para comparar antes y después del
 * rediseño de la capa 6 sin entrar en producción.
 */
const DIR = "test-results/capturas";

async function ttfb(page: import("@playwright/test").Page, url: string) {
  const medidas: number[] = [];
  for (let i = 0; i < 5; i++) {
    await page.goto(url);
    medidas.push(
      await page.evaluate(() => {
        const n = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
        return Math.round(n.responseStart - n.requestStart);
      }),
    );
  }
  return medidas.sort((a, b) => a - b)[2];
}

test("tiempos y capturas de las pantallas principales", async ({ page }) => {
  mkdirSync(DIR, { recursive: true });
  await entrarComo(page, "socia");
  await page.goto("/expedientes");
  const ficha = await page.locator('a[href^="/expedientes/"]:not([href$="/nuevo"])').first().getAttribute("href");
  const cliente = (await page.goto("/clientes"), await page.locator('a[href^="/clientes/"]:not([href$="/nuevo"])').first().getAttribute("href"));
  const rutas = { panel: "/", expedientes: "/expedientes", ficha: ficha!, clientes: "/clientes", cliente: cliente!, agenda: "/agenda", tareas: "/tareas" };

  const tiempos: Record<string, number> = {};
  for (const [nombre, url] of Object.entries(rutas)) tiempos[nombre] = await ttfb(page, url);
  console.log("TTFB (ms, mediana de 5):", JSON.stringify(tiempos));
  writeFileSync(`${DIR}/tiempos.json`, JSON.stringify(tiempos, null, 2));

  for (const [nombre, url] of Object.entries(rutas)) {
    await page.goto(url);
    await page.screenshot({ path: `${DIR}/ana-${nombre}.png`, fullPage: true });
  }
  // Menú plegado a iconos (se guarda en una cookie) y vuelta a desplegarlo.
  await page.goto("/");
  await page.getByRole("button", { name: "Plegar el menú" }).click();
  await page.waitForTimeout(400); // que acabe la transición de ancho
  await page.screenshot({ path: `${DIR}/ana-menu-plegado.png` });
  await page.getByRole("button", { name: "Desplegar el menú" }).click();

  await page.setViewportSize({ width: 375, height: 812 });
  for (const nombre of ["panel", "ficha", "cliente"] as const) {
    await page.goto(rutas[nombre]);
    await page.screenshot({ path: `${DIR}/movil-${nombre}.png`, fullPage: true });
  }
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir el menú" }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${DIR}/movil-menu.png` });
});

test("capturas de la becaria: no ve lo que no puede hacer", async ({ page }) => {
  mkdirSync(DIR, { recursive: true });
  await entrarComo(page, "becaria");
  await page.goto("/expedientes");
  const ficha = await page.locator('a[href^="/expedientes/"]:not([href$="/nuevo"])').first().getAttribute("href");
  for (const [nombre, url] of Object.entries({ panel: "/", expedientes: "/expedientes", ficha: ficha!, clientes: "/clientes" })) {
    await page.goto(url);
    await page.screenshot({ path: `${DIR}/lucia-${nombre}.png`, fullPage: true });
  }
});
