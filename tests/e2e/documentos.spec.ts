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
  await expect(page.getByTestId("zona-soltar")).toHaveCount(0);
});

test("soltar un documento en cualquier parte de la ficha lo sube (capa 6)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await expect(page.getByTestId("proximo-plazo")).toBeVisible();

  const nombre = `soltado-${Date.now()}.pdf`;
  const bytes = Array.from(await pdfConTexto("Documento soltado en la ficha"));
  const datos = await page.evaluateHandle(
    ({ nombre, bytes }) => {
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array(bytes)], nombre, { type: "application/pdf" }));
      return dt;
    },
    { nombre, bytes },
  );
  const zona = page.getByTestId("zona-soltar");
  await zona.dispatchEvent("dragenter", { dataTransfer: datos });
  await expect(page.getByText(/Suelta el archivo para subirlo a/)).toBeVisible();
  await zona.dispatchEvent("drop", { dataTransfer: datos });
  await expect(page.getByRole("status").getByRole("link", { name: nombre })).toBeVisible();
});
