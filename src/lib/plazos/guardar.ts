import { revalidatePath } from "next/cache";
import { z } from "zod";
import { festivosDelDespacho } from "@/lib/datos/agenda";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { mensajeErrorBaseDeDatos } from "@/lib/esquemas/formulario";
import { calcularPlazo } from "@/lib/plazos/calcular";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/**
 * Guarda un plazo calculado en el servidor (nunca con el vencimiento que envía el navegador, CA-3.6), con la
 * sesión del usuario: la RLS solo deja a socio y abogado. Lo usan el formulario de plazos y la revisión de la
 * propuesta de la IA. No es una Server Action: solo se llama desde ellas, con los datos ya validados.
 */

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");
const opcional = (v: unknown) => (v === "" || v === null ? undefined : v);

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

export async function guardarPlazo(d: DatosPlazo): Promise<{ ok: true } | { ok: false; motivo: string }> {
  const supabase = await crearClienteServidor();
  const usuario = await obtenerUsuarioActual();
  const festivos = await festivosDelDespacho(supabase);
  const r = calcularPlazo({ jurisdiccion: d.jurisdiccion, variante: d.variante, fechaNotificacion: d.fecha_inicio, duracion: d.duracion, unidad: d.unidad, festivos });
  const { error } = await supabase.from("plazos").insert({
    expediente_id: d.expediente_id,
    documento_id: d.documento_id ?? null,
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
    responsable_id: usuario.id,
  });
  if (error) return { ok: false, motivo: mensajeErrorBaseDeDatos(error, "los plazos") };
  revalidatePath(`/expedientes/${d.expediente_id}`);
  if (d.documento_id) revalidatePath(`/documentos/${d.documento_id}`);
  revalidatePath("/");
  revalidatePath("/agenda");
  return { ok: true };
}

