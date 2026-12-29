import { expect, test } from "@playwright/test";
import { entrarComo } from "./ayudas";

test("el botón del menú cambia entre modo oscuro y claro y la elección se recuerda", async ({ page }) => {
  await entrarComo(page, "abogado");
  const cristal = page.locator(".cristal").first();
  await expect(cristal).toHaveClass(/\boscuro\b/);
  await page.getByRole("button", { name: "Cambiar a modo claro" }).first().click();
  await expect(cristal).not.toHaveClass(/\boscuro\b/);
  await page.reload();
  await expect(page.locator(".cristal").first()).not.toHaveClass(/\boscuro\b/);
  await page.getByRole("button", { name: "Cambiar a modo oscuro" }).first().click();
  await expect(page.locator(".cristal").first()).toHaveClass(/\boscuro\b/);
});
