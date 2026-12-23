import { expect, test } from "@playwright/test";
import { entrarComo } from "./ayudas";

test("ctrl_k_abre_y_navega (CA-1.9, CA-1.10)", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.keyboard.press("Control+k");
  const dialogo = page.getByRole("dialog", { name: "Buscar" });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole("combobox").fill("garcia lopez");
  const opcion = dialogo.getByRole("option", { name: /María del Carmen García López/ });
  await expect(opcion).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/clientes\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "María del Carmen García López" })).toBeVisible();
});

test("el botón Buscar abre la misma búsqueda y encuentra por DNI con cualquier formato (CA-1.11)", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.getByRole("button", { name: /Buscar/ }).click();
  const dialogo = page.getByRole("dialog", { name: "Buscar" });
  await dialogo.getByRole("combobox").fill("99.000.214-a");
  await expect(dialogo.getByRole("option", { name: /José Antonio González Pérez/ })).toBeVisible();
});

const confidencial = /^\d{4}\/\d{4} · Divorcio contencioso/;

test("la socia encuentra el expediente confidencial", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.keyboard.press("Control+k");
  const dialogo = page.getByRole("dialog", { name: "Buscar" });
  await dialogo.getByRole("combobox").fill("divorcio contencioso");
  await expect(dialogo.getByRole("option", { name: confidencial })).toBeVisible();
});

test("la becaria no ve expedientes confidenciales en los resultados (CA-1.12)", async ({ page }) => {
  await entrarComo(page, "becaria");
  await page.keyboard.press("Control+k");
  const dialogo = page.getByRole("dialog", { name: "Buscar" });
  await dialogo.getByRole("combobox").fill("divorcio contencioso");
  // Hay otros resultados (documentos «contencioso-administrativo»), pero nunca el expediente confidencial.
  await expect(dialogo.getByRole("option").first()).toBeVisible();
  await expect(dialogo.getByRole("option", { name: confidencial })).toHaveCount(0);
});
