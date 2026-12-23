import { expect, test, type Page } from "@playwright/test";
import { entrarComo } from "./ayudas";

async function abrirBitacora(page: Page, titulo: string) {
  await page.goto("/expedientes");
  await page.getByRole("link", { name: new RegExp(`· ${titulo}$`) }).click();
  await page.getByRole("tab", { name: "Bitácora" }).click();
}

test("anotar_llamada (CA-1.15)", async ({ page }) => {
  await entrarComo(page, "becaria");
  await abrirBitacora(page, "Reclamación de horas extraordinarias");
  const texto = `Llamada del cliente preguntando por la fecha del juicio (${Date.now()})`;
  await page.getByLabel("Tipo de anotación").selectOption({ label: "Llamada" });
  await page.getByLabel("Anotación", { exact: true }).fill(texto);
  await page.getByRole("button", { name: "Anotar" }).click();

  const entrada = page.getByRole("listitem").filter({ hasText: texto });
  await expect(entrada).toBeVisible();
  await expect(entrada).toContainText("Llamada");
  await expect(entrada).toContainText("Lucía Ortega");
});

test("un cambio de estado aparece en la bitácora en lenguaje legible (CA-1.15)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Delito leve de hurto \(defensa\)$/ }).click();
  await page.getByRole("link", { name: "Editar" }).click();
  await page.getByLabel("Estado").selectOption({ label: "En trámite" });
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await page.getByRole("tab", { name: "Bitácora" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Javier Morales cambió el estado a En trámite" }).first()).toBeVisible();
});
