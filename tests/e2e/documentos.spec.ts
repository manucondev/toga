import { expect, test } from "@playwright/test";
import { pdfConTexto } from "../../src/lib/documentos/fixtures";
import { entrarComo } from "./ayudas";

test("subir_y_abrir_documento (CA-1.6, CA-1.7)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("tab", { name: "Documentos" }).click();

  const nombre = `escrito-prueba-${Date.now()}.pdf`;
  await page.getByLabel("Subir documento").setInputFiles({
    name: nombre,
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfConTexto("Escrito de prueba ficticio para el expediente")),
  });
  await page.getByRole("button", { name: "Subir", exact: true }).click();
  await page.getByRole("link", { name: nombre }).first().click();

  await expect(page.getByRole("heading", { name: nombre })).toBeVisible();
  await expect(page.getByTitle(`Vista previa de ${nombre}`)).toBeVisible();
  const descarga = page.getByRole("link", { name: "Descargar" });
  const href = await descarga.getAttribute("href");
  expect(href).toContain("/storage/v1/object/sign/documentos/");
  expect((await page.request.get(href!)).status()).toBe(200);
  await expect(page.getByText("Escrito de prueba ficticio para el expediente")).toBeVisible();
});

test("un archivo que no es lo que dice se rechaza con un mensaje claro (CA-1.6)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("tab", { name: "Documentos" }).click();
  await page.getByLabel("Subir documento").setInputFiles({ name: "demanda.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ esto no es un PDF") });
  await page.getByRole("button", { name: "Subir", exact: true }).click();
  await expect(page.getByText("Solo se admiten PDF, Word (DOCX), JPG, PNG y HEIC.")).toBeVisible();
});

test("la becaria no ve el botón de subir", async ({ page }) => {
  await entrarComo(page, "becaria");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("tab", { name: "Documentos" }).click();
  await expect(page.getByLabel("Subir documento")).toHaveCount(0);
});
