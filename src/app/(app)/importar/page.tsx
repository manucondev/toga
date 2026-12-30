import Link from "next/link";
import { notFound } from "next/navigation";
import { FormularioSubida } from "@/components/importacion/formularios";
import { PasosImportacion } from "@/components/importacion/pasos";
import { Card, CardContent } from "@/components/ui/card";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { puedeEditar } from "@/lib/vocabulario";

/** Una importación pide varias llamadas (Python y la IA): más margen que el de por defecto. */
export const maxDuration = 60;

const ESTADOS = { subida: "Columnas por revisar", revisada: "Lista para importar", importada: "Importada", descartada: "Descartada" } as const;

/** Importación desde otro programa (CA-5.1 a CA-5.5). Socio y abogado. */
export default async function Importar() {
  const usuario = await obtenerUsuarioActual();
  if (!puedeEditar(usuario.rol)) notFound();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("importaciones").select("id, nombre_archivo, estado, created_at").order("created_at", { ascending: false }).limit(20);
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] leading-[1.15]">Importar desde otro programa</h1>
        <PasosImportacion actual={1} />
        <p className="text-sm text-muted-foreground">
          Para probar: <a href="/ejemplos/exportacion-otro-programa.csv" download className="text-naranja hover:underline">CSV de ejemplo</a>.
        </p>
      </div>
      <FormularioSubida />
      {(data ?? []).length > 0 && (
        <Card>
          <CardContent>
            <ul className="flex flex-col gap-1 text-sm">
              {(data ?? []).map((i) => (
                <li key={i.id}>
                  <Link href={`/importar/${i.id}`} className="text-naranja hover:underline">{i.nombre_archivo}</Link>{" "}
                  <span className="text-muted-foreground">{ESTADOS[i.estado as keyof typeof ESTADOS]}, {new Date(i.created_at).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid" })}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
