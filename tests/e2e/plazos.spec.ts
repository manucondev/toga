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
  // Aviso al guardar con el vencimiento (B12).
  await expect(page.getByTestId("avisos")).toContainText(/Plazo guardado: vence el \w+ \d+ de septiembre de 2026/);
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
  await expect(page.getByTestId("hoy")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Expedientes recientes" })).toBeVisible();
  await page.getByRole("link", { name: "Mis tareas" }).click();
  const titulo = `Tarea e2e ${Date.now()}`;
  await page.getByLabel("Tarea", { exact: true }).fill(titulo);
  await page.getByRole("button", { name: "Añadir tarea" }).click();
  await expect(page.getByTestId("avisos")).toContainText("Tarea añadida.");
  await expect(page.getByTestId("tarea").filter({ hasText: titulo })).toBeVisible();
  await page.getByRole("link", { name: "Hoy", exact: true }).click();
  await expect(page.getByTestId("hoy")).toContainText(titulo);
});

test("agenda_semana_mes_e_ics (CA-3.7)", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.getByRole("link", { name: "Agenda", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  await page.getByRole("link", { name: "Mes", exact: true }).click();
  await expect(page.getByTestId("titulo-agenda")).toBeVisible();
  const respuesta = await page.request.get("/agenda/exportar");
  expect(respuesta.status()).toBe(200);
  expect(respuesta.headers()["content-type"]).toContain("text/calendar");
  expect(await respuesta.text()).toContain("BEGIN:VEVENT");
});

test("el recorrido de 2 minutos se cierra y no vuelve (capa 6)", async ({ page }) => {
  await entrarComo(page, "socia");
  const recorrido = page.getByRole("complementary", { name: "Recorrido de 2 minutos" });
  await expect(recorrido).toBeVisible();
  await expect(recorrido.getByRole("listitem")).toHaveCount(4);
  await recorrido.getByRole("button", { name: "Cerrar el recorrido" }).click();
  await expect(recorrido).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("hoy")).toBeVisible();
  await expect(recorrido).toHaveCount(0);
});

test("Hoy y la Agenda: «Míos» por defecto para el abogado, «Despacho» para la socia (B13)", async ({ page }) => {
  await entrarComo(page, "abogado");
  const selector = page.getByTestId("selector-alcance");
  await expect(selector.getByRole("link", { name: "Míos" })).toHaveAttribute("aria-current", "true");
  await expect(page.getByTestId("recuento-hoy")).toContainText("Plazos tuyos esta semana");
  await selector.getByRole("link", { name: "Despacho" }).click();
  await expect(page).toHaveURL(/\?ver=despacho/);
  await expect(page.getByTestId("recuento-hoy")).toContainText("Plazos del despacho esta semana");
  // El alcance viaja a la agenda y se conserva al cambiar de semana.
  await page.getByRole("link", { name: "Ver la agenda ›" }).click();
  await expect(page.getByTestId("selector-alcance").getByRole("link", { name: "Despacho" })).toHaveAttribute("aria-current", "true");
  await page.getByRole("link", { name: "Siguiente" }).click();
  await expect(page).toHaveURL(/ver=despacho/);

  await page.context().clearCookies();
  await entrarComo(page, "socia");
  await expect(page.getByTestId("selector-alcance").getByRole("link", { name: "Despacho" })).toHaveAttribute("aria-current", "true");
});

test("la becaria no ve el cambio de estado de una tarea ajena ni «Revisar el primero» (B14)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await expect(page).toHaveURL(/\/expedientes\/[0-9a-f-]{36}/);
  const ficha = page.url();
  await page.getByRole("tab", { name: "Plazos" }).click();
  const titulo = `Tarea de Javier e2e ${Date.now()}`;
  await page.getByLabel("Tarea", { exact: true }).fill(titulo);
  await page.getByRole("button", { name: "Añadir tarea" }).click();
  await expect(page.getByTestId("tarea").filter({ hasText: titulo })).toBeVisible();

  await page.context().clearCookies();
  await entrarComo(page, "becaria");
  await expect(page.getByRole("link", { name: "Revisar el primero" })).toHaveCount(0);
  await page.goto(ficha);
  await page.getByRole("tab", { name: "Plazos" }).click();
  const fila = page.getByTestId("tarea").filter({ hasText: titulo });
  await expect(fila).toBeVisible();
  await expect(fila.getByRole("combobox")).toHaveCount(0);
  await expect(fila).toContainText("Pendiente");
});
