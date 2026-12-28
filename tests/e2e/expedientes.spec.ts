import { expect, test } from "@playwright/test";
import { entrarComo } from "./ayudas";

test("filtros_por_estado_materia_jurisdiccion_responsable", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.getByRole("link", { name: "Expedientes" }).click();
  const filas = page.getByTestId("fila-expediente");
  await expect(filas).toHaveCount(20); // la socia ve los 20 del seed, también el confidencial

  const filtrar = async (campo: string, valor: string, esperadas: number) => {
    await page.getByLabel(campo).selectOption({ label: valor });
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(filas).toHaveCount(esperadas);
    await page.getByRole("link", { name: "Quitar filtros" }).click();
    await expect(filas).toHaveCount(20);
  };
  await filtrar("Estado", "Cerrado", 2);
  await filtrar("Materia", "Reclamación salarial", 2);
  await filtrar("Jurisdicción", "Penal", 3);
  await filtrar("Responsable", "Javier Morales", 10);
});

test("ficha_muestra_partes_documentos_bitacora", async ({ page }) => {
  await entrarComo(page, "socia");
  await page.goto("/expedientes");
  await page.getByRole("main").getByRole("link", { name: /Despido disciplinario/ }).click();
  await expect(page.getByRole("heading", { name: /Despido disciplinario/ })).toBeVisible();
  await expect(page.getByText("Juzgado de lo Social nº 1 de Sevilla")).toBeVisible();

  // Capa 6: partes y memoria viven en «Resumen», la pestaña inicial.
  await expect(page.getByTestId("proximo-plazo")).toBeVisible();
  await expect(page.getByRole("region", { name: "Partes" }).getByText("Hostelería Giralda Grupo, S.A.")).toBeVisible();
  await expect(page.getByRole("tabpanel")).toContainText("improcedencia");
  await page.getByRole("tab", { name: "Documentos" }).click();
  await expect(page.getByRole("link", { name: "Carta de despido disciplinario.pdf" })).toBeVisible();
  await page.getByRole("tab", { name: "Bitácora" }).click();
  await expect(page.getByText(/Apertura del expediente/)).toBeVisible();
  await page.getByRole("tab", { name: "Plazos" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Papeleta de conciliación (despido)");
  await page.getByRole("tab", { name: "Tareas" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Añadir tarea");
  await expect(page.getByRole("tab")).toHaveCount(4);
});

test("crear_expediente_asigna_numero", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/clientes?q=Isabel");
  await page.getByRole("link", { name: "Isabel Fernández Romero" }).click();
  await page.getByRole("link", { name: "Nuevo expediente" }).click();

  // El cliente viene elegido desde su ficha; el número no se pide.
  await expect(page.getByLabel("Cliente", { exact: true })).toHaveValue(/.+/);
  await expect(page.getByLabel(/Número/)).toHaveCount(0);
  await page.getByLabel("Título").fill("Reclamación de daños por humedades");
  await page.getByLabel("Materia").fill("Propiedad horizontal");
  await page.getByLabel("Jurisdicción").selectOption({ label: "Civil" });
  await page.getByRole("button", { name: "Crear expediente" }).click();

  const anio = new Date().getFullYear();
  await expect(page.getByRole("heading", { name: new RegExp(`^${anio}/\\d{4} · Reclamación de daños por humedades$`) })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Isabel Fernández Romero" })).toBeVisible();
});

test("la becaria no ve el expediente confidencial en la lista", async ({ page }) => {
  await entrarComo(page, "becaria");
  await page.goto("/expedientes");
  await expect(page.getByTestId("fila-expediente").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Divorcio contencioso/ })).toHaveCount(0);
});

test("la becaria no ve en la ficha lo que no puede hacer (capa 6)", async ({ page }) => {
  await entrarComo(page, "becaria");
  await page.goto("/expedientes");
  await page.getByRole("main").getByRole("link", { name: /Despido disciplinario/ }).click();
  await expect(page.getByTestId("proximo-plazo")).toBeVisible();
  await expect(page.getByRole("link", { name: "Preguntar al asistente" })).toBeVisible();
  for (const nombre of ["Editar", "Actualizar con el asistente"]) await expect(page.getByRole("link", { name: nombre })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Generar escrito" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Añadir parte" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Importar" })).toHaveCount(0);
});

test("la pestaña de la ficha va en la URL y se conserva al volver atrás (B15)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("tab", { name: /Plazos y tareas/ }).click();
  await expect(page).toHaveURL(/\?tab=plazos$/);
  await page.getByRole("link", { name: "Agenda", exact: true }).click();
  await expect(page.getByTestId("titulo-agenda")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("tab", { name: /Plazos y tareas/ })).toHaveAttribute("aria-selected", "true");
});

test("un señalamiento se añade desde la ficha y se ve en ella (B16)", async ({ page }) => {
  await entrarComo(page, "abogado");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await page.getByRole("tab", { name: /Plazos y tareas/ }).click();
  const titulo = `Vista e2e ${Date.now()}`;
  await page.getByLabel("Título", { exact: true }).fill(titulo);
  await page.getByLabel("Día", { exact: true }).fill("2027-06-15");
  await page.getByRole("button", { name: "Añadir a la agenda" }).click();
  await expect(page.getByTestId("avisos")).toContainText("Añadido a la agenda.");
  await expect(page.getByTestId("eventos-expediente")).toContainText(titulo);
  await expect(page.getByTestId("eventos-expediente")).toContainText("Martes, 15 de junio");
});
