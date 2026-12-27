import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Ficha del cliente con sus expedientes y documentos (CA-1.1). La RLS filtra lo que el usuario no puede ver. */
export async function obtenerFichaCliente(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await crearClienteServidor();
  const { data: cliente } = await supabase
    .from("clientes")
    .select("id, tipo, nombre, documento_identidad, email, telefono, direccion, notas")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!cliente) notFound();
  const [{ data: expedientes }, { data: documentos }] = await Promise.all([
    supabase
      .from("expedientes")
      .select("id, numero, titulo, estado, jurisdiccion")
      .eq("cliente_id", id)
      .is("deleted_at", null)
      .order("numero", { ascending: false }),
    supabase
      .from("documentos")
      .select("id, nombre, created_at, expediente_id, estado_lectura, expedientes(numero)")
      .eq("cliente_id", id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false }),
  ]);
  return { cliente, expedientes: expedientes ?? [], documentos: documentos ?? [] };
}
