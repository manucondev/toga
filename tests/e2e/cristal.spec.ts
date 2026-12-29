import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { entrarComo } from "./ayudas";

/**
 * Capturas de la propuesta «cristal» (Hoy y la ficha del despido de Jiménez, a 1440 y 375 px) y el
 * contraste MEDIDO de cada texto contra lo que de verdad hay detrás: se oculta el texto, se hace una captura y,
 * para cada elemento con texto, se toma el píxel de fondo más desfavorable de su caja (vidrio + fondo + desenfoque
 * ya compuestos por el navegador). Se guarda en test-results/capturas/cristal-contraste.json.
 */
const DIR = "test-results/capturas";

async function ir(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByRole("status", { name: "Cargando" })).toHaveCount(0);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getTiming().iterations === Infinity));
  await page.waitForTimeout(150);
}

type Medida = { texto: string; ratio: number; grande: boolean; color: string; fondo: string };

/** Contraste medido de todos los textos visibles de la pantalla (ver arriba). */
async function contraste(page: Page): Promise<Medida[]> {
  // Cajas y colores de los textos, con la página tal cual.
  const textos = await page.evaluate(() => {
    const lienzo = document.createElement("canvas").getContext("2d")!;
    const rgba = (c: string) => {
      lienzo.clearRect(0, 0, 1, 1);
      lienzo.fillStyle = "#000";
      lienzo.fillStyle = c;
      lienzo.fillRect(0, 0, 1, 1);
      return Array.from(lienzo.getImageData(0, 0, 1, 1).data);
    };
    const salida: { texto: string; x: number; y: number; w: number; h: number; color: number[]; grande: boolean }[] = [];
    const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const vistos = new Set<Element>();
    for (let n = recorrido.nextNode(); n; n = recorrido.nextNode()) {
      const el = n.parentElement;
      if (!el || vistos.has(el) || !n.textContent?.trim()) continue;
      vistos.add(el);
      const cs = getComputedStyle(el);
      // Los controles desactivados quedan fuera de WCAG 1.4.3; lo que lee un lector de pantalla y no se ve, también.
      if (cs.visibility !== "visible" || el.closest(".sr-only,:disabled,[aria-disabled=true]")) continue;
      // El contenido de un <details> cerrado no se pinta: su caja vacía cae sobre lo que haya al lado.
      if (el.closest("details:not([open]) > :not(summary)")) continue;
      // La opacidad de los antepasados también aclara el texto.
      let opacidad = 1;
      for (let a: Element | null = el; a; a = a.parentElement) opacidad *= Number(getComputedStyle(a).opacity);
      if (opacidad === 0) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      // La caja del texto recortada por los antepasados que ocultan lo que desborda (un título truncado no se mide
      // sobre lo que hay detrás de sus puntos suspensivos) y por la ventana.
      const c = r.getBoundingClientRect();
      const caja = { left: Math.max(0, c.left), top: Math.max(0, c.top), right: Math.min(window.innerWidth, c.right), bottom: Math.min(window.innerHeight, c.bottom) };
      for (let a: Element | null = el; a && a !== document.body; a = a.parentElement) {
        const ea = getComputedStyle(a);
        if (ea.overflowX === "visible" && ea.overflowY === "visible") continue;
        const ra = a.getBoundingClientRect();
        caja.left = Math.max(caja.left, ra.left); caja.top = Math.max(caja.top, ra.top);
        caja.right = Math.min(caja.right, ra.right); caja.bottom = Math.min(caja.bottom, ra.bottom);
      }
      const ancho = caja.right - caja.left, altura = caja.bottom - caja.top;
      if (ancho < 2 || altura < 2) continue;
      const tam = parseFloat(cs.fontSize);
      const peso = Number(cs.fontWeight);
      salida.push({
        texto: n.textContent.trim().slice(0, 40),
        x: caja.left, y: caja.top, w: ancho, h: altura,
        color: ((c) => [c[0], c[1], c[2], Math.round(c[3] * opacidad)])(rgba(cs.color)),
        grande: tam >= 24 || (tam >= 18.66 && peso >= 700),
      });
    }
    return salida;
  });
  // La misma pantalla sin texto ni iconos: solo los fondos.
  const estilo = await page.addStyleTag({
    content: "*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important;text-decoration-color:transparent!important}svg,img{visibility:hidden!important}",
  });
  await page.waitForTimeout(50);
  const png = (await page.screenshot()).toString("base64");
  await estilo.evaluate((e) => (e as Element).remove());
  return page.evaluate(
    async ({ png, textos }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const escala = img.width / window.innerWidth;
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const hex = (p: number[]) => `#${p.slice(0, 3).map((v) => v.toString(16).padStart(2, "0")).join("")}`;
      return textos.map((t) => {
        const x0 = Math.max(0, Math.floor(t.x * escala)), y0 = Math.max(0, Math.floor(t.y * escala));
        const w = Math.max(1, Math.min(c.width - x0, Math.ceil(t.w * escala))), h = Math.max(1, Math.min(c.height - y0, Math.ceil(t.h * escala)));
        const datos = ctx.getImageData(x0, y0, w, h).data;
        const muestras: { ratio: number; fondo: number[] }[] = [];
        for (let i = 0; i < datos.length; i += 4 * 2) {
          // El color del texto, compuesto con su alfa sobre este píxel de fondo.
          const fondo = [datos[i], datos[i + 1], datos[i + 2]];
          const a = t.color[3] / 255;
          const tinta = fondo.map((f, k) => Math.round(t.color[k] * a + f * (1 - a)));
          const [l1, l2] = [lum(tinta), lum(fondo)].sort((p, q) => q - p);
          muestras.push({ ratio: (l1 + 0.05) / (l2 + 0.05), fondo });
        }
        // El percentil 5 de su caja: el fondo más desfavorable, sin que una línea de 1 px o un borde lo decidan.
        muestras.sort((p, q) => p.ratio - q.ratio);
        const peor = muestras[Math.floor(muestras.length * 0.05)];
        return { texto: t.texto, ratio: Math.round(peor.ratio * 100) / 100, grande: t.grande, color: hex(t.color), fondo: hex(peor.fondo) };
      });
    },
    { png, textos },
  );
}

