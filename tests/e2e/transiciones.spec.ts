import { copyFileSync, mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { entrarComo } from "./ayudas";

/**
 * Capa 6 (CA-6.4, CA-6.5). Graba en vídeo un recorrido por las transiciones (CI lo sube con las capturas) y
 * comprueba que con prefers-reduced-motion no se anima nada.
 */
test.use({ video: { mode: "on", size: { width: 1280, height: 800 } }, viewport: { width: 1280, height: 800 } });

test("recorrido de transiciones en vídeo", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.getByRole("link", { name: "Expedientes", exact: true }).click();
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await expect(page.getByTestId("proximo-plazo")).toBeVisible();
  for (const pestana of ["Documentos", "Plazos y tareas", "Bitácora", "Resumen"]) {
    await page.getByRole("tab", { name: pestana }).click();
    await page.waitForTimeout(350);
  }
  await page.getByRole("button", { name: "Generar escrito" }).click();
  await page.waitForTimeout(350);
  await page.keyboard.press("Escape");
  // El menú escondido se despliega al pasar el ratón y vuelve a esconderse al salir.
  await page.getByRole("link", { name: "Agenda", exact: true }).hover();
  await page.waitForTimeout(500);
  await page.mouse.move(900, 400);
  await page.waitForTimeout(300);
  await page.getByRole("link", { name: "Hoy", exact: true }).click();
  await expect(page.getByTestId("hoy")).toBeVisible();
  await page.waitForTimeout(400);

  const video = page.video();
  await page.close();
  if (video) {
    mkdirSync("test-results/capturas", { recursive: true });
    copyFileSync(await video.path(), "test-results/capturas/transiciones.webm");
  }
});

test("con reduced-motion no se mueve nada (CA-6.5)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await entrarComo(page, "socia");
  await page.getByRole("link", { name: "Expedientes", exact: true }).click();
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("tab", { name: "Documentos" }).click();
  const duraciones = await page.evaluate(() =>
    [".t-pagina", ".t-pestana"].map((s) => {
      const el = document.querySelector(s);
      return el ? getComputedStyle(el).transitionDuration : "sin elemento";
    }),
  );
  expect(duraciones).toEqual(["0s", "0s"]);
});

test("el menú no se funde al navegar: la raíz no tiene transición propia (V-3)", async ({ page }) => {
  await entrarComo(page, "socia");
  const nombre = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("view-transition-name"));
  expect(nombre).toBe("none");
});
