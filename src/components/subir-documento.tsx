"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { prepararSubida, registrarDocumento } from "@/app/(app)/documentos/acciones";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { tipoDeContenidoParaSubir } from "@/lib/documentos/tipo-contenido";
import { crearClienteNavegador } from "@/lib/supabase/navegador";

type Estado = { tipo: "inactivo" } | { tipo: "subiendo" } | { tipo: "error"; mensaje: string } | { tipo: "hecho"; id: string; nombre: string; aviso?: string };

/** Subida de un documento a un cliente o a uno de sus expedientes (CA-1.6). */
export function SubirDocumento({ clienteId, expedienteId = null }: { clienteId: string; expedienteId?: string | null }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "inactivo" });
  const entrada = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function subir() {
    const archivo = entrada.current?.files?.[0];
    if (!archivo) return setEstado({ tipo: "error", mensaje: "Elige un archivo." });
    setEstado({ tipo: "subiendo" });
    const preparada = await prepararSubida({ nombre: archivo.name, tamano: archivo.size, clienteId, expedienteId });
    if (!preparada.ok) return setEstado({ tipo: "error", mensaje: preparada.motivo });

    const { error } = await crearClienteNavegador()
      .storage.from("documentos")
      .uploadToSignedUrl(preparada.ruta, preparada.token, archivo, { contentType: tipoDeContenidoParaSubir(archivo.name, archivo.type) });
    if (error) return setEstado({ tipo: "error", mensaje: "No se ha podido subir el archivo. Comprueba la conexión y vuelve a intentarlo." });

    const registrado = await registrarDocumento({ documentoId: preparada.documentoId, ruta: preparada.ruta, nombre: archivo.name, clienteId, expedienteId });
    if (!registrado.ok) return setEstado({ tipo: "error", mensaje: registrado.motivo });
    setEstado({ tipo: "hecho", id: registrado.documentoId, nombre: archivo.name, aviso: registrado.aviso });
    if (entrada.current) entrada.current.value = "";
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-dashed p-4">
      <label htmlFor="archivo" className="text-sm font-medium">Subir documento</label>
      <input
        id="archivo"
        ref={entrada}
        type="file"
        accept=".pdf,.docx,.jpg,.jpeg,.png,.heic,.heif"
        className="text-sm"
        onChange={() => setEstado({ tipo: "inactivo" })}
      />
      <p className="text-xs text-muted-foreground">PDF, Word (DOCX), JPG, PNG o HEIC de hasta 20 MB.</p>
      <div>
        <Button type="button" onClick={subir} disabled={estado.tipo === "subiendo"}>
          {estado.tipo === "subiendo" ? "Subiendo…" : "Subir"}
        </Button>
      </div>
      {estado.tipo === "error" && (
        <Alert variant="destructive">
          <AlertDescription>{estado.mensaje}</AlertDescription>
        </Alert>
      )}
      {estado.tipo === "hecho" && (
        <Alert>
          <AlertDescription>
            Documento subido: <Link href={`/documentos/${estado.id}`} className="underline">{estado.nombre}</Link>.
            {estado.aviso && <> {estado.aviso}</>}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
