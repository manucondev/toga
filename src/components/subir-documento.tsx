"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Paperclip } from "lucide-react";
import { useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { subirArchivo } from "@/lib/documentos/subir-navegador";

type Estado = { tipo: "inactivo" } | { tipo: "subiendo" } | { tipo: "error"; mensaje: string } | { tipo: "hecho"; id: string; nombre: string; aviso?: string };

/** Subida de un documento a un cliente o a uno de sus expedientes (CA-1.6). */
export function SubirDocumento({ clienteId, expedienteId = null }: { clienteId: string; expedienteId?: string | null }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "inactivo" });
  const [elegido, setElegido] = useState<string | null>(null);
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
    setElegido(null);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-input p-4">
      <p className="text-sm font-medium">Subir documento</p>
      {/* El control nativo («Choose File») queda oculto; el botón del sistema de diseño es su etiqueta (V-5). */}
      <input
        id="archivo"
        ref={entrada}
        type="file"
        aria-label="Subir documento"
        accept=".pdf,.docx,.jpg,.jpeg,.png,.heic,.heif"
        className="peer sr-only"
        onChange={(e) => {
          setElegido(e.target.files?.[0]?.name ?? null);
          setEstado({ tipo: "inactivo" });
        }}
      />
      <div className="flex flex-wrap items-center gap-3 rounded-lg peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50">
        <Button asChild variant="outline">
          <label htmlFor="archivo" className="cursor-pointer">
            <Paperclip aria-hidden />
            {elegido ? "Cambiar archivo" : "Elegir archivo"}
          </label>
        </Button>
        {elegido ? (
          <>
            <span className="min-w-0 truncate text-sm" title={elegido}>{elegido}</span>
            <Button type="button" onClick={subir} disabled={estado.tipo === "subiendo"}>
              {estado.tipo === "subiendo" ? "Subiendo…" : "Subir"}
            </Button>
          </>
        ) : (
          <span className="text-sm text-muted-foreground">Ningún archivo elegido</span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">PDF, Word (DOCX), JPG, PNG o HEIC de hasta 20 MB.{expedienteId && " También puedes soltarlo en cualquier parte de la ficha."}</p>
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
