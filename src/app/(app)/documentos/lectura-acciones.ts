"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { lanzarLectura } from "@/app/(app)/documentos/lanzar-lectura";
import { cerrarCoincidentesCon, resolverDatoCon, type ResultadoResolver } from "@/lib/ai/extraccion/resolver";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type ResultadoAccion = { ok: true } | { ok: false; motivo: string };

/** «Reintentar» de un documento en error (CA-2.1). La lectura misma decide si procede (solo desde error). */
export async function reintentarLectura(documentoId: string): Promise<ResultadoAccion> {
  const id = z.uuid().safeParse(documentoId);
  if (!id.success) return { ok: false, motivo: "Documento no válido." };
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();
  lanzarLectura(supabase, usuario.id, id.data);
  revalidatePath(`/documentos/${id.data}`);
  return { ok: true };
}

/** Acepta (con el valor propuesto o corregido) o descarta un dato de la propuesta de la IA (CA-2.5). */
export async function resolverDato(entrada: unknown): Promise<ResultadoResolver> {
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();
  const r = await resolverDatoCon(supabase, { id: usuario.id, nombre: usuario.nombre }, entrada);
  const id = z.object({ documentoId: z.uuid() }).safeParse(entrada);
  if (r.ok && id.success) revalidatePath(`/documentos/${id.data.documentoId}`);
  return r;
}

/** Cierra los datos que ya coinciden con la ficha cuando no queda nada más por revisar (M1). */
export async function cerrarCoincidentes(documentoId: string): Promise<ResultadoAccion> {
  const id = z.uuid().safeParse(documentoId);
  if (!id.success) return { ok: false, motivo: "Documento no válido." };
  await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();
  const estado = await cerrarCoincidentesCon(supabase, id.data);
  revalidatePath(`/documentos/${id.data}`);
  return estado === "revisado" ? { ok: true } : { ok: false, motivo: "No se ha podido marcar como revisado." };
}
