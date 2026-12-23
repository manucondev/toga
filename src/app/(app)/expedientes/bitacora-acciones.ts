"use server";

import { revalidatePath } from "next/cache";
import { esquemaAnotacion } from "@/lib/esquemas/anotacion";
import { erroresDeCampo, mensajeErrorBaseDeDatos, type EstadoFormulario } from "@/lib/esquemas/formulario";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Anota una nota, llamada, reunión o escrito en la bitácora (CA-1.15). La RLS exige ver el expediente. */
export async function anotar(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const datos = esquemaAnotacion.safeParse(Object.fromEntries(formulario));
  if (!datos.success) return { errores: erroresDeCampo(datos.error) };
  const supabase = await crearClienteServidor();
  const { error } = await supabase.from("actuaciones").insert(datos.data);
  if (error) return { errores: { general: mensajeErrorBaseDeDatos(error, "la bitácora") } };
  revalidatePath(`/expedientes/${datos.data.expediente_id}`);
  return { errores: {}, ok: true };
}
