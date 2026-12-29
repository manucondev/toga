import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";
import { validarExtraccion } from "@/lib/ai/extraccion/esquema";
import type { PropuestaGuardada } from "@/lib/ai/extraccion/leer";
import { datosQueCoinciden, validarResolucion, type ClaveDato, type ValorCliente, type ValorParte } from "@/lib/ai/extraccion/revision";
import { textoDecision, type Coincidencia } from "@/lib/conflictos/mensajes";
import { buscarCoincidencias } from "@/lib/conflictos/servidor";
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

/** Texto del dato aceptado para la bitácora. */
function resumenDato(clave: ClaveDato, valor: unknown): string {
  if (clave === "tipo_documental") return TIPOS_DOCUMENTALES[valor as keyof typeof TIPOS_DOCUMENTALES];
  if (clave === "organo" || clave === "numero_autos") return String(valor);
  if (clave === "cliente_detectado") return Object.values(valor as ValorCliente).filter((v) => v !== null).join(", ");
  const p = valor as ValorParte;
  return `${p.nombre} (${ROLES_PARTE[p.rol].toLowerCase()})`;
}

/**
 * Acepta (con el valor propuesto o corregido) o descarta un dato de la propuesta de la IA (CA-2.5, CA-2.8,
 * CA-2.9), con la sesión del usuario. Orden: validar; si es una parte, conflicto de intereses (CA-1.14);
 * después, en una sola transacción (función resolver_dato_ia, con la RLS: el becario se queda aquí), marcar el
 * dato, aplicarlo a su ficha y anotarlo en la bitácora con origen `ia_confirmada`. Si algo falla, no queda nada.
 */
export async function resolverDatoCon(supabase: SupabaseClient, usuario: Usuario, entrada: unknown): Promise<ResultadoResolver> {
  const id = z.object({ documentoId: z.uuid() }).safeParse(entrada);
  if (!id.success) return { ok: false, motivo: "Petición no válida." };
  const { data: doc } = await supabase
    .from("documentos")
    .select("id, nombre, estado_lectura, extraccion, expediente_id, cliente_id")
    .eq("id", id.data.documentoId)
    .is("deleted_at", null)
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

  // Una sola transacción en la base de datos: marcar, aplicar a la ficha y anotar en la bitácora, o nada.
  // Los datos pendientes los calcula la propia función a partir de la propuesta guardada (CA-9.3).
  const aceptar = r.decision === "aceptar";
  let actuacion: string | null = null;
  let conflicto: string | null = null;
  if (aceptar && conExpediente) {
    const etiqueta = r.clave.startsWith("partes.") ? "parte" : ETIQUETAS[r.clave];
    actuacion = `Dato aceptado de la lectura con IA de «${doc.nombre}»: ${etiqueta}: ${resumenDato(r.clave, r.valor)}.`;
    if (conflictos.length > 0) {
      const p = r.valor as ValorParte;
      const papel = ROLES_PARTE[p.rol].toLowerCase();
      conflicto = textoDecision({ persona: p.nombre, accion: `añadirlo como ${papel}`, autor: usuario.nombre, coincidencias: conflictos });
    }
  }
  const { data: estado, error } = await supabase.rpc("resolver_dato_ia", {
    p_documento: doc.id,
    p_clave: r.clave,
    p_decision: aceptar ? "aceptado" : "descartado",
    p_valor: aceptar ? r.valor : null,
    p_actuacion: actuacion,
    p_conflicto: conflicto,
  });
  if (error) return { ok: false, motivo: "No se ha podido aplicar el dato. Inténtalo de nuevo." };
  if (!estado) return { ok: false, motivo: "No tienes permiso para revisar este documento, o el dato ya estaba resuelto." };
  if (estado === "leido") return { ok: true, estado: await cerrarCoincidentesCon(supabase, doc.id) };
  return { ok: true, estado: estado as "leido" | "revisado" };
}

/**
 * Cierra los datos pendientes que ya coinciden con la ficha (M1): se marcan como descartados, que no escribe
 * nada en las fichas ni en la bitácora, para que el documento pueda pasar a «revisado» sin pedir un clic por un
 * dato que ya está. Devuelve el estado en que queda el documento.
 */
export async function cerrarCoincidentesCon(supabase: SupabaseClient, documentoId: string): Promise<"leido" | "revisado"> {
  const { data: doc } = await supabase
    .from("documentos")
    .select("id, estado_lectura, extraccion, tipo_documental, expediente_id, expedientes(organo_judicial, numero_autos), clientes(nombre, documento_identidad, email, telefono, direccion)")
    .eq("id", documentoId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!doc || doc.estado_lectura !== "leido") return doc?.estado_lectura === "revisado" ? "revisado" : "leido";
  const guardada = doc.extraccion as PropuestaGuardada | null;
  const datos = validarExtraccion(guardada?.datos);
  if (!guardada || !datos.ok) return "leido";
  const expediente = doc.expedientes as unknown as { organo_judicial: string | null; numero_autos: string | null } | null;
  const cliente = doc.clientes as unknown as { nombre: string | null; documento_identidad: string | null; email: string | null; telefono: string | null; direccion: string | null } | null;
  const coinciden = datosQueCoinciden(datos.datos, doc.expediente_id !== null, {
    tipo_documental: doc.tipo_documental,
    organo: expediente?.organo_judicial ?? null,
    numero_autos: expediente?.numero_autos ?? null,
    cliente: {
      nombre: cliente?.nombre ?? null,
      documento: cliente?.documento_identidad ?? null,
      email: cliente?.email ?? null,
      telefono: cliente?.telefono ?? null,
      direccion: cliente?.direccion ?? null,
    },
  }).filter((c) => !guardada.revision?.[c]);
  let estado: "leido" | "revisado" = "leido";
  for (const clave of coinciden) {
    const { data } = await supabase.rpc("resolver_dato_ia", { p_documento: documentoId, p_clave: clave, p_decision: "descartado", p_valor: null, p_actuacion: null, p_conflicto: null });
    if (data === "revisado") estado = "revisado";
  }
  return estado;
}
