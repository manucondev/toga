import { notFound } from "next/navigation";
import type { FiltrosExpedientes } from "@/lib/expedientes/filtros";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function listarExpedientes(filtros: FiltrosExpedientes) {
  const supabase = await crearClienteServidor();
  let consulta = supabase
    .from("expedientes")
    .select("id, numero, titulo, materia, jurisdiccion, estado, confidencial, clientes(id, nombre), perfiles!expedientes_responsable_id_fkey(nombre)")
    .is("deleted_at", null)
    .order("numero", { ascending: false });
  if (filtros.estado) consulta = consulta.eq("estado", filtros.estado);
  if (filtros.materia) consulta = consulta.eq("materia", filtros.materia);
  if (filtros.jurisdiccion) consulta = consulta.eq("jurisdiccion", filtros.jurisdiccion);
  if (filtros.responsable) consulta = consulta.eq("responsable_id", filtros.responsable);
  const { data } = await consulta;
  return data ?? [];
}

/** Valores para los desplegables de filtros y formularios. */
export async function opcionesExpedientes() {
  const supabase = await crearClienteServidor();
  const [{ data: materias }, { data: responsables }, { data: clientes }] = await Promise.all([
    supabase.from("expedientes").select("materia").is("deleted_at", null),
    supabase.from("perfiles").select("id, nombre, rol").in("rol", ["socio", "abogado"]).order("nombre"),
    supabase.from("clientes").select("id, nombre").is("deleted_at", null).order("nombre"),
  ]);
  return {
    materias: [...new Set((materias ?? []).map((m) => m.materia))].sort((a, b) => a.localeCompare(b, "es")),
    responsables: responsables ?? [],
    clientes: clientes ?? [],
  };
}

/** Ficha del expediente con partes, documentos y bitácora (CA-1.4). */
export async function obtenerFichaExpediente(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await crearClienteServidor();
  const { data: expediente } = await supabase
    .from("expedientes")
    .select("*, clientes(id, nombre), perfiles!expedientes_responsable_id_fkey(nombre)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!expediente) notFound();
  const [{ data: partes }, { data: documentos }, { data: actuaciones }] = await Promise.all([
    supabase.from("partes").select("id, rol, nombre, documento_identidad").eq("expediente_id", id).is("deleted_at", null).order("created_at"),
    supabase.from("documentos").select("id, nombre, mime, tamano, created_at").eq("expediente_id", id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase
      .from("actuaciones")
      .select("id, fecha, tipo, texto, origen, perfiles!actuaciones_autor_id_fkey(nombre)")
      .eq("expediente_id", id)
      .is("deleted_at", null)
      .order("fecha", { ascending: false }),
  ]);
  return { expediente, partes: partes ?? [], documentos: documentos ?? [], actuaciones: actuaciones ?? [] };
}
