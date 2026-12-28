import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { entrarComo } from "./ayudas";

async function abrirExpediente(page: Page, titulo: string) {
  await page.goto("/expedientes");
  await page.getByRole("link", { name: new RegExp(`· ${titulo}$`) }).click();
  await page.getByRole("tab", { name: "Resumen" }).click();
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

/** Borra (lógicamente) lo que crea un test, para no alterar los recuentos del seed que miran otros tests. */
async function borrarAlTerminar(tabla: "clientes" | "expedientes", id: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !servicio) return;
  const admin = createClient(url, servicio, { auth: { persistSession: false } });
  const { error } = await admin.from(tabla).update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(`No se ha podido limpiar ${tabla} ${id}: ${error.message}`);
}

const idDeLaUrl = (url: string, ruta: string) => new RegExp(`/${ruta}/([0-9a-f-]{36})`).exec(url)![1];

test("si el alta solo coincide con un cliente, la decisión queda en la bitácora de su primer expediente (CA-1.14)", async ({ page }) => {
  test.skip(Boolean(process.env.E2E_BASE_URL), "Crea datos: solo contra el Supabase local");
  const creados: ["clientes" | "expedientes", string][] = [];
  try {
    await entrarComo(page, "abogado");
    await page.goto("/clientes/nuevo");
    await page.getByLabel("Nombre y apellidos o razón social").fill("Elena Popescu");
    await page.getByRole("button", { name: "Crear cliente" }).click();
    const aviso = page.getByRole("alert").filter({ hasText: "Posible conflicto de intereses" });
    await expect(aviso).toContainText("Es cliente del despacho");
    await aviso.getByRole("button", { name: "Continuar igualmente" }).click();
    await expect(page).toHaveURL(/\/clientes\/[0-9a-f-]{36}$/);
    creados.push(["clientes", idDeLaUrl(page.url(), "clientes")]);

    // Aún no hay expediente: la decisión se anota en el primero que se abra para el cliente nuevo.
    await page.getByRole("link", { name: "Nuevo expediente" }).click();
    await page.getByLabel("Título").fill(`Asesoramiento de prueba ${Date.now()}`);
    await page.getByLabel("Materia").fill("Extranjería");
    await page.getByLabel("Jurisdicción").selectOption({ label: "Contencioso-administrativo" });
    await page.getByRole("button", { name: "Crear expediente" }).click();
    await expect(page).toHaveURL(/\/expedientes\/[0-9a-f-]{36}$/);
    creados.push(["expedientes", idDeLaUrl(page.url(), "expedientes")]);

    await page.getByRole("tab", { name: "Bitácora" }).click();
    const entrada = page.getByRole("tabpanel").getByText(/Posible conflicto de intereses: Elena Popescu/);
    await expect(entrada).toBeVisible();
    await expect(entrada).toContainText("Es cliente del despacho");
    await expect(entrada).toContainText("Javier Morales decidió continuar");
  } finally {
    for (const [tabla, id] of creados.reverse()) await borrarAlTerminar(tabla, id);
  }
});
