import { expect, type Page } from "@playwright/test";
import { PASSWORD_DEMO, USUARIOS_DEMO, type ClaveUsuarioDemo } from "../../supabase/seed/usuarios";

export function usuarioDemo(clave: ClaveUsuarioDemo) {
  return USUARIOS_DEMO.find((u) => u.clave === clave)!;
}

export async function entrarComo(page: Page, clave: ClaveUsuarioDemo) {
  const u = usuarioDemo(clave);
  await page.goto("/login");
  await page.getByLabel("Email").fill(u.email);
  await page.getByLabel("Contraseña").fill(PASSWORD_DEMO);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Hoy", exact: true })).toBeVisible();
}
