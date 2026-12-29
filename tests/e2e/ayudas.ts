import { expect, type Page } from "@playwright/test";
import { PASSWORD_DEMO, USUARIOS_DEMO, type ClaveUsuarioDemo } from "../../supabase/seed/usuarios";

export function usuarioDemo(clave: ClaveUsuarioDemo) {
  return USUARIOS_DEMO.find((u) => u.clave === clave)!;
}

export async function entrarComo(page: Page, clave: ClaveUsuarioDemo) {
  const u = usuarioDemo(clave);
  await page.goto("/login?acceso");
  await page.getByLabel("Email").fill(u.email);
  await page.getByLabel("Contraseña").fill(PASSWORD_DEMO);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Hoy", exact: true })).toBeVisible();
}

/**
 * Elige un archivo en «Subir documento» y espera al botón «Subir», que solo aparece cuando el formulario lo ha
 * recibido. Si el archivo llega antes de que la página esté hidratada, el cambio se pierde: se vuelve a elegir.
 */
export async function elegirArchivo(page: Page, archivo: { name: string; mimeType: string; buffer: Buffer }) {
  const subir = page.getByRole("button", { name: "Subir", exact: true });
  await expect(async () => {
    await page.getByLabel("Subir documento").setInputFiles(archivo);
    await expect(subir).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15000 });
}
