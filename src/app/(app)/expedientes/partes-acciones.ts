"use server";

import { revalidatePath } from "next/cache";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { textoDecision } from "@/lib/conflictos/mensajes";
import { buscarCoincidencias, registrarDecision, valoresDe } from "@/lib/conflictos/servidor";
import { esquemaParte } from "@/lib/esquemas/parte";
import { erroresDeCampo, mensajeErrorBaseDeDatos, type EstadoFormulario } from "@/lib/esquemas/formulario";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { ROLES_PARTE } from "@/lib/vocabulario";

/**
 * Añade una parte al expediente. Antes busca a la persona entre clientes y partes del despacho (CA-1.13); si
 * coincide, devuelve el aviso sin guardar. Con la confirmación, guarda y anota la decisión en la bitácora (CA-1.14).
 */
export async function anadirParte(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const datos = esquemaParte.safeParse(Object.fromEntries(formulario));
  if (!datos.success) return { errores: erroresDeCampo(datos.error) };
  const { expediente_id, rol, nombre } = datos.data;
  const documento = datos.data.documento_identidad ?? null;

  const supabase = await crearClienteServidor();
  const coincidencias = await buscarCoincidencias(supabase, nombre, documento, expediente_id);
  if (coincidencias.length > 0 && formulario.get("confirmar") !== "1") {
    return { errores: {}, conflictos: coincidencias, valores: valoresDe(formulario) };
  }

  const { error } = await supabase.from("partes").insert({ expediente_id, rol, nombre, documento_identidad: documento });
  if (error) return { errores: { general: mensajeErrorBaseDeDatos(error, "partes") } };

  if (coincidencias.length > 0) {
    const usuario = await obtenerUsuarioActual();
    const papel = ROLES_PARTE[rol].toLowerCase();
    const texto = textoDecision({ persona: nombre, accion: `añadirlo como ${papel}`, autor: usuario.nombre, coincidencias });
    await registrarDecision(supabase, [expediente_id], texto);
  }

  revalidatePath(`/expedientes/${expediente_id}`);
  return { errores: {}, ok: true };
}
