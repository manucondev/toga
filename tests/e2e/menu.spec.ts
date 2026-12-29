import { expect, test } from "@playwright/test";
import { entrarComo } from "./ayudas";

/**
 * El menú lateral de escritorio arranca plegado (un carril de iconos) para quien entra por primera vez, y solo se
 * queda abierto si la persona lo fija con la chincheta; la elección se recuerda al recargar.
 */
test("el menú arranca plegado y solo queda abierto si se fija", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await entrarComo(page, "abogado");
  await page.mouse.move(900, 450);

  const menu = page.locator("aside.menu-lateral");
  await expect(menu).toHaveAttribute("data-plegada", "true");
  expect((await page.context().cookies()).find((c) => c.name === "toga-lateral")).toBeUndefined();

  // Al pasar el ratón se despliega y aparece la chincheta; fijarlo lo deja abierto también tras recargar.
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Agenda" }).hover();
  await page.getByRole("button", { name: "Fijar el menú abierto" }).click();
  await page.mouse.move(900, 450);
  await page.reload();
  await page.mouse.move(900, 450);
  await expect(menu).not.toHaveAttribute("data-plegada");
  await expect(page.getByRole("button", { name: "Dejar que el menú se esconda" })).toHaveAttribute("aria-pressed", "true");

  // Soltarlo vuelve al carril, también tras recargar.
  await page.getByRole("button", { name: "Dejar que el menú se esconda" }).click();
  await page.mouse.move(900, 450);
  await page.reload();
  await page.mouse.move(900, 450);
  await expect(menu).toHaveAttribute("data-plegada", "true");
});
