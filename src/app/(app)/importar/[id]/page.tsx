import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonesImportacion, FormularioMapeo } from "@/components/importacion/formularios";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { limiteDiario } from "@/lib/ai/asistente/conversar";
import { PasosImportacion } from "@/components/importacion/pasos";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Mapeo } from "@/lib/ai/importacion/mapeo";
import { textoInforme, type Analisis } from "@/lib/importacion/informe";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Una importación: mapeo (CA-5.1), informe (CA-5.3, CA-5.4) y confirmación. */
const AVISOS: Record<string, string> = {
  limite: `Hoy ya has usado tus ${limiteDiario()} llamadas de IA, así que la IA no ha propuesto el mapeo. Asigna las columnas a mano.`,
  error: "La IA no ha podido proponer el mapeo ahora mismo. Asigna las columnas a mano.",
  rechazado: "La propuesta de la IA no era válida y se ha descartado. Asigna las columnas a mano.",
};

export default async function Importacion({ params, searchParams }: PageProps<"/importar/[id]">) {
  const { id } = await params;
  const { aviso } = await searchParams;
  if (!UUID.test(id)) notFound();
  const supabase = await crearClienteServidor();
  const { data: imp } = await supabase.from("importaciones").select("id, nombre_archivo, cabeceras, muestra, mapeo, estado, resultado").eq("id", id).maybeSingle();
  if (!imp) notFound();
  const analisis = imp.estado === "revisada" ? ((await supabase.rpc("importacion_analizar", { p_id: id })).data as Analisis | null) : null;
  const cabeceras = imp.cabeceras as string[];
  const muestra = imp.muestra as Array<Record<string, string>>;

  return (
    <section className="flex flex-col gap-4">
      <div>
        <Link href="/importar" className="text-sm text-muted-foreground underline">← Importaciones</Link>
        <h1 className="text-[30px] leading-[1.15]">{imp.nombre_archivo}</h1>
        {imp.estado !== "descartada" && <PasosImportacion actual={imp.estado === "subida" ? 2 : imp.estado === "revisada" ? 3 : 4} />}
      </div>

      {imp.estado === "importada" && (
        <Card>
          <CardContent className="pt-6 text-sm" data-testid="resultado-importacion">
            Importada: {imp.resultado?.clientes_creados} clientes nuevos y {imp.resultado?.expedientes_creados} expedientes.{" "}
            <Link href="/expedientes" className="text-naranja hover:underline">Ver expedientes</Link>
          </CardContent>
        </Card>
      )}
      {imp.estado === "descartada" && <p className="text-sm text-muted-foreground">Importación descartada.</p>}

      {(imp.estado === "subida" || imp.estado === "revisada") && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">2. Columnas</CardTitle>
              <p className="text-sm text-muted-foreground">Propuesto por la IA con las cabeceras y una muestra enmascarada.</p>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="text-left text-muted-foreground">
                    <tr>{cabeceras.map((c) => <th key={c} className="pr-3">{c}</th>)}</tr>
                  </thead>
                  <tbody>
                    {muestra.slice(0, 3).map((f, i) => (
                      <tr key={i} className="border-t">{cabeceras.map((c) => <td key={c} className="pr-3">{f[c]}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {imp.estado === "subida" && typeof aviso === "string" && AVISOS[aviso] && (
                <Alert data-testid="aviso-mapeo">
                  <AlertDescription>{AVISOS[aviso]}</AlertDescription>
                </Alert>
              )}
              <FormularioMapeo id={imp.id} cabeceras={cabeceras} mapeo={imp.mapeo as Mapeo} />
              {!analisis && <BotonesImportacion id={imp.id} puedeImportar={false} />}
            </CardContent>
          </Card>

          {analisis && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">3. Informe antes de importar</CardTitle>
                <p className="text-sm font-medium" data-testid="informe">{textoInforme(analisis.resumen)}</p>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <table className="w-full text-sm">
                  <thead className="text-left text-muted-foreground">
                    <tr><th className="pr-3">Fila</th><th className="pr-3">Asunto</th><th className="pr-3">Cliente</th><th>Qué pasará</th></tr>
                  </thead>
                  <tbody>
                    {analisis.filas.map((f) => (
                      <tr key={f.fila} className="border-t align-top">
                        <td className="py-1 pr-3">{f.fila}</td>
                        <td className="pr-3">{f.expediente?.titulo ?? "—"}</td>
                        <td className="pr-3">{f.grupo !== undefined ? (analisis.grupos[f.grupo]?.existente_nombre ?? analisis.grupos[f.grupo]?.cliente.nombre) : "—"}</td>
                        <td>
                          {f.estado === "ok" && (f.duplicado ? <Badge variant="secondary">Se fusiona: {f.duplicado}</Badge> : "Se importa")}
                          {f.estado === "sin_cliente" && <Badge variant="outline">No se importa: {f.motivo}</Badge>}
                          {f.estado === "error" && <span className="text-destructive">No se importa: {f.errores?.map((e) => e.mensaje).join("; ")}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <BotonesImportacion id={imp.id} puedeImportar={analisis.resumen.clientes_nuevos + analisis.resumen.expedientes > 0} />
              </CardContent>
            </Card>
          )}
        </>
      )}
    </section>
  );
}
