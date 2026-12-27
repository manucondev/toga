"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { limiteDiario } from "@/lib/ai/asistente/conversar";
import { entidadesConocidas, limitePorMinuto, llamadasHoy, llamadasUltimoMinuto } from "@/lib/ai/asistente/servidor";
import { CAMPOS_IMPORTACION, PROMPT_MAPEO, esquemaMapeo, muestraSegura, sanearMapeo, type Mapeo } from "@/lib/ai/importacion/mapeo";
import { elegirProveedor } from "@/lib/ai/proveedor";
import { registrarLlamada } from "@/lib/ai/registro";
import { ErrorNormalizacion, leerCabeceras, normalizarFilas } from "@/lib/importacion/normalizar";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { puedeEditar } from "@/lib/vocabulario";

/**
 * Importación desde otro programa (CA-5.1 a CA-5.4). Todo con la sesión del usuario (RLS): solo socio o abogado.
 * 1) subir: se leen cabeceras y muestra (Python) y la IA propone el mapeo; 2) revisar: el usuario corrige el
 * mapeo y Python normaliza y valida cada fila; 3) importar: SQL detecta duplicados y lo aplica en una transacción.
 */

const MAX_BYTES = 900 * 1024; // las Server Actions admiten 1 MB por petición

/**
 * Dónde está la función de Python de este despliegue. Sale de las variables de Vercel, nunca de las cabeceras de
 * la petición: un Host falsificado haría que el servidor enviara el archivo y la clave a otro dominio.
 */
function origen(): string {
  const dominio = process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
  return `https://${dominio}`;
}

export type EstadoSubida = { error?: string };

/** Por qué la IA no ha propuesto el mapeo (se enseña en la página de la importación). */
export type AvisoMapeo = "limite" | "error" | "rechazado";

export async function subirImportacion(_previo: EstadoSubida, formulario: FormData): Promise<EstadoSubida> {
  const usuario = await obtenerUsuarioActual();
  if (!puedeEditar(usuario.rol)) return { error: "Solo un socio o un abogado puede importar." };
  const archivo = formulario.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) return { error: "Elige un archivo CSV o Excel (.xlsx)." };
  if (!/\.(csv|xlsx)$/i.test(archivo.name)) return { error: "El archivo debe ser CSV o Excel (.xlsx)." };
  if (archivo.size > MAX_BYTES) return { error: "El archivo es demasiado grande (máximo 900 KB). Divídelo en partes." };

  const supabase = await crearClienteServidor();
  // Límite de ráfagas de las rutas de IA (CA-9.5), como en el asistente.
  if ((await llamadasUltimoMinuto(supabase, usuario.id)) >= limitePorMinuto()) {
    return { error: "Vas muy deprisa: espera un minuto antes de subir otro archivo." };
  }
  const contenido = Buffer.from(await archivo.arrayBuffer());
  let cabeceras;
  try {
    cabeceras = await leerCabeceras(origen(), archivo.name, contenido);
  } catch (e) {
    return { error: e instanceof ErrorNormalizacion ? e.message : "No se ha podido leer el archivo." };
  }
  if (cabeceras.total === 0) return { error: "El archivo no tiene filas." };

  // Propuesta de mapeo con IA (Haiku), con la muestra seudonimizada. Si no hay IA, se ha llegado al límite o la
  // respuesta no vale, el usuario hace el mapeo a mano, y la página le dice por qué (aviso).
  let mapeo: Mapeo = {};
  let aviso: AvisoMapeo | null = null;
  const proveedor = elegirProveedor();
  if ((await llamadasHoy(supabase, usuario.id, hoyMadrid())) >= limiteDiario()) {
    aviso = "limite";
  } else {
    const muestra = muestraSegura(cabeceras.muestra, await entidadesConocidas(supabase));
    try {
      const r = await proveedor.leer({
        sistema: PROMPT_MAPEO,
        contenido: { tipo: "texto", texto: JSON.stringify({ cabeceras: cabeceras.cabeceras, muestra }) },
        esquema: esquemaMapeo,
        nombreArchivo: `mapeo:${archivo.name}`,
      });
      const v = esquemaMapeo.safeParse(r.salida);
      mapeo = v.success ? sanearMapeo(v.data, cabeceras.cabeceras) : {};
      if (!v.success) aviso = "rechazado";
      await registrarLlamada(supabase, { usuarioId: usuario.id, expedienteId: null, documentoId: null, funcion: "importacion", modelo: r.modelo, tokensEntrada: r.tokensEntrada, tokensSalida: r.tokensSalida, seudonimizado: true, resultado: v.success ? "ok" : "rechazado" });
    } catch (e) {
      aviso = "error";
      await registrarLlamada(supabase, { usuarioId: usuario.id, expedienteId: null, documentoId: null, funcion: "importacion", modelo: proveedor.modelo, tokensEntrada: 0, tokensSalida: 0, seudonimizado: true, resultado: "error", detalle: e instanceof Error ? e.message : null });
    }
  }

  const { data, error } = await supabase
    .from("importaciones")
    .insert({ nombre_archivo: archivo.name.slice(0, 200), archivo: contenido.toString("base64"), cabeceras: cabeceras.cabeceras, muestra: cabeceras.muestra, mapeo })
    .select("id")
    .single();
  if (error || !data) return { error: "No se ha podido guardar la importación." };
  redirect(`/importar/${data.id}${aviso ? `?aviso=${aviso}` : ""}`);
}

