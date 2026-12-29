import { expect, test } from "@playwright/test";
import { entrarComo } from "./ayudas";

test("el botón del menú cambia entre modo oscuro y claro y la elección se recuerda", async ({ page }) => {
  await entrarComo(page, "abogado");
  const cristal = page.locator(".cristal").first();
  await expect(cristal).toHaveClass(/\boscuro\b/);
  // El menú se esconde solo: el botón está a su pie y se ve al desplegarlo con el ratón.
  const asomar = () => page.getByRole("navigation", { name: "Principal" }).first().hover();
  await asomar();
  await page.getByRole("button", { name: "Cambiar a modo claro" }).first().click();
  await expect(cristal).not.toHaveClass(/\boscuro\b/);
  await page.reload();
  await expect(page.locator(".cristal").first()).not.toHaveClass(/\boscuro\b/);
  await asomar();
  await page.getByRole("button", { name: "Cambiar a modo oscuro" }).first().click();
  await expect(page.locator(".cristal").first()).toHaveClass(/\boscuro\b/);
});
