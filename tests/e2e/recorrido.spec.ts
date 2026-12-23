import { expect, test } from "@playwright/test";
import { entrarComo } from "./ayudas";

// El recorrido del encargo. Se ejecuta en CI contra el build local y, con E2E_BASE_URL, contra producción.
test("recorrido_del_encargo: login → buscar cliente → abrir expediente → abrir documento", async ({ page }) => {
  await entrarComo(page, "socia");

  await page.keyboard.press("Control+k");
  const dialogo = page.getByRole("dialog", { name: "Buscar" });
  await dialogo.getByRole("combobox").fill("garcia lopez");
  await dialogo.getByRole("option", { name: /María del Carmen García López/ }).click();
  await expect(page.getByRole("heading", { name: "María del Carmen García López" })).toBeVisible();

  await page.getByRole("link", { name: /· Responsabilidad patrimonial por caída en la vía pública$/ }).click();
  await expect(page.getByRole("heading", { name: /^\d{4}\/\d{4} · Responsabilidad patrimonial por caída en la vía pública$/ })).toBeVisible();

  await page.getByRole("tab", { name: "Documentos" }).click();
  const documento = page.getByRole("tabpanel").getByRole("link").first();
  const nombre = (await documento.textContent())!.trim();
  await documento.click();
  await expect(page.getByRole("heading", { name: nombre })).toBeVisible();
  await expect(page.getByRole("link", { name: "Descargar" })).toBeVisible();
  await expect(page.getByTitle(`Vista previa de ${nombre}`).or(page.getByText("no tienen vista previa"))).toBeVisible();
});
