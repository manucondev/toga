import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { entrarComo } from "./ayudas";

/**
 * Solo lectura: mide el TTFB de páginas con sesión (mediana de 5 cargas) y guarda capturas de las pantallas
 * principales en test-results/capturas, que CI sube como artefacto. Sirve para comparar antes y después del
 * rediseño de la capa 6 sin entrar en producción.
 */
const DIR = "test-results/capturas";

/** Navega y espera a que el esqueleto de carga haya dado paso al contenido. */
async function ir(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByRole("status", { name: "Cargando" })).toHaveCount(0);
  // Que termine la entrada de la página (transiciones de hasta 400 ms) antes de la captura.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  await page.waitForTimeout(100);
}

/** Ninguna pantalla desborda a lo ancho (CA-6.2). */
async function sinDesborde(page: Page) {
  const { ancho, culpables } = await page.evaluate(() => ({
    ancho: document.documentElement.scrollWidth - window.innerWidth,
    // Los elementos más profundos que se salen por la derecha, para saber qué arreglar.
    culpables: Array.from(document.querySelectorAll("body *"))
      .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1 && !Array.from(el.children).some((h) => h.getBoundingClientRect().right > window.innerWidth + 1))
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} «${(el.textContent ?? "").trim().slice(0, 30)}»`),
  }));
  expect(ancho, `desborda ${ancho}px en ${page.url()}: ${culpables.join(" | ")}`).toBeLessThanOrEqual(0);
}

async function ttfb(page: Page, url: string) {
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
  // Sin movimiento: ninguna captura sale a mitad de una transición (V-1). Las transiciones tienen su propio vídeo.
  await page.emulateMedia({ reducedMotion: "reduce" });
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
    await ir(page, url);
    await page.screenshot({ path: `${DIR}/ana-${nombre}.png`, fullPage: true });
  }
  await ir(page, "/asistente");
  await page.screenshot({ path: `${DIR}/ana-asistente.png` });
  // El carril desplegado al pasar el ratón por encima.
  await ir(page, "/");
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Expedientes" }).hover();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${DIR}/ana-carril.png` });
  await page.mouse.move(900, 400);
  // Menú plegado a iconos (se guarda en una cookie) y vuelta a desplegarlo.
  await ir(page, "/");
  await page.getByRole("button", { name: "Plegar el menú" }).click();
  await page.waitForTimeout(300); // que entren las etiquetas
  await page.screenshot({ path: `${DIR}/ana-menu-plegado.png` });
  await page.getByRole("button", { name: "Desplegar el menú" }).click();

  await page.setViewportSize({ width: 375, height: 812 });
  for (const [nombre, url] of Object.entries(rutas)) {
    await ir(page, url);
    await sinDesborde(page);
    if (["panel", "ficha", "cliente"].includes(nombre)) await page.screenshot({ path: `${DIR}/movil-${nombre}.png`, fullPage: true });
  }
  await ir(page, "/");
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
    await ir(page, url);
    await page.screenshot({ path: `${DIR}/lucia-${nombre}.png`, fullPage: true });
  }
});