export type EstadoMapeo = { error?: string };

/** Guarda el mapeo revisado y normaliza el archivo con él (Python): la importación queda «revisada». */
export async function revisarMapeo(id: string, _previo: EstadoMapeo, formulario: FormData): Promise<EstadoMapeo> {
  if (!z.uuid().safeParse(id).success) return { error: "Importación no válida." };
  const supabase = await crearClienteServidor();
  const { data: imp } = await supabase.from("importaciones").select("id, nombre_archivo, archivo, cabeceras, estado").eq("id", id).maybeSingle();
  if (!imp || !imp.archivo || !["subida", "revisada"].includes(imp.estado)) return { error: "Esta importación ya no se puede cambiar." };
  const propuesto: Record<string, string> = {};
  for (const campo of Object.keys(CAMPOS_IMPORTACION)) {
    const v = formulario.get(campo);
    if (typeof v === "string" && v) propuesto[campo] = v;
  }
  const mapeo = sanearMapeo(propuesto, imp.cabeceras as string[]);
  if (!mapeo.cliente_nombre && !mapeo.cliente_codigo) return { error: "Asigna al menos la columna del nombre del cliente." };
  let filas;
  try {
    filas = await normalizarFilas(origen(), imp.nombre_archivo, Buffer.from(imp.archivo, "base64"), mapeo);
  } catch (e) {
    return { error: e instanceof ErrorNormalizacion ? e.message : "No se ha podido normalizar el archivo." };
  }
  const { error } = await supabase.from("importaciones").update({ mapeo, filas, estado: "revisada" }).eq("id", id);
  if (error) return { error: "No se ha podido guardar el mapeo." };
  revalidatePath(`/importar/${id}`);
  return {};
}

export async function confirmarImportacion(id: string): Promise<{ ok: boolean; mensaje: string }> {
  if (!z.uuid().safeParse(id).success) return { ok: false, mensaje: "Importación no válida." };
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("importacion_aplicar", { p_id: id });
  if (error) {
    return { ok: false, mensaje: error.code === "42501" ? "No tienes permiso para importar." : error.code === "55000" ? "Esta importación ya se importó o no está revisada." : "No se ha importado nada: la base de datos rechazó una fila. Revisa el informe." };
  }
  revalidatePath("/importar");
  revalidatePath(`/importar/${id}`);
  revalidatePath("/clientes");
  revalidatePath("/expedientes");
  const r = data as { clientes_creados: number; expedientes_creados: number };
  return { ok: true, mensaje: `Importados ${r.clientes_creados} clientes nuevos y ${r.expedientes_creados} expedientes.` };
}

export async function descartarImportacion(id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) return;
  const supabase = await crearClienteServidor();
  await supabase.from("importaciones").update({ estado: "descartada", archivo: null, muestra: [] }).eq("id", id);
  revalidatePath("/importar");
  redirect("/importar");
}
