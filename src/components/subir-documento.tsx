"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { subirArchivo } from "@/lib/documentos/subir-navegador";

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
    const r = await subirArchivo(archivo, clienteId, expedienteId);
    if (!r.ok) return setEstado({ tipo: "error", mensaje: r.mensaje });
    setEstado({ tipo: "hecho", id: r.id, nombre: r.nombre, aviso: r.aviso });
    if (entrada.current) entrada.current.value = "";
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-input p-4">
      <label htmlFor="archivo" className="text-sm font-medium">Subir documento</label>
      <input
        id="archivo"
        ref={entrada}
        type="file"
        accept=".pdf,.docx,.jpg,.jpeg,.png,.heic,.heif"
        className="text-sm"
        onChange={() => setEstado({ tipo: "inactivo" })}
      />
      <p className="text-xs text-muted-foreground">PDF, Word (DOCX), JPG, PNG o HEIC de hasta 20 MB.{expedienteId && " También puedes soltarlo en cualquier parte de la ficha."}</p>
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
            Documento subido: <Link href={`/documentos/${estado.id}`} className="text-naranja hover:underline">{estado.nombre}</Link>.
            {estado.aviso && <> {estado.aviso}</>}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
