import Link from "next/link";
import { trozosConEnlaces } from "@/lib/ai/asistente/vista";

/** Respuesta del asistente: texto plano con enlaces solo a documentos y expedientes de Toga (CA-4.7). */
export function TextoConEnlaces({ texto }: { texto: string }) {
  return (
    <p className="whitespace-pre-line">
      {trozosConEnlaces(texto).map((t, i) =>
        t.tipo === "enlace" ? (
          <Link key={i} href={t.href} className="text-naranja hover:underline">{t.texto}</Link>
        ) : (
          <span key={i}>{t.texto.replace(/\*\*(.+?)\*\*/g, "$1")}</span>
        ),
      )}
    </p>
  );
}
