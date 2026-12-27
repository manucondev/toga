import { hoyMadrid } from "@/lib/agenda/fechas";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { esTipoEscrito, generarDocx, nombreArchivoEscrito, type DatosEscrito } from "@/lib/escritos/plantillas";

/**
 * Descarga de un escrito en Word relleno con los datos del expediente (CA-6.1). Con la sesión del usuario: RLS
 * decide si puede ver el expediente (un becario no obtiene uno confidencial). No guarda nada.
 */
export async function GET(_req: Request, ctx: RouteContext<"/expedientes/[id]/escritos/[tipo]">) {
  const { id, tipo } = await ctx.params;
  if (!esTipoEscrito(tipo) || !/^[0-9a-f-]{36}$/i.test(id)) return new Response("No encontrado.", { status: 404 });

  const supabase = await crearClienteServidor();
  const { data: sesion } = await supabase.auth.getClaims();
  const usuarioId = sesion?.claims?.sub;
  if (!usuarioId) return new Response("Inicia sesión para descargar el escrito.", { status: 401 });

  const { data: e } = await supabase
    .from("expedientes")
    .select(
      "numero, titulo, materia, jurisdiccion, organo_judicial, numero_autos, clientes(nombre, tipo, documento_identidad, direccion), responsable:perfiles!expedientes_responsable_id_fkey(nombre), despachos(nombre, ciudad)",
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!e) return new Response("No encontrado.", { status: 404 });

  const [{ data: contrario }, { data: senalamiento }, { data: yo }] = await Promise.all([
    supabase.from("partes").select("nombre").eq("expediente_id", id).eq("rol", "contrario").is("deleted_at", null).order("created_at").limit(1).maybeSingle(),
    supabase
      .from("eventos")
      .select("inicio, lugar")
      .eq("expediente_id", id)
      .eq("tipo", "senalamiento")
      .gte("inicio", new Date().toISOString())
      .is("deleted_at", null)
      .order("inicio")
      .limit(1)
      .maybeSingle(),
    supabase.from("perfiles").select("nombre").eq("id", usuarioId).maybeSingle(),
  ]);

  const cliente = e.clientes as unknown as DatosEscrito["cliente"];
  const despacho = e.despachos as unknown as DatosEscrito["despacho"];
  const responsable = e.responsable as unknown as { nombre: string } | null;
  const datos: DatosEscrito = {
    despacho,
    letrado: responsable?.nombre ?? yo?.nombre ?? "",
    cliente,
    expediente: {
      numero: e.numero,
      titulo: e.titulo,
      materia: e.materia,
      jurisdiccion: e.jurisdiccion as DatosEscrito["expediente"]["jurisdiccion"],
      organo_judicial: e.organo_judicial,
      numero_autos: e.numero_autos,
    },
    contrario: contrario?.nombre ?? null,
    senalamiento: senalamiento ?? null,
    fecha: hoyMadrid(),
  };

  const bytes = await generarDocx(tipo, datos);
  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${nombreArchivoEscrito(tipo, e.numero)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
