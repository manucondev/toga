import { notFound } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Las URL firmadas duran poco: lo justo para ver o descargar el archivo (CA-1.7). */
const SEGUNDOS_URL_FIRMADA = 300;

/** Documento con URLs firmadas para verlo y descargarlo. Si el usuario no puede verlo, 404 (CA-1.7, CA-9.2). */
export async function obtenerDocumento(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await crearClienteServidor();
  const { data: documento } = await supabase
    .from("documentos")
    .select("id, nombre, mime, tamano, ruta, ruta_vista_previa, texto_extraido, created_at, updated_at, estado_lectura, error_lectura, extraccion, tipo_documental, clientes(id, nombre, documento_identidad, email, telefono, direccion), expedientes(id, numero, titulo, organo_judicial, numero_autos, jurisdiccion)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!documento) notFound();

  const almacen = supabase.storage.from("documentos");
  const [vista, descarga] = await Promise.all([
    almacen.createSignedUrl(documento.ruta_vista_previa ?? documento.ruta, SEGUNDOS_URL_FIRMADA),
    almacen.createSignedUrl(documento.ruta, SEGUNDOS_URL_FIRMADA, { download: documento.nombre }),
  ]);
  return {
    documento,
    urlVista: vista.data?.signedUrl ?? null,
    urlDescarga: descarga.data?.signedUrl ?? null,
  };
}
