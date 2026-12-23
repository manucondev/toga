import { describe, expect, it } from "vitest";
import { ejecutarSeed } from "../../supabase/seed/seed";
import { EXPEDIENTES, CLIENTES, todosLosDocumentos } from "../../supabase/seed/datos";
import { clienteAdmin } from "./entorno";

async function recuentos(despachoId: string) {
  const admin = clienteAdmin();
  const contar = async (tabla: string) => {
    const { count, error } = await admin.from(tabla).select("id", { count: "exact", head: true }).eq("despacho_id", despachoId);
    if (error) throw error;
    return count;
  };
  return {
    clientes: await contar("clientes"),
    expedientes: await contar("expedientes"),
    partes: await contar("partes"),
    documentos: await contar("documentos"),
    perfiles: await contar("perfiles"),
  };
}

describe("seed_idempotente", () => {
  it("ejecutarlo dos veces deja los mismos recuentos", { timeout: 120_000 }, async () => {
    const primera = await ejecutarSeed(clienteAdmin(), { silencioso: true });
    const tras1 = await recuentos(primera.despachoId);
    const segunda = await ejecutarSeed(clienteAdmin(), { silencioso: true });
    const tras2 = await recuentos(segunda.despachoId);

    expect(segunda.despachoId).toBe(primera.despachoId);
    expect(tras2).toEqual(tras1);
    expect(tras1.clientes).toBe(CLIENTES.length);
    expect(tras1.expedientes).toBe(EXPEDIENTES.length);
    expect(tras1.documentos).toBeGreaterThanOrEqual(todosLosDocumentos().length);
    expect(tras1.perfiles).toBe(3);
  });

  it("los documentos están en el almacenamiento y tienen su texto", { timeout: 60_000 }, async () => {
    const admin = clienteAdmin();
    const { data: doc, error } = await admin
      .from("documentos")
      .select("ruta, texto_extraido, mime")
      .eq("nombre", "Demanda de divorcio contencioso.docx")
      .single();
    if (error) throw error;
    expect(doc.texto_extraido).toContain("María del Carmen García López");
    const descarga = await admin.storage.from("documentos").download(doc.ruta);
    expect(descarga.error).toBeNull();
    expect(descarga.data!.size).toBeGreaterThan(1000);
  });
});