test("propuesta cristal: capturas y contraste medido", async ({ page }) => {
  test.setTimeout(1_800_000);
  mkdirSync(DIR, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await entrarComo(page, "socia");
  await page.goto("/expedientes");
  await page.getByRole("link", { name: /· Despido disciplinario$/ }).first().click();
  await expect(page).toHaveURL(/\/expedientes\/[0-9a-f-]{36}/);
  const ficha = page.url().split("?")[0];
  // El seed de CI no deja plazos pendientes en este expediente: uno de 20 días, notificado hace 9, para que se vea
  // la cuenta atrás con su anillo. Se crea con el formulario real, como lo haría el abogado.
  await page.goto(`${ficha}?tab=plazos`);
  const notificado = new Date(Date.now() - 9 * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
  await page.waitForLoadState("networkidle");
  // Si se escribe antes de que React hidrate, el formulario se queda en blanco: se reescribe hasta que lo conserva.
  await expect(async () => {
    await page.getByLabel("Plazo", { exact: true }).fill("Proponer prueba para el juicio");
    await page.getByLabel("Fecha de notificación").fill(notificado);
    await page.getByLabel("Duración").fill("20");
    await page.waitForTimeout(300);
    await expect(page.getByLabel("Fecha de notificación")).toHaveValue(notificado, { timeout: 500 });
    await expect(page.getByLabel("Plazo", { exact: true })).toHaveValue("Proponer prueba para el juicio", { timeout: 500 });
  }).toPass({ timeout: 20_000 });
  await page.getByRole("button", { name: "Guardar plazo" }).click();
  await expect(page.getByTestId("plazo").filter({ hasText: "Proponer prueba para el juicio" })).toBeVisible({ timeout: 15_000 });
  // El resto de la app, para ver el oscuro en todas las pantallas: la ficha del cliente y un documento se toman de
  // los enlaces de la propia ficha.
  await page.goto(ficha);
  const cliente = await page.getByRole("link", { name: "Rafael Jiménez Soto" }).first().getAttribute("href");
  await page.goto(`${ficha}?tab=documentos`);
  const documento = await page.locator('a[href^="/documentos/"]').first().getAttribute("href");
  const pantallas: Record<string, string> = {
    hoy: "/",
    "ficha-resumen": ficha,
    "ficha-plazos": `${ficha}?tab=plazos`,
    "ficha-documentos": `${ficha}?tab=documentos`,
    "ficha-bitacora": `${ficha}?tab=bitacora`,
    expedientes: "/expedientes",
    "expediente-nuevo": "/expedientes/nuevo",
    agenda: "/agenda",
    tareas: "/tareas",
    clientes: "/clientes",
    ...(cliente ? { cliente } : {}),
    "cliente-nuevo": "/clientes/nuevo",
    ...(documento ? { documento } : {}),
    asistente: "/asistente",
    importar: "/importar",
    "conecta-tu-ia": "/conecta-tu-ia",
    "actividad-ia": "/actividad-ia",
    "no-encontrada": "/expedientes/00000000-0000-4000-8000-000000000000",
  };

  const informe: Record<string, { minimo: number; mediana: number; textos: number; bajoAA: Medida[] }> = {};
  // Los dos modos: el oscuro (por defecto) y el claro, que se elige con la cookie del botón del menú.
  const base = new URL(page.url()).origin;
  for (const tema of ["oscuro", "claro"] as const) {
  await page.context().addCookies([{ name: "toga-tema", value: tema, url: base }]);
  const prefijo = tema === "claro" ? "claro-" : "";
  for (const [ancho, alto] of [[1440, 900], [375, 812]]) {
    await page.setViewportSize({ width: ancho, height: alto });
    for (const [nombre0, url] of Object.entries(pantallas)) {
      const nombre = prefijo + nombre0;
      await ir(page, url);
      // La estancia es fija y mide lo que la ventana: para la captura de la página entera, una ventana tan alta
      // como la página (lo que vería un monitor así), y luego de vuelta a la normal para medir.
      const alto0 = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: ancho, height: Math.max(alto, alto0) });
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${DIR}/cristal-${nombre}-${ancho}.png` });
      await page.setViewportSize({ width: ancho, height: alto });
      await page.waitForTimeout(100);
      // El contraste se mide en la primera pantalla y, desplazando, en el resto de la página.
      const medidas: Medida[] = [];
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < total; y += alto - 100) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await page.waitForTimeout(80);
        medidas.push(...(await contraste(page)));
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      const bajo = medidas.filter((m) => m.ratio < (m.grande ? 3 : 4.5));
      informe[`${nombre}-${ancho}`] = {
        minimo: Math.min(...medidas.map((m) => m.ratio)),
        mediana: medidas.map((m) => m.ratio).sort((p, q) => p - q)[Math.floor(medidas.length / 2)],
        textos: medidas.length,
        bajoAA: bajo.filter((m, i) => bajo.findIndex((o) => o.texto === m.texto) === i),
      };
    }
  }
  }
  await page.context().addCookies([{ name: "toga-tema", value: "oscuro", url: base }]);
  writeFileSync(`${DIR}/cristal-contraste.json`, JSON.stringify(informe, null, 2));

  // Las capturas de la portada y del README (entrega-*), a 1280 y 375 como las que sustituyen, con el plazo de arriba
  // y sin animaciones a medias (reducir movimiento está emulado). La portada, sin sesión, al final.
  for (const [nombre, url, ancho] of [["hoy", "/", 1280], ["hoy", "/", 375], ["ficha", ficha, 1280], ["ficha", ficha, 375]] as const) {
    await page.setViewportSize({ width: ancho, height: 800 });
    await ir(page, url);
    const alto = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: ancho, height: alto });
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${DIR}/entrega-${nombre}-${ancho}.png` });
  }
  await page.context().clearCookies();
  await page.setViewportSize({ width: 1280, height: 860 });
  await ir(page, "/login");
  await page.screenshot({ path: `${DIR}/entrega-portada-1280.png` });
  await ir(page, "/login?acceso");
  await expect(page.getByRole("dialog", { name: "Entra en tu despacho" })).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${DIR}/entrega-portada-acceso-1280.png` });
  await page.context().addCookies([{ name: "toga-tema", value: "claro", url: base }]);
  await ir(page, "/login");
  const altoPortada = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: 1280, height: altoPortada });
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${DIR}/claro-portada-1280.png` });
  console.log("Contraste medido:", JSON.stringify(Object.fromEntries(Object.entries(informe).map(([k, v]) => [k, { minimo: v.minimo, bajoAA: v.bajoAA.map((m) => `${m.texto} ${m.ratio}`) }]))));
});
