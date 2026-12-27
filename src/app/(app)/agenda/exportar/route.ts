import { generarIcs, type EntradaIcs } from "@/lib/agenda/ics";
import { hoyMadrid, sumarDias } from "@/lib/agenda/fechas";
import { agendaEntre } from "@/lib/datos/agenda";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/**
 * Descarga de la agenda en .ics (CA-3.7): del último mes a los próximos seis, con la sesión del usuario (RLS:
 * solo lo que puede ver). Los plazos no cumplidos van como día completo.
 */
export async function GET() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return new Response("Inicia sesión para exportar la agenda.", { status: 401 });

  const hoy = hoyMadrid();
  const { plazos, eventos, tareas } = await agendaEntre(sumarDias(hoy, -30), sumarDias(hoy, 183));
  const entradas: EntradaIcs[] = [
    ...plazos.map((p): EntradaIcs => ({
      uid: `plazo-${p.id}`,
      tipo: "dia",
      fecha: p.vencimiento,
      resumen: `Vence plazo: ${p.descripcion}${p.expedientes ? ` (${p.expedientes.numero})` : ""}`,
      descripcion: p.explicacion?.pasos?.join("\n"),
    })),
    ...eventos.map((e): EntradaIcs => ({
      uid: `evento-${e.id}`,
      tipo: "hora",
      inicio: e.inicio,
      fin: e.fin,
      lugar: e.lugar,
      resumen: `${e.tipo === "senalamiento" ? "Señalamiento" : "Cita"}: ${e.titulo}${e.expedientes ? ` (${e.expedientes.numero})` : ""}`,
    })),
    ...tareas.filter((t) => t.fecha_limite).map((t): EntradaIcs => ({
      uid: `tarea-${t.id}`,
      tipo: "dia",
      fecha: t.fecha_limite!,
      resumen: `Tarea: ${t.titulo}`,
    })),
  ];
  return new Response(generarIcs(entradas), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="toga-agenda.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
