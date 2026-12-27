"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { generarToken } from "@/lib/mcp/token";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Tokens personales del MCP (CA-5.8): se guarda solo el hash; el token se enseña una vez. */

export type EstadoToken = { token?: string; error?: string };

export async function crearToken(_previo: EstadoToken, formulario: FormData): Promise<EstadoToken> {
  const nombre = z.string().trim().min(1, "Ponle un nombre (por ejemplo, «Claude del portátil»).").max(80).safeParse(formulario.get("nombre"));
  if (!nombre.success) return { error: nombre.error.issues[0]?.message };
  const supabase = await crearClienteServidor();
  const { data: conv, error: e1 } = await supabase.from("conversaciones_ia").insert({ titulo: `Propuestas desde tu IA (${nombre.data})` }).select("id").single();
  if (e1 || !conv) return { error: "No se ha podido crear el token." };
  const { token, hash, prefijo } = generarToken();
  const { error } = await supabase.from("tokens_mcp").insert({ nombre: nombre.data, hash, prefijo, conversacion_id: conv.id });
  if (error) return { error: "No se ha podido crear el token." };
  revalidatePath("/conecta-tu-ia");
  return { token };
}

export async function revocarToken(id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) return;
  const supabase = await crearClienteServidor();
  await supabase.from("tokens_mcp").update({ revocado_at: new Date().toISOString() }).eq("id", id).is("revocado_at", null);
  revalidatePath("/conecta-tu-ia");
}
