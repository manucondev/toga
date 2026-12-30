import { join } from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { entrarComo } from "./ayudas";

/**
 * Capa 5 · importación y servidor MCP. El nombre empieza por «zz» para que vaya al final: la importación añade
 * clientes y expedientes, y los demás e2e cuentan los del seed.
 */

test("importar_la_exportacion_de_ejemplo (CA-5.1 a CA-5.5)", async ({ page }) => {
  // Sus esperas suman más de los 30 s por defecto (subir, mapear, analizar e importar, cada una con revalidación):
  // con Supabase lento se pasaba de tiempo sin fallar ninguna aserción.
  test.setTimeout(120_000);
  await entrarComo(page, "socia");
  await page.getByRole("link", { name: "Importar", exact: true }).click();
  await page.getByLabel(/Archivo exportado/).setInputFiles(join(process.cwd(), "public", "ejemplos", "exportacion-otro-programa.csv"));
  await page.getByRole("button", { name: "Subir y proponer el mapeo" }).click();
  await expect(page).toHaveURL(/\/importar\/[0-9a-f-]{36}$/, { timeout: 30_000 });

  // El mapeo propuesto (simulado) ya viene puesto; se aplica tal cual.
  await expect(page.getByLabel("Nombre o razón social del cliente")).toHaveValue("Nombre / Razón social");
  await page.getByRole("button", { name: "Aplicar el mapeo y ver el informe" }).click();
  const informe = page.getByTestId("informe");
  await expect(informe).toContainText("12 filas", { timeout: 30_000 });
  await expect(informe).toContainText("duplicado");
  await expect(informe).toContainText("1 expediente sin cliente que no se importará");
  await expect(informe).toContainText("1 fila con errores que no se importará");
  await expect(page.getByText(/no es un DNI, NIE o CIF válido/)).toBeVisible();

  await page.getByRole("button", { name: "Importar lo válido" }).click();
  await expect(page.getByTestId("resultado-importacion")).toContainText(/Importada: \d+ clientes nuevos y 10 expedientes\./, { timeout: 20_000 });

  await page.goto("/expedientes");
  await expect(page.getByRole("main").getByText("Accidente in itinere").first()).toBeVisible();
});

async function mcp(request: APIRequestContext, token: string | null, metodo: string, params: object = {}) {
  return request.post("/api/mcp", {
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), Accept: "application/json, text/event-stream", "Content-Type": "application/json" },
    data: { jsonrpc: "2.0", id: 1, method: metodo, params },
  });
}

test("conecta_tu_ia_con_token_y_propuesta_confirmable (CA-5.7 a CA-5.9)", async ({ page, request }) => {
  await entrarComo(page, "abogado");
  await page.getByRole("link", { name: "Conecta tu IA" }).click();
  await page.getByLabel("Nombre del token").fill("Claude e2e");
  await page.getByRole("button", { name: "Generar token" }).click();
  const token = (await page.getByTestId("token-nuevo").textContent())!;
  expect(token).toMatch(/^toga_/);

  expect((await mcp(request, null, "tools/list")).status()).toBe(401);
  expect((await mcp(request, "toga_" + "x".repeat(43), "tools/list")).status()).toBe(401);

  const inicio = await mcp(request, token, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "e2e", version: "1" } });
  expect(inicio.status()).toBe(200);
  const lista = await (await mcp(request, token, "tools/list")).json();
  const nombres = lista.result.tools.map((t: { name: string }) => t.name);
  expect(nombres).toContain("buscar");
  expect(nombres).toContain("proponer_tarea");
  expect(nombres.some((n: string) => /borrar|eliminar|enviar/.test(n))).toBe(false);

  const titulo = `Llamar al perito (MCP e2e ${Date.now()})`;
  const r = await (await mcp(request, token, "tools/call", { name: "proponer_tarea", arguments: { titulo } })).json();
  expect(r.result.isError).toBeFalsy();

  // La propuesta no cambia nada hasta que se confirma en Toga.
  await page.reload();
  await page.getByRole("link", { name: "Propuestas" }).first().click();
  const propuesta = page.getByTestId("propuesta").filter({ hasText: titulo });
  await propuesta.getByRole("button", { name: "Confirmar" }).click();
  await expect(propuesta).toContainText("Tarea creada.");

  // Revocado, deja de funcionar al momento.
  await page.goto("/conecta-tu-ia");
  await page.getByRole("button", { name: "Revocar" }).first().click();
  // Pide confirmación antes de revocar (M8).
  await page.getByRole("button", { name: "Sí, revocar" }).click();
  await expect(page.getByText("Revocado").first()).toBeVisible();
  expect((await mcp(request, token, "tools/list")).status()).toBe(401);
});
