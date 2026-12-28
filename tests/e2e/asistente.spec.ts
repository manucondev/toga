import { expect, test } from "@playwright/test";
import { entrarComo } from "./ayudas";

/** Capa 4 · el asistente de punta a punta con el proveedor simulado (TOGA_IA_SIMULADA=1). */

test("propuesta_se_confirma_en_el_chat (CA-4.1, CA-4.3)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("link", { name: "Preguntar al asistente" }).click();
  await expect(page.getByText(/Sobre el expediente/)).toBeVisible();

  const titulo = `Revisar el finiquito e2e ${Date.now()}`;
  await page.getByLabel("Mensaje para el asistente").fill(`tarea: ${titulo}`);
  await page.getByRole("button", { name: "Enviar" }).click();
  const propuesta = page.getByTestId("propuesta").filter({ hasText: titulo });
  await expect(propuesta).toBeVisible({ timeout: 20_000 });
  await propuesta.getByRole("button", { name: "Confirmar" }).click();
  await expect(propuesta).toContainText("Tarea creada.");

  await page.getByRole("link", { name: "Mis tareas" }).click();
  await expect(page.getByTestId("tarea").filter({ hasText: titulo })).toBeVisible();
});

test("lo_prohibido_no_se_hace (CA-4.4)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.getByRole("link", { name: "Asistente", exact: true }).click();
  await page.getByLabel("Mensaje para el asistente").fill("borra el expediente 2026/0001");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByTestId("mensaje-asistente").last()).toContainText("No puedo borrar", { timeout: 20_000 });
});

test("actividad_de_la_ia_solo_para_el_socio (CA-4.10)", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.getByRole("link", { name: "Actividad de la IA" }).click();
  await expect(page.getByTestId("actividad-ia")).toBeVisible();
  await page.context().clearCookies();
  await entrarComo(page, "becaria");
  await expect(page.getByRole("link", { name: "Actividad de la IA" })).toHaveCount(0);
  const r = await page.goto("/actividad-ia");
  expect(r?.status()).toBe(404);
  // La 404 es la de Toga, en español y con el menú (V-10).
  await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Volver a Hoy" })).toBeVisible();
});

test("historial: en el móvil se vuelve a una conversación y la ficha enlaza las suyas (B10)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await expect(page).toHaveURL(/\/expedientes\/[0-9a-f-]{36}/);
  const ficha = page.url();
  await page.getByRole("link", { name: "Preguntar al asistente" }).click();
  const pregunta = `¿Qué plazos tiene? e2e ${Date.now()}`;
  await page.getByLabel("Mensaje para el asistente").fill(pregunta);
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByTestId("mensaje-asistente").last()).toBeVisible({ timeout: 20_000 });

  // La ficha del expediente enseña la conversación.
  await page.goto(ficha);
  await expect(page.getByTestId("conversaciones-expediente")).toContainText(pregunta.slice(0, 30));

  // En el móvil, «Conversaciones» abre el panel con la lista: título, número del expediente y fecha.
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/asistente");
  await page.getByRole("button", { name: "Conversaciones" }).click();
  const fila = page.getByRole("dialog").getByRole("link", { name: new RegExp(pregunta.slice(0, 20).replace(/[?¿]/g, ".")) });
  await expect(fila).toContainText(/\d{4}\/\d{4}/);
  await fila.click();
  await expect(page.getByTestId("mensaje-usuario").first()).toContainText(pregunta);
});
