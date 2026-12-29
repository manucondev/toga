import { expect, test, type Page } from "@playwright/test";
import { entrarComo } from "./ayudas";

/**
 * «Salgo del juzgado» (CA-6.36 a CA-6.41) con el proveedor simulado (TOGA_IA_SIMULADA=1). El micro no se puede
 * usar en un navegador de pruebas: se escribe el texto en el mismo cuadro, que es lo que hace quien no tiene micro.
 */

const DICTADO = "Vista del juicio: el juez la ha suspendido, nueva fecha más adelante; hay que pedir el informe pericial y avisar al cliente.";

/** Envía con el botón o, con `teclado`, con Ctrl+Intro (B4). */
async function dictarDesdeLaFicha(page: Page, teclado = false) {
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByTestId("salgo-del-juzgado").click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByText(/nada se guarda hasta que lo confirmes/)).toBeVisible();
  const cuadro = dialogo.getByLabel("Lo que ha pasado");
  await cuadro.fill(DICTADO);
  if (teclado) await cuadro.press("Control+Enter");
  else await dialogo.getByRole("button", { name: "Convertir en propuestas" }).click();
  await expect(page).toHaveURL(/\/asistente\?c=[0-9a-f-]{36}/, { timeout: 20_000 });
  await expect(page.getByTestId("etiqueta-dictado")).toBeVisible();
  await expect(page.getByTestId("mensaje-usuario").first()).toContainText(DICTADO);
}

test("dictado_se_convierte_en_propuestas_y_nada_se_guarda_sin_confirmar", async ({ page }) => {
  await entrarComo(page, "abogado");
  await dictarDesdeLaFicha(page);

  const propuestas = page.getByTestId("propuesta");
  await expect(propuestas).toHaveCount(4, { timeout: 20_000 });
  const evento = propuestas.filter({ hasText: "Señalamiento nuevo en la agenda" });
  // La fecha, en castellano y con la hora.
  await expect(evento).toContainText(/(lunes|martes|miércoles|jueves|viernes|sábado|domingo) \d{1,2} de [a-z]+ de \d{4}, a las 10:00/i);
  await expect(propuestas.filter({ hasText: "Pedir el informe pericial" })).toBeVisible();
  await expect(propuestas.filter({ hasText: "Su juicio se ha aplazado" })).toBeVisible();
  // Todas van al expediente desde el que se dictó.
  for (const p of await propuestas.all()) await expect(p.getByTestId("propuesta-expediente")).toContainText("Despido disciplinario");

  // Antes de confirmar, la agenda no tiene la vista nueva.
  const conversacion = page.url();
  await page.getByRole("link", { name: /Despido disciplinario/ }).first().click();
  await page.getByRole("tab", { name: /Plazos y tareas/ }).click();
  await expect(page.getByRole("tab", { name: /Plazos y tareas/ })).toHaveAttribute("aria-selected", "true");
  // (Se cuenta en vez de esperar cero: un reintento del e2e ya habría creado una.)
  const vistas = page.getByText("Vista (nueva fecha tras la suspensión)");
  const antes = await vistas.count();

  // Se confirma el señalamiento y se descarta el borrador.
  await page.goto(conversacion);
  await evento.getByRole("button", { name: "Confirmar" }).click();
  await expect(evento).toContainText(/Señalamiento en la agenda: .* a las 10:00\./);
  const borrador = propuestas.filter({ hasText: "Su juicio se ha aplazado" });
  await borrador.getByRole("button", { name: "Descartar" }).click();
  await expect(borrador).toContainText("Descartada");

  await page.getByRole("link", { name: /Despido disciplinario/ }).first().click();
  await page.getByRole("tab", { name: /Plazos y tareas/ }).click();
  await expect(page.getByRole("tab", { name: /Plazos y tareas/ })).toHaveAttribute("aria-selected", "true");
  await expect(vistas).toHaveCount(antes + 1);
});

test("a_la_becaria_no_se_le_propone_lo_que_no_podria_confirmar", async ({ page }) => {
  await entrarComo(page, "becaria");
  await dictarDesdeLaFicha(page, true);
  const propuestas = page.getByTestId("propuesta");
  // Anotación, tarea y borrador; el señalamiento no, porque la RLS no la deja crear eventos.
  await expect(propuestas).toHaveCount(3, { timeout: 20_000 });
  await expect(propuestas.filter({ hasText: "agenda" })).toHaveCount(0);
});
