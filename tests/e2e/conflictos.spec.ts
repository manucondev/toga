import { expect, test, type Page } from "@playwright/test";
import { entrarComo } from "./ayudas";

async function abrirExpediente(page: Page, titulo: string) {
  await page.goto("/expedientes");
  await page.getByRole("link", { name: new RegExp(`· ${titulo}$`) }).click();
  await page.getByRole("tab", { name: "Partes" }).click();
}

async function proponerParte(page: Page, nombre: string, documento: string) {
  await page.getByLabel("Papel en el asunto").selectOption({ label: "Testigo" });
  await page.getByLabel("Nombre o razón social").fill(nombre);
  await page.getByLabel("DNI, NIE o CIF (opcional)").fill(documento);
  await page.getByRole("button", { name: "Añadir parte" }).click();
}

test("conflicto_del_seed_aparece (CA-1.13, CA-1.14)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await abrirExpediente(page, "Reclamación de cantidad a Distribuciones Olivarera Norte");
  await proponerParte(page, "Rafael Jimenez Soto", "99.000.327-r");

  const aviso = page.getByRole("alert").filter({ hasText: "Posible conflicto de intereses" });
  await expect(aviso).toBeVisible();
  await expect(aviso.getByRole("link", { name: "Rafael Jiménez Soto" })).toHaveAttribute("href", /\/clientes\//);
  const enlace = aviso.getByRole("link", { name: /^\d{4}\/\d{4} · Molestias por obras sin licencia/ });
  await expect(enlace).toBeVisible();
  await expect(aviso).toContainText(/Figura como parte contraria en el \d{4}\/\d{4}/);
  // No bloquea: se puede cancelar o continuar.
  await expect(aviso.getByRole("button", { name: "Continuar igualmente" })).toBeVisible();
  await expect(aviso.getByRole("button", { name: "Cancelar" })).toBeVisible();
});

test("aviso_no_bloquea_y_registra_decision (CA-1.14)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await abrirExpediente(page, "Accidente de tráfico: reclamación a aseguradora");
  await proponerParte(page, "Rafael Jiménez Soto", "99000327R");
  await page.getByRole("button", { name: "Continuar igualmente" }).click();

  await expect(page.getByRole("tabpanel")).toContainText("Rafael Jiménez Soto");
  await page.getByRole("tab", { name: "Bitácora" }).click();
  const entrada = page.getByRole("tabpanel").getByText(/Posible conflicto de intereses: Rafael Jiménez Soto/).first();
  await expect(entrada).toBeVisible();
  await expect(entrada).toContainText("Javier Morales decidió continuar");
});

test("no_avisa_sin_coincidencia: una persona nueva se añade sin aviso", async ({ page }) => {
  await entrarComo(page, "abogado");
  await abrirExpediente(page, "Herencia: partición de bienes");
  const nombre = `Testigo Nuevo ${Date.now()}`;
  await proponerParte(page, nombre, "");
  await expect(page.getByRole("alert").filter({ hasText: "Posible conflicto" })).toHaveCount(0);
  await expect(page.getByRole("tabpanel")).toContainText(nombre);
});

test("al crear un cliente que ya figura como contrario, avisa (CA-1.13)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/clientes/nuevo");
  await page.getByLabel("Tipo de cliente").selectOption({ label: "Empresa o entidad" });
  await page.getByLabel("Nombre y apellidos o razón social").fill("Distribuciones Olivarera Norte S.L.");
  await page.getByRole("button", { name: "Crear cliente" }).click();
  const aviso = page.getByRole("alert").filter({ hasText: "Posible conflicto de intereses" });
  await expect(aviso).toContainText(/Figura como parte contraria en el \d{4}\/\d{4}/);
});
