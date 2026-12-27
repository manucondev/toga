import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Mapeo } from "@/lib/ai/importacion/mapeo";

/**
 * Llamada al script de Python de la importación (CA-5.2, `api/_lib/normaliza.py`). En Vercel es la función
 * `api/normalizar.py` del mismo despliegue; en local y en CI, el mismo módulo como CLI (TOGA_PYTHON, por
 * defecto `python3`, o `uv run python` en Windows).
 */

export type ClienteFila = {
  codigo: string | null;
  nombre: string | null;
  tipo: "fisica" | "juridica";
  documento_identidad: string | null;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
};
export type ExpedienteFila = Record<"referencia" | "titulo" | "materia" | "jurisdiccion" | "organo" | "autos" | "estado" | "fecha_apertura", string | null>;
export type FilaNormalizada = { fila: number; cliente: ClienteFila; expediente: ExpedienteFila | null; errores: Array<{ campo: string; mensaje: string }> };
export type Cabeceras = { cabeceras: string[]; muestra: Array<Record<string, string>>; total: number };

export class ErrorNormalizacion extends Error {}

const ejecutar = promisify(execFile);

async function porHttp(origen: string, cuerpo: object): Promise<unknown> {
  const secreto = process.env.SUPABASE_JWT_SECRET;
  if (!secreto) throw new ErrorNormalizacion("Falta SUPABASE_JWT_SECRET en el servidor.");
  const r = await fetch(`${origen}/api/normalizar`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-toga-clave": createHash("sha256").update(`normalizar:${secreto}`).digest("hex") },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(50_000),
  });
  const datos = (await r.json().catch(() => ({}))) as { error?: string };
  if (!r.ok) throw new ErrorNormalizacion(datos.error ?? `El normalizador respondió ${r.status}.`);
  return datos;
}

async function porCli(nombre: string, archivo: Buffer, mapeo?: Mapeo): Promise<unknown> {
  const dir = await mkdtemp(join(tmpdir(), "toga-importacion-"));
  try {
    const ruta = join(dir, /\.xlsx$/i.test(nombre) ? "archivo.xlsx" : "archivo.csv");
    await writeFile(ruta, archivo);
    const args = [join(process.cwd(), "api", "_lib", "normaliza.py"), ruta];
    if (mapeo) {
      await writeFile(join(dir, "mapeo.json"), JSON.stringify(mapeo));
      args.push(join(dir, "mapeo.json"));
    }
    const [programa, ...previos] = (process.env.TOGA_PYTHON ?? (process.platform === "win32" ? "uv run python" : "python3")).split(" ");
    const { stdout } = await ejecutar(programa, [...previos, ...args], { maxBuffer: 50 * 1024 * 1024, timeout: 60_000 });
    return JSON.parse(stdout);
  } catch (e) {
    const salida = (e as { stderr?: string }).stderr ?? "";
    const motivo = /ValueError: (.+)/.exec(salida)?.[1];
    throw new ErrorNormalizacion(motivo ? `No se ha podido leer el archivo: ${motivo}` : "No se ha podido leer el archivo: ¿es un CSV o un Excel (.xlsx)?");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function llamar(origen: string, nombre: string, archivo: Buffer, mapeo?: Mapeo): Promise<unknown> {
  return process.env.VERCEL === "1"
    ? porHttp(origen, { nombre, archivo: archivo.toString("base64"), ...(mapeo ? { mapeo } : {}) })
    : porCli(nombre, archivo, mapeo);
}

export async function leerCabeceras(origen: string, nombre: string, archivo: Buffer): Promise<Cabeceras> {
  return (await llamar(origen, nombre, archivo)) as Cabeceras;
}

export async function normalizarFilas(origen: string, nombre: string, archivo: Buffer, mapeo: Mapeo): Promise<FilaNormalizada[]> {
  return ((await llamar(origen, nombre, archivo, mapeo)) as { filas: FilaNormalizada[] }).filas;
}
