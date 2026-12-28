import { expect, test } from "@playwright/test";
import { entrarComo, usuarioDemo } from "./ayudas";

test("login_correcto_entra_al_panel", async ({ page }) => {
  await entrarComo(page, "socia");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("usuario-actual")).toContainText("Ana Ruiz");
});

test("login_incorrecto_muestra_error", async ({ page }) => {
  const mensaje = "El email o la contraseña no son correctos.";
  await page.goto("/login");
  await page.getByLabel("Email").fill(usuarioDemo("socia").email);
  await page.getByLabel("Contraseña").fill("contraseña-equivocada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: mensaje })).toBeVisible();

  // Un email que no existe da exactamente el mismo mensaje: no se revela si la cuenta existe.
  await page.getByLabel("Email").fill("nadie@despacho-ruiz.test");
  await page.getByLabel("Contraseña").fill("contraseña-equivocada");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: mensaje })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("ruta_privada_redirige_a_login", async ({ page }) => {
  await page.goto("/clientes");
  await expect(page).toHaveURL(/\/login$/);
});

test("la portada dice cómo entrar en la demo y el botón solo rellena el email (B9)", async ({ page }) => {
  await page.goto("/login");
  const demo = page.getByTestId("acceso-demo");
  await expect(demo).toContainText("¿Evalúas la demo?");
  await demo.getByRole("button", { name: /Javier Morales/ }).click();
  await expect(page.getByLabel("Email")).toHaveValue("javier.morales@despacho-ruiz.test");
  await expect(page.getByLabel("Contraseña")).toHaveValue("");
  await expect(page.getByLabel("Contraseña")).toBeFocused();
});
