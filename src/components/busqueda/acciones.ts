"use server";

import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type ResultadoBusqueda = { tipo: "cliente" | "expediente" | "documento"; id: string; titulo: string; subtitulo: string };

const consulta = z.string().trim().min(2).max(200);

/** Búsqueda global (CA-1.9 a CA-1.12). La función SQL es security invoker: la RLS filtra los resultados. */
export async function buscarGlobal(q: string): Promise<ResultadoBusqueda[]> {
  const texto = consulta.safeParse(q);
  if (!texto.success) return [];
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.rpc("buscar", { q: texto.data, limite: 20 });
  if (error || !data) return [];
  return (data as ResultadoBusqueda[]).map(({ tipo, id, titulo, subtitulo }) => ({ tipo, id, titulo, subtitulo }));
}
