import Link from "next/link";
import { notFound } from "next/navigation";
import { FormularioSubida } from "@/components/importacion/formularios";
import { Card, CardContent } from "@/components/ui/card";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { puedeEditar } from "@/lib/vocabulario";

/** Una importación pide varias llamadas (Python y la IA): más margen que el de por defecto. */
export const maxDuration = 60;

const ESTADOS = { subida: "Por revisar el mapeo", revisada: "Lista para importar", importada: "Importada", descartada: "Descartada" } as const;

/** Importación desde otro programa (CA-5.1 a CA-5.5). Socio y abogado. */
export default async function Importar() {
  const usuario = await obtenerUsuarioActual();
  if (!puedeEditar(usuario.rol)) notFound();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("importaciones").select("id, nombre_archivo, estado, created_at").order("created_at", { ascending: false }).limit(20);
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-[30px] leading-[1.15]">Importar desde otro programa</h1>
        <p className="text-sm text-muted-foreground">
          Sube la exportación de clientes y asuntos de tu programa anterior. La IA propone qué columna va a cada campo (ve las cabeceras y una
          muestra enmascarada), tú lo revisas, Toga normaliza y valida cada fila, detecta duplicados y te enseña un informe antes de importar.
          Se importa todo lo válido de una vez, o nada. ¿Quieres probar? Descarga el{" "}
          <a href="/ejemplos/exportacion-otro-programa.csv" download className="text-naranja hover:underline">CSV de ejemplo</a>, que trae trampas a propósito.
        </p>
      </div>
      <FormularioSubida />
      {(data ?? []).length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <ul className="flex flex-col gap-1 text-sm">
              {(data ?? []).map((i) => (
                <li key={i.id}>
                  <Link href={`/importar/${i.id}`} className="text-naranja hover:underline">{i.nombre_archivo}</Link>{" "}
                  <span className="text-muted-foreground">· {ESTADOS[i.estado as keyof typeof ESTADOS]} · {new Date(i.created_at).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid" })}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
