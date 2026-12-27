"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { lanzarLectura } from "@/app/(app)/documentos/lanzar-lectura";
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
