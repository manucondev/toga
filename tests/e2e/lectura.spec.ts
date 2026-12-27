import { expect, test, type Page } from "@playwright/test";
import { PNG_1X1, pdfConTexto } from "../../src/lib/documentos/fixtures";
import { entrarComo } from "./ayudas";

/**
 * Capa 2 · lectura con IA de punta a punta, con el proveedor simulado (TOGA_IA_SIMULADA=1, nunca en producción).
 * El simulado: «falla-una-vez» en el nombre falla la primera lectura; el número de autos sale del texto.
 */
async function subirAlExpediente(page: Page, nombre: string, mimeType: string, buffer: Buffer) {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("tab", { name: "Documentos" }).click();
  await page.getByLabel("Subir documento").setInputFiles({ name: nombre, mimeType, buffer });
  await page.getByRole("button", { name: "Subir", exact: true }).click();
  await page.getByRole("link", { name: nombre }).first().click();
  await expect(page.getByRole("heading", { name: nombre })).toBeVisible();
}

test("subir_leer_revisar (CA-2.1, CA-2.5, CA-2.9)", async ({ page }) => {
  const nombre = `demanda-e2e-${Date.now()}.pdf`;
  await subirAlExpediente(page, nombre, "application/pdf", Buffer.from(await pdfConTexto("Demanda. Despido 777/2026.")));

  await expect(page.getByText("Leído, pendiente de revisar")).toBeVisible({ timeout: 20_000 });
  const autos = page.getByTestId("dato-numero_autos");
  await expect(autos).toContainText("777/2026");
  await autos.getByRole("button", { name: "Aceptar" }).click();
  await expect(autos.getByText("Aceptado")).toBeVisible();

  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await expect(page.getByText("777/2026").first()).toBeVisible();
  await page.getByRole("tab", { name: "Bitácora" }).click();
  await expect(page.getByText(`Dato aceptado de la lectura con IA de «${nombre}»: número de autos: 777/2026.`)).toBeVisible();
});

test("error_y_reintentar (CA-2.1)", async ({ page }) => {
  const nombre = `falla-una-vez-${Date.now()}.pdf`;
  await subirAlExpediente(page, nombre, "application/pdf", Buffer.from(await pdfConTexto("Escrito ficticio.")));

  await expect(page.getByText("No se ha podido leer")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByText("Leído, pendiente de revisar")).toBeVisible({ timeout: 20_000 });
});

test("aviso_imagen (CA-2.6)", async ({ page }) => {
  const nombre = `foto-e2e-${Date.now()}.png`;
  await subirAlExpediente(page, nombre, "image/png", Buffer.from(PNG_1X1));
  await expect(page.getByText("Enviado sin seudonimizar")).toBeVisible({ timeout: 20_000 });
});
