import { expect, test } from "@playwright/test";
import { entrarComo, usuarioDemo } from "./ayudas";

test("login_correcto_entra_al_panel", async ({ page }) => {
  await entrarComo(page, "socia");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("usuario-actual")).toContainText("Ana Ruiz");
});

test("login_incorrecto_muestra_error", async ({ page }) => {
  const mensaje = "El email o la contraseña no son correctos.";
  await page.goto("/login?acceso");
  await page.getByLabel("Email").fill(usuarioDemo("socia").email);
  await page.getByLabel("Contraseña").fill("contraseña-equivocada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: mensaje })).toBeVisible();

  // Un email que no existe da exactamente el mismo mensaje: no se revela si la cuenta existe.
  await page.getByLabel("Email").fill("nadie@despacho-ruiz.test");
  await page.getByLabel("Contraseña").fill("contraseña-equivocada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: mensaje })).toBeVisible();
  await expect(page).toHaveURL(/\/login(\?acceso)?$/);
});

test("ruta_privada_redirige_a_login", async ({ page }) => {
  await page.goto("/clientes");
  await expect(page).toHaveURL(/\/login$/);
});

test("el_boton_de_la_portada_abre_el_acceso", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Entrar en tu despacho" }).click();
  const hoja = page.getByRole("dialog", { name: "Entra en tu despacho" });
  await expect(hoja).toBeVisible();
  await expect(hoja.getByLabel("Email")).toBeVisible();
});

test("la_portada_va_siempre_en_claro", async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: "toga-tema", value: "oscuro", url: baseURL! }]);
  await page.goto("/login");
  await expect(page.locator(".cristal")).not.toHaveClass(/oscuro/);
});
