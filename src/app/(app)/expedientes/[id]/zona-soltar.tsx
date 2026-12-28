"use client";

import { FileUp, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { subirArchivo, type ResultadoSubida } from "@/lib/documentos/subir-navegador";

type Estado = { tipo: "inactivo" } | { tipo: "subiendo"; nombre: string } | { tipo: "resultado"; r: ResultadoSubida };

const conArchivos = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

/**
 * Soltar un documento en cualquier parte de la ficha del expediente (capa 6). Sube el primer archivo con la misma
 * validación que el formulario y avisa abajo a la derecha. Solo se monta para quien puede subir.
 */
export function ZonaSoltar({ clienteId, expedienteId, numero, children }: { clienteId: string; expedienteId: string; numero: string; children: React.ReactNode }) {
  const [encima, setEncima] = useState(false);
  const [estado, setEstado] = useState<Estado>({ tipo: "inactivo" });
  const capas = useRef(0); // dragenter/dragleave saltan en cada hijo: se cuentan
  const router = useRouter();

  async function soltar(e: React.DragEvent) {
    if (!conArchivos(e)) return;
    e.preventDefault();
    capas.current = 0;
    setEncima(false);
    const archivo = e.dataTransfer.files[0];
    if (!archivo) return;
    setEstado({ tipo: "subiendo", nombre: archivo.name });
    const r = await subirArchivo(archivo, clienteId, expedienteId);
    setEstado({ tipo: "resultado", r });
    if (r.ok) router.refresh();
  }

  return (
    <div
      data-testid="zona-soltar"
      onDragEnter={(e) => {
        if (!conArchivos(e)) return;
        capas.current++;
        setEncima(true);
      }}
      onDragOver={(e) => conArchivos(e) && e.preventDefault()}
      onDragLeave={(e) => {
        if (!conArchivos(e)) return;
        capas.current = Math.max(0, capas.current - 1);
        if (capas.current === 0) setEncima(false);
      }}
      onDrop={soltar}
    >
      {children}
      {encima && (
        <div aria-hidden className="t-aviso pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-[22px] border-2 border-dashed border-naranja bg-background/90">
          <div className="flex flex-col items-center gap-2 text-center">
            <FileUp className="size-8 text-naranja" aria-hidden />
            <p className="text-2xl font-semibold tracking-[-0.02em]">Suelta el archivo para subirlo a {numero}</p>
            <p className="text-sm text-muted-foreground">PDF, Word, JPG, PNG o HEIC de hasta 20 MB. La IA lo leerá y te propondrá sus datos.</p>
          </div>
        </div>
      )}
      {estado.tipo !== "inactivo" && (
        <div role="status" className="t-aviso fixed right-4 bottom-4 z-40 flex max-w-sm items-start gap-3 rounded-2xl bg-tinta px-4 py-3 text-sm text-white shadow-[0_10px_30px_-12px_rgb(60_45_30/0.4)]">
          <p className="min-w-0 flex-1">
            {estado.tipo === "subiendo" ? (
              <span className="t-shimmer" data-text={`Subiendo ${estado.nombre}…`}>Subiendo {estado.nombre}…</span>
            ) : estado.r.ok ? (
              <>
                Documento subido: <Link href={`/documentos/${estado.r.id}`} className="text-naranja hover:underline">{estado.r.nombre}</Link>.{estado.r.aviso && <> {estado.r.aviso}</>}
              </>
            ) : (
              <span className="text-destructive">{estado.r.mensaje}</span>
            )}
          </p>
          {estado.tipo !== "subiendo" && (
            <button type="button" aria-label="Cerrar el aviso" onClick={() => setEstado({ tipo: "inactivo" })} className="text-muted-foreground hover:text-foreground">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
