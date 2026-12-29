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
  // El menú se esconde solo: carril de iconos y, al pasar el ratón, desplegado por encima. Fijarlo abierto y soltarlo.
  await ir(page, "/");
  await page.mouse.move(900, 400);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${DIR}/ana-menu-plegado.png` });
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Agenda" }).hover();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${DIR}/ana-menu-asomado.png` });
  await page.getByRole("button", { name: "Fijar el menú abierto" }).click();
  await page.mouse.move(900, 400);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${DIR}/ana-menu-fijado.png` });
  await page.getByRole("button", { name: "Dejar que el menú se esconda" }).click();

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

test("capturas de las pantallas con textos de ayuda", async ({ page }) => {
  mkdirSync(DIR, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await ir(page, "/login");
  await page.screenshot({ path: `${DIR}/texto-portada.png`, fullPage: true });
  await entrarComo(page, "socia");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await expect(page).toHaveURL(/\/expedientes\/[0-9a-f-]{36}/);
  const ficha = page.url().split("?")[0];
  for (const tab of ["documentos", "plazos"]) {
    await ir(page, `${ficha}?tab=${tab}`);
    await page.screenshot({ path: `${DIR}/texto-ficha-${tab}.png`, fullPage: true });
  }
  await ir(page, ficha);
  await page.getByTestId("salgo-del-juzgado").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${DIR}/texto-salgo-del-juzgado.png` });
  await page.keyboard.press("Escape");
  await ir(page, `${ficha}?tab=documentos`);
  await page.getByRole("tabpanel").getByRole("link").first().click();
  await expect(page.getByRole("link", { name: "Descargar" })).toBeVisible();
  await ir(page, page.url());
  await page.screenshot({ path: `${DIR}/texto-documento.png`, fullPage: true });
  for (const [nombre, url] of Object.entries({ asistente: "/asistente", conecta: "/conecta-tu-ia", importar: "/importar", actividad: "/actividad-ia" })) {
    await ir(page, url);
    await page.screenshot({ path: `${DIR}/texto-${nombre}.png`, fullPage: true });
  }
});

test("formularios de la ficha (plazo, tarea y señalamiento): se ajustan a su columna a cualquier anchura", async ({ page }) => {
  mkdirSync(DIR, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await entrarComo(page, "socia");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await expect(page).toHaveURL(/\/expedientes\/[0-9a-f-]{36}/);
  const ficha = `${page.url().split("?")[0]}?tab=plazos`;
  // Cada formulario, su campo principal y el ancho mínimo que debe conservar.
  const formularios = [
    { campo: "#plazo-descripcion", nombre: "Plazo", minimo: 160 },
    { campo: "#tarea-titulo", nombre: "Tarea", minimo: 160 },
    { campo: "#evento-titulo", nombre: "Título del señalamiento", minimo: 120 },
  ];
  for (const ancho of [375, 768, 1280, 1350, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await ir(page, ficha);
    for (const f of formularios) {
      const campo = page.locator(f.campo);
      expect((await campo.boundingBox())!.width, `«${f.nombre}» a ${ancho} px`).toBeGreaterThanOrEqual(f.minimo);
      // Ningún campo del formulario se sale de su tarjeta.
      const fuera = await campo.evaluate((el) => {
        const form = el.closest("form")!.getBoundingClientRect();
        return Array.from(el.closest("form")!.querySelectorAll("input:not([type=hidden]), select, textarea"))
          .filter((c) => { const r = c.getBoundingClientRect(); return r.width > 0 && (r.right > form.right + 0.5 || r.left < form.left - 0.5); })
          .map((c) => c.id || c.getAttribute("name"));
      });
      expect(fuera, `campos fuera del formulario de «${f.nombre}» a ${ancho} px`).toEqual([]);
    }
    await sinDesborde(page);
    await page.locator("#tarea-titulo").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${DIR}/tarea-ficha-${ancho}.png` });
    await page.locator("#evento-titulo").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${DIR}/evento-ficha-${ancho}.png` });
  }
  // Y la tarjeta «Señalamientos» de Hoy en el móvil, que partía «Señalamiento / s».
  await page.setViewportSize({ width: 375, height: 812 });
  await ir(page, "/");
  await page.screenshot({ path: `${DIR}/hoy-tarjetas-375.png` });
});
