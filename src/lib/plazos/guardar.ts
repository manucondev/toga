import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { festivosDelDespacho } from "@/lib/datos/agenda";
import { mensajeErrorBaseDeDatos } from "@/lib/esquemas/formulario";
import { calcularPlazo } from "@/lib/plazos/calcular";
import { VARIANTES } from "@/lib/plazos/variantes";

/**
 * Guarda un plazo calculado en el servidor (nunca con el vencimiento que envía el navegador, CA-3.6), con la
 * sesión del usuario: la RLS solo deja a socio y abogado. Lo usan el formulario de plazos y la revisión de la
 * propuesta de la IA. No es una Server Action: solo se llama desde ellas, con los datos ya validados.
 */

export const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");
export const opcional = (v: unknown) => (v === "" || v === null ? undefined : v);

export const esquemaPlazo = z.object({
  expediente_id: z.uuid(),
  documento_id: z.preprocess(opcional, z.uuid().optional()),
  descripcion: z.string().trim().min(1, "Describe el plazo").max(200),
  jurisdiccion: z.enum(["civil", "penal", "social", "contencioso", "administrativo"]),
  variante: z.preprocess(opcional, z.enum(["urgente", "instruccion", "derechos_fundamentales", "agosto_habil"]).optional()),
  fecha_inicio: fecha,
  duracion: z.coerce.number().int("Número entero").min(1, "Al menos 1").max(3650),
  unidad: z.enum(["dias", "meses", "anios"]),
  origen: z.enum(["usuario", "ia_confirmada"]).default("usuario"),
});


export type DatosPlazo = z.output<typeof esquemaPlazo>;

/**
 * `supabase` y `usuarioId`: la sesión de quien guarda (la RLS decide). `desdePropuesta`: lo llama la
 * confirmación de una propuesta del asistente (propuestas_ia), ya comprobada. Quien llama revalida las rutas.
 */
export async function guardarPlazo(
  supabase: SupabaseClient,
  usuarioId: string,
  d: DatosPlazo,
  opciones: { desdePropuesta?: boolean } = {},
): Promise<{ ok: true; documentoId: string | null } | { ok: false; motivo: string }> {
  if (d.variante && VARIANTES[d.jurisdiccion]?.valor !== d.variante) return { ok: false, motivo: "Esa regla especial no existe en esta jurisdicción." };
  // «Propuesto por la IA» solo si el documento es del expediente y su lectura detectó un plazo: el origen
  // no se toma del navegador sin comprobarlo. Sin ese origen, el plazo no se vincula a ningún documento.
  if (d.origen === "ia_confirmada" && !opciones.desdePropuesta) {
    if (!d.documento_id) return { ok: false, motivo: "Falta el documento del que sale el plazo." };
    const { data: doc } = await supabase
      .from("documentos")
      .select("id")
      .eq("id", d.documento_id)
      .eq("expediente_id", d.expediente_id)
      .not("extraccion->datos->>plazo", "is", null)
      .maybeSingle();
    if (!doc) return { ok: false, motivo: "Ese documento no tiene un plazo detectado en este expediente." };
  }
  const documentoId = d.origen === "ia_confirmada" && !opciones.desdePropuesta ? d.documento_id! : null;
  const festivos = await festivosDelDespacho(supabase);
  const r = calcularPlazo({ jurisdiccion: d.jurisdiccion, variante: d.variante, fechaNotificacion: d.fecha_inicio, duracion: d.duracion, unidad: d.unidad, festivos });
  const { error } = await supabase.from("plazos").insert({
    expediente_id: d.expediente_id,
    documento_id: documentoId,
    descripcion: d.descripcion,
    jurisdiccion: d.jurisdiccion,
    variante: d.variante ?? null,
    fecha_inicio: d.fecha_inicio,
    duracion: d.duracion,
    unidad: d.unidad,
    vencimiento: r.vencimiento,
    explicacion: r,
    estado: "confirmado",
    origen: d.origen,
    responsable_id: usuarioId,
  });
  if (error) return { ok: false, motivo: mensajeErrorBaseDeDatos(error, "los plazos") };
  return { ok: true, documentoId };
}

