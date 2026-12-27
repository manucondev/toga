import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

test("cabeceras_de_seguridad_presentes (CA-9.4)", async ({ request }) => {
  const respuesta = await request.get("/login");
  expect(respuesta.status()).toBe(200);
  const h = respuesta.headers();
  const csp = h["content-security-policy"] ?? "";
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain("base-uri 'self'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-frame-options"]).toBe("DENY");
});

// Solo con el build local: contra producción no hay carpeta .next que revisar.
test("bundle_sin_claves (CA-9.1): el código que llega al navegador no contiene la clave de servicio ni la de la IA", () => {
  test.skip(Boolean(process.env.E2E_BASE_URL), "solo con el build local");
  const archivos: string[] = [];
  const recorrer = (dir: string) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else archivos.push(ruta);
    }
  };
  recorrer(".next/static");
  expect(archivos.length).toBeGreaterThan(0);
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const claveIa = process.env.ANTHROPIC_API_KEY;
  for (const archivo of archivos) {
    const contenido = readFileSync(archivo, "utf8");
    expect(contenido, archivo).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(contenido, archivo).not.toContain('"role":"service_role"');
    if (clave) expect(contenido.includes(clave), `${archivo} contiene la clave de servicio`).toBe(false);
    expect(contenido, archivo).not.toContain("ANTHROPIC_API_KEY");
    expect(contenido, archivo).not.toContain("sk-ant-");
    if (claveIa) expect(contenido.includes(claveIa), `${archivo} contiene la clave de la IA`).toBe(false);
  }
});
