/**
 * Seed idempotente del despacho de demo (CA-0.11, CA-0.4). Solo datos ficticios.
 *
 *   npm run seed        (lee .env.local: NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY)
 *
 * Idempotente: cada fila tiene un id determinista; si ya existe, no se toca (así no se gastan números de
 * expediente ni se pisan cambios de los evaluadores). Volver a ejecutarlo solo añade lo que falte.
 * Usa la clave de servicio: se ejecuta desde una terminal o el CI, nunca desde la app.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { CLIENTES, EXPEDIENTES, FOTOS, clientePorClave, todosLosDocumentos } from "./datos.ts";
import { generarDocumento } from "./documentos.ts";
import { asegurarDespachoYUsuarios } from "./usuarios.ts";
import { sembrarAgenda } from "./agenda.ts";
import { rutaDocumento } from "../../src/lib/documentos/rutas.ts";

export { rutaDocumento };

export const BUCKET_DOCUMENTOS = "documentos";
const CARPETA_FOTOS = new URL("./fotos/", import.meta.url);

/** UUID determinista (formato v5) a partir de una clave del seed. */
export function idSemilla(clave: string): string {
  const h = createHash("sha1").update(`toga-seed:${clave}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h.slice(16, 18), 16) & 0x3f) | 0x80).toString(16)}${h.slice(18, 20)}-${h.slice(20, 32)}`;
}


async function idsExistentes(admin: SupabaseClient, tabla: string, ids: string[]): Promise<Set<string>> {
  const { data, error } = await admin.from(tabla).select("id").in("id", ids);
  if (error) throw error;
  return new Set((data ?? []).map((f: { id: string }) => f.id));
}

async function insertarFaltan(admin: SupabaseClient, tabla: string, filas: Array<{ id: string }>) {
  if (filas.length === 0) return 0;
  const existentes = await idsExistentes(admin, tabla, filas.map((f) => f.id));
  const nuevas = filas.filter((f) => !existentes.has(f.id));
  // Una a una y en orden: los expedientes reciben su número correlativo según la fecha de apertura.
  for (const fila of nuevas) {
    const { error } = await admin.from(tabla).insert(fila);
    if (error) throw new Error(`${tabla}: ${error.message}`);
  }
  return nuevas.length;
}

async function asegurarBucket(admin: SupabaseClient) {
  const { data } = await admin.storage.getBucket(BUCKET_DOCUMENTOS);
  if (data) return;
  const { error } = await admin.storage.createBucket(BUCKET_DOCUMENTOS, { public: false, fileSizeLimit: "20MB" });
  if (error && !/exists/i.test(error.message)) throw error;
}

async function subir(admin: SupabaseClient, ruta: string, bytes: Uint8Array, mime: string) {
  const { error } = await admin.storage.from(BUCKET_DOCUMENTOS).upload(ruta, bytes, { contentType: mime, upsert: true });
  if (error) throw new Error(`almacenamiento ${ruta}: ${error.message}`);
}

export async function ejecutarSeed(admin: SupabaseClient, opciones: { silencioso?: boolean } = {}) {
  const log = (m: string) => {
    if (!opciones.silencioso) console.log(m);
  };
  const { despachoId, usuarios } = await asegurarDespachoYUsuarios(admin);
  const autor = (r: "socia" | "abogado") => usuarios[r];
  await asegurarBucket(admin);

  const clientes = CLIENTES.map((c) => ({
    id: idSemilla(`cliente:${c.clave}`),
    despacho_id: despachoId,
    tipo: c.tipo,
    nombre: c.nombre,
    documento_identidad: c.documento_identidad,
    email: c.email,
    telefono: c.telefono,
    direccion: c.direccion,
    notas: c.notas ?? null,
    created_by: usuarios.socia,
  }));
  log(`Clientes nuevos: ${await insertarFaltan(admin, "clientes", clientes)}`);

  const expedientes = [...EXPEDIENTES]
    .sort((a, b) => a.fecha_apertura.localeCompare(b.fecha_apertura))
    .map((e) => ({
      id: idSemilla(`expediente:${e.clave}`),
      despacho_id: despachoId,
      cliente_id: idSemilla(`cliente:${e.cliente}`),
      titulo: e.titulo,
      materia: e.materia,
      jurisdiccion: e.jurisdiccion,
      organo_judicial: e.organo_judicial ?? null,
      numero_autos: e.numero_autos ?? null,
      estado: e.estado,
      responsable_id: autor(e.responsable),
      confidencial: e.confidencial ?? false,
      memoria: e.memoria,
      created_at: `${e.fecha_apertura}T09:00:00+01:00`,
      created_by: autor(e.responsable),
    }));
  log(`Expedientes nuevos: ${await insertarFaltan(admin, "expedientes", expedientes)}`);

  const partes = EXPEDIENTES.flatMap((e) =>
    e.partes.map((p, i) => ({
      id: idSemilla(`parte:${e.clave}:${i}`),
      despacho_id: despachoId,
      expediente_id: idSemilla(`expediente:${e.clave}`),
      rol: p.rol,
      nombre: p.nombre,
      documento_identidad: p.documento_identidad ?? null,
      created_by: autor(e.responsable),
    })),
  );
  log(`Partes nuevas: ${await insertarFaltan(admin, "partes", partes)}`);

  const actuaciones = EXPEDIENTES.map((e) => ({
    id: idSemilla(`actuacion:${e.clave}:apertura`),
    despacho_id: despachoId,
    expediente_id: idSemilla(`expediente:${e.clave}`),
    fecha: `${e.fecha_apertura}T09:30:00+01:00`,
    tipo: "nota",
    texto: `Apertura del expediente. ${e.hechos}`,
    autor_id: autor(e.responsable),
    created_by: autor(e.responsable),
  }));
  log(`Anotaciones nuevas: ${await insertarFaltan(admin, "actuaciones", actuaciones)}`);

  // Documentos generados: se suben siempre (upsert) y se inserta la fila si falta.
  const documentos = todosLosDocumentos();
  const existentes = await idsExistentes(admin, "documentos", documentos.map((d) => idSemilla(`documento:${d.clave}`)));
  let nuevos = 0;
  for (const d of documentos) {
    const id = idSemilla(`documento:${d.clave}`);
    if (existentes.has(id)) continue;
    const generado = await generarDocumento(d);
    const ruta = rutaDocumento(despachoId, id, generado.nombreArchivo);
    await subir(admin, ruta, generado.bytes, generado.mime);
    const { error } = await admin.from("documentos").insert({
      id,
      despacho_id: despachoId,
      cliente_id: idSemilla(`cliente:${d.cliente.clave}`),
      expediente_id: idSemilla(`expediente:${d.expediente.clave}`),
      nombre: generado.nombreArchivo,
      mime: generado.mime,
      tamano: generado.bytes.byteLength,
      ruta,
      texto_extraido: generado.texto,
      created_at: `${d.fecha}T12:00:00+01:00`,
      created_by: autor(d.expediente.responsable),
    });
    if (error) throw new Error(`documentos: ${error.message}`);
    nuevos++;
  }
  log(`Documentos nuevos: ${nuevos}`);

  // Fotos hechas a mano (opcionales).
  for (const f of FOTOS) {
    const archivo = new URL(f.archivo, CARPETA_FOTOS);
    if (!existsSync(archivo)) {
      const aviso = `Aviso: falta la foto supabase/seed/fotos/${f.archivo}; se omite.`;
      // En GitHub Actions sale como aviso visible en el resumen del workflow, no como fallo.
      log(process.env.GITHUB_ACTIONS ? `::warning::${aviso}` : aviso);
      continue;
    }
    const id = idSemilla(`foto:${f.clave}`);
    if ((await idsExistentes(admin, "documentos", [id])).has(id)) continue;
    const bytes = new Uint8Array(readFileSync(archivo));
    const mime = f.archivo.endsWith(".heic") ? "image/heic" : "image/jpeg";
    const ruta = rutaDocumento(despachoId, id, f.archivo);
    await subir(admin, ruta, bytes, mime);
    const { error } = await admin.from("documentos").insert({
      id,
      despacho_id: despachoId,
      cliente_id: idSemilla(`cliente:${clientePorClave(f.cliente).clave}`),
      nombre: `${f.titulo}.${f.archivo.split(".").pop()}`,
      mime,
      tamano: bytes.byteLength,
      ruta,
      created_by: usuarios.socia,
    });
    if (error) throw new Error(`documentos (foto): ${error.message}`);
    log(`Foto añadida: ${f.archivo}`);
  }

  // Capa 3: festivos y agenda de demo (plazos, eventos y tareas).
  await sembrarAgenda(admin, despachoId, usuarios, idSemilla, insertarFaltan, log);

  return { despachoId, usuarios };
}

if (import.meta.main) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !servicio) {
    console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY (en .env.local).");
    process.exit(1);
  }
  const admin = createClient(url, servicio, { auth: { persistSession: false, autoRefreshToken: false } });
  ejecutarSeed(admin)
    .then(() => console.log("Seed completado."))
    .catch((e: unknown) => {
      console.error(e);
      process.exit(1);
    });
}
