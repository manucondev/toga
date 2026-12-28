import { expect, test } from "@playwright/test";
import { entrarComo } from "./ayudas";

test("crear_y_editar_cliente", async ({ page }) => {
  const sufijo = Date.now().toString().slice(-6);
  const nombre = `Cliente Ficticio ${sufijo}`;
  await entrarComo(page, "abogado");

  await page.getByRole("link", { name: "Clientes" }).click();
  await page.getByRole("link", { name: "Nuevo cliente" }).click();

  // La validación salta en el navegador con mensajes claros.
  await page.getByLabel("DNI, NIE o CIF").fill("12345678A");
  await page.getByRole("button", { name: "Crear cliente" }).click();
  await expect(page.getByText("Escribe el nombre o la razón social.")).toBeVisible();
  await expect(page.getByText("El DNI, NIE o CIF no es válido: revisa los números y la letra.")).toBeVisible();

  await page.getByLabel("Nombre y apellidos o razón social").fill(nombre);
  await page.getByLabel("DNI, NIE o CIF").fill("12.345.678-z");
  await page.getByLabel("Teléfono").fill("600 111 222");
  await page.getByRole("button", { name: "Crear cliente" }).click();

  await expect(page.getByRole("heading", { name: nombre })).toBeVisible();
  await expect(page.getByText("12345678Z")).toBeVisible();

  await page.getByRole("link", { name: "Editar" }).click();
  await page.getByLabel("Teléfono").fill("955 000 111");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("955 000 111")).toBeVisible();

  await page.getByRole("link", { name: "Clientes" }).click();
  await page.getByLabel("Buscar clientes").fill(sufijo);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByRole("link", { name: nombre })).toBeVisible();
});

test("la ficha del cliente muestra sus expedientes y documentos", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.goto("/clientes?q=Rafael");
  await page.getByRole("link", { name: "Rafael Jiménez Soto" }).click();
  await expect(page.getByRole("main").getByRole("link", { name: /Despido disciplinario/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Carta de despido disciplinario.pdf" })).toBeVisible();
});

test("la becaria no ve el botón de nuevo cliente", async ({ page }) => {
  await entrarComo(page, "becaria");
  await page.getByRole("link", { name: "Clientes" }).click();
  await expect(page.getByRole("heading", { name: "Clientes" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Nuevo cliente" })).toHaveCount(0);
});
