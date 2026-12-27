import { expect, test } from "@playwright/test";
import { pdfConTexto } from "../../src/lib/documentos/fixtures";
import { entrarComo } from "./ayudas";

/** Capa 3 · plazos, agenda, tareas y panel de punta a punta (proveedor de IA simulado). */

test("crear_plazo_con_explicacion (CA-3.1 a CA-3.3)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("tab", { name: "Plazos" }).click();
  const descripcion = `Plazo e2e ${Date.now()}`;
  await page.getByLabel("Plazo", { exact: true }).fill(descripcion);
  await page.getByLabel("Fecha de notificación").fill("2026-07-24");
  await page.getByLabel("Duración").fill("10");
  // El cálculo se ve antes de guardar: julio, agosto inhábil (sin marcar la modalidad), septiembre.
  const calculo = page.locator("form").getByTestId("calculo-plazo");
  await expect(calculo).toContainText("Vence el");
  await expect(calculo).toContainText("agosto");
  await page.getByRole("button", { name: "Guardar plazo" }).click();
  await expect(page.getByTestId("plazo").filter({ hasText: descripcion })).toBeVisible();
});

test("plazo_propuesto_por_la_ia (CA-3.6)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("tab", { name: "Documentos" }).click();
  const nombre = `sentencia-plazo-${Date.now()}.pdf`;
  await page.getByLabel("Subir documento").setInputFiles({
    name: nombre,
    mimeType: "application/pdf",
    buffer: Buffer.from(await pdfConTexto("Sentencia. Cabe recurso en el plazo de veinte días: plazo de 20 días hábiles.")),
  });
  await page.getByRole("button", { name: "Subir", exact: true }).click();
  await page.getByRole("link", { name: nombre }).first().click();
  const tarjeta = page.getByTestId("plazo-detectado");
  await expect(tarjeta).toBeVisible({ timeout: 20_000 });
  // El simulado no lee fecha de notificación: la escribe el abogado.
  await tarjeta.getByLabel("Fecha de notificación").fill("2026-12-14");
  await expect(tarjeta.getByTestId("calculo-plazo")).toContainText("Vence el");
  await tarjeta.getByRole("button", { name: "Confirmar y crear el plazo" }).click();
  await expect(tarjeta).toContainText("Plazo creado");
});

test("becaria_crea_tarea_y_la_ve_en_el_panel (CA-3.8, CA-3.9)", async ({ page }) => {
  await entrarComo(page, "becaria");
  await expect(page.getByTestId("plazos-7-dias")).toBeVisible();
  await expect(page.getByTestId("ultimos-expedientes")).toBeVisible();
  await page.getByRole("link", { name: "Mis tareas" }).click();
  const titulo = `Tarea e2e ${Date.now()}`;
  await page.getByLabel("Tarea", { exact: true }).fill(titulo);
  await page.getByRole("button", { name: "Añadir tarea" }).click();
  await expect(page.getByTestId("tarea").filter({ hasText: titulo })).toBeVisible();
  await page.getByRole("link", { name: "Panel" }).click();
  await expect(page.getByTestId("mis-tareas")).toContainText(titulo);
});

test("agenda_semana_mes_e_ics (CA-3.7)", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.getByRole("link", { name: "Agenda" }).click();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  await page.getByRole("link", { name: "Mes", exact: true }).click();
  await expect(page.getByTestId("titulo-agenda")).toBeVisible();
  const respuesta = await page.request.get("/agenda/exportar");
  expect(respuesta.status()).toBe(200);
  expect(respuesta.headers()["content-type"]).toContain("text/calendar");
  expect(await respuesta.text()).toContain("BEGIN:VEVENT");
});
