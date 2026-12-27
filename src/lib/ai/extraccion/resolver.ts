import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";
import { validarExtraccion } from "@/lib/ai/extraccion/esquema";
import type { PropuestaGuardada } from "@/lib/ai/extraccion/leer";
import { datosPendientes, validarResolucion, type ClaveDato, type ValorCliente, type ValorParte } from "@/lib/ai/extraccion/revision";
import { textoDecision, type Coincidencia } from "@/lib/conflictos/mensajes";
import { buscarCoincidencias, registrarDecision } from "@/lib/conflictos/servidor";
import { ROLES_PARTE, TIPOS_DOCUMENTALES } from "@/lib/vocabulario";

export type ResultadoResolver =
  | { ok: true; estado: "leido" | "revisado" }
  | { ok: false; motivo: string; conflictos?: Coincidencia[] };

type Usuario = { id: string; nombre: string };

type Documento = { id: string; nombre: string; estado_lectura: string; extraccion: unknown; expediente_id: string | null; cliente_id: string };

const ETIQUETAS: Record<string, string> = {
  tipo_documental: "tipo documental",
  organo: "órgano judicial",
  numero_autos: "número de autos",
  cliente_detectado: "datos del cliente",
};

/** Comprueba que una escritura ha cambiado una fila: con RLS, lo no permitido no da error, cambia 0 filas. */
function exigirFila(r: { data: unknown[] | null; error: { message: string } | null }, que: string) {
  if (r.error) throw new Error(`${que}: ${r.error.message}`);
  if (!r.data?.length) throw new Error(`${que}: sin permiso o no existe`);
}

/** Aplica el dato aceptado a su ficha y devuelve el texto para la bitácora. */
async function aplicar(supabase: SupabaseClient, doc: Documento, clave: ClaveDato, valor: unknown, usuario: Usuario, conflictos: Coincidencia[]): Promise<string> {
  if (clave === "tipo_documental") {
    const v = valor as keyof typeof TIPOS_DOCUMENTALES;
    exigirFila(await supabase.from("documentos").update({ tipo_documental: v }).eq("id", doc.id).select("id"), "Tipo documental");
    return TIPOS_DOCUMENTALES[v];
  }
  if (clave === "organo" || clave === "numero_autos") {
    const columna = clave === "organo" ? "organo_judicial" : "numero_autos";
    exigirFila(await supabase.from("expedientes").update({ [columna]: valor }).eq("id", doc.expediente_id!).select("id"), "Expediente");
    return String(valor);
  }
  if (clave === "cliente_detectado") {
    const c = valor as ValorCliente;
    const cambios = Object.fromEntries(
      Object.entries({ nombre: c.nombre, documento_identidad: c.documento, email: c.email, telefono: c.telefono, direccion: c.direccion }).filter(([, v]) => v !== null),
    );
    if (Object.keys(cambios).length > 0) {
      exigirFila(await supabase.from("clientes").update(cambios).eq("id", doc.cliente_id).select("id"), "Cliente");
    }
    return Object.values(cambios).join(", ");
  }
  const p = valor as ValorParte;
  const r = await supabase.from("partes").insert({ expediente_id: doc.expediente_id, rol: p.rol, nombre: p.nombre, documento_identidad: p.documento }).select("id");
  exigirFila(r, "Parte");
  const papel = ROLES_PARTE[p.rol].toLowerCase();
  if (conflictos.length > 0) {
    const texto = textoDecision({ persona: p.nombre, accion: `añadirlo como ${papel}`, autor: usuario.nombre, coincidencias: conflictos });
    await registrarDecision(supabase, [doc.expediente_id!], texto);
  }
  return `${p.nombre} (${papel})`;
}

/**
 * Acepta (con el valor propuesto o corregido) o descarta un dato de la propuesta de la IA (CA-2.5, CA-2.8,
 * CA-2.9), con la sesión del usuario. Orden: validar; si es una parte, conflicto de intereses (CA-1.14);
 * marcar el dato como resuelto (atómico, con la RLS de documentos: el becario se queda aquí); aplicar a la
 * ficha y anotar en la bitácora con origen `ia_confirmada`. Si aplicar falla, el dato vuelve a pendiente.
 */
export async function resolverDatoCon(supabase: SupabaseClient, usuario: Usuario, entrada: unknown): Promise<ResultadoResolver> {
  const id = z.object({ documentoId: z.uuid() }).safeParse(entrada);
  if (!id.success) return { ok: false, motivo: "Petición no válida." };
  const { data: doc } = await supabase
    .from("documentos")
    .select("id, nombre, estado_lectura, extraccion, expediente_id, cliente_id")
    .eq("id", id.data.documentoId)
    .maybeSingle<Documento>();
  if (!doc) return { ok: false, motivo: "El documento no existe." };
  if (doc.estado_lectura !== "leido") return { ok: false, motivo: "El documento no tiene datos pendientes de revisar." };

  // Lo guardado ya se validó al leer; se vuelve a validar por si la columna se tocó por otra vía.
  const guardada = doc.extraccion as PropuestaGuardada | null;
  const datos = validarExtraccion(guardada?.datos);
  if (!guardada || !datos.ok) return { ok: false, motivo: "La propuesta guardada no es válida." };
  const propuesta: PropuestaGuardada = { ...guardada, datos: datos.datos, revision: guardada.revision ?? {} };
  const conExpediente = doc.expediente_id !== null;

  const r = validarResolucion(entrada, propuesta, conExpediente);
  if (!r.ok) return r;

  let conflictos: Coincidencia[] = [];
  if (r.decision === "aceptar" && r.clave.startsWith("partes.")) {
    const p = r.valor as ValorParte;
    conflictos = await buscarCoincidencias(supabase, p.nombre, p.documento, doc.expediente_id);
    if (conflictos.length > 0 && !r.confirmar) {
      return { ok: false, motivo: "Posible conflicto de intereses: confírmalo para añadir la parte.", conflictos };
    }
  }

  const pendientes = datosPendientes(propuesta.datos, conExpediente);
  const marcar = (decision: "aceptado" | "descartado" | null) =>
    supabase.rpc("resolver_dato_ia", { p_documento: doc.id, p_clave: r.clave, p_decision: decision, p_pendientes: pendientes });
  const { data: estado, error } = await marcar(r.decision === "aceptar" ? "aceptado" : "descartado");
  if (error || !estado) return { ok: false, motivo: "No tienes permiso para revisar este documento, o el dato ya estaba resuelto." };

  if (r.decision === "aceptar") {
    try {
      const resumen = await aplicar(supabase, doc, r.clave, r.valor, usuario, conflictos);
      if (conExpediente) {
        const etiqueta = r.clave.startsWith("partes.") ? "parte" : ETIQUETAS[r.clave];
        const texto = `Dato aceptado de la lectura con IA de «${doc.nombre}»: ${etiqueta}: ${resumen}.`;
        const a = await supabase.from("actuaciones").insert({ expediente_id: doc.expediente_id, tipo: "sistema", origen: "ia_confirmada", texto }).select("id");
        exigirFila(a, "Bitácora");
      }
    } catch (e) {
      await marcar(null);
      return { ok: false, motivo: `No se ha podido aplicar el dato. ${e instanceof Error ? e.message : ""}`.trim() };
    }
  }
  return { ok: true, estado: estado as "leido" | "revisado" };
}
