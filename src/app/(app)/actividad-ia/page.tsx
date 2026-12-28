import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const FUNCIONES = { lectura: "Lectura de documento", asistente: "Asistente", importacion: "Importación", mcp: "MCP" } as const;

/** «Actividad de la IA» (CA-4.10): cada llamada a un modelo del despacho, para el socio. */
export default async function ActividadIa() {
  const usuario = await obtenerUsuarioActual();
  if (usuario.rol !== "socio") notFound();
  const supabase = await crearClienteServidor();
  const { data } = await supabase
    .from("registro_ia")
    .select("id, created_at, funcion, modelo, tokens_entrada, tokens_salida, coste_estimado, seudonimizado, resultado, detalle, perfiles(nombre), expedientes(numero)")
    .order("created_at", { ascending: false })
    .limit(200);
  const filas = (data ?? []) as unknown as Array<{
    id: string; created_at: string; funcion: keyof typeof FUNCIONES; modelo: string; tokens_entrada: number; tokens_salida: number;
    coste_estimado: number; seudonimizado: boolean; resultado: string; detalle: string | null;
    perfiles: { nombre: string } | null; expedientes: { numero: string } | null;
  }>;
  const total = filas.reduce((a, f) => a + Number(f.coste_estimado), 0);
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-[30px] leading-[1.15]">Actividad de la IA</h1>
        <p className="text-sm text-muted-foreground">Últimas {filas.length} llamadas a modelos de IA del despacho · coste estimado {total.toFixed(4)} $.</p>
      </div>
      <Card>
        <CardContent className="overflow-x-auto pt-6">
          <table className="w-full text-sm" data-testid="actividad-ia">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1 pr-3">Fecha</th><th className="pr-3">Persona</th><th className="pr-3">Función</th><th className="pr-3">Expediente</th>
                <th className="pr-3">Modelo</th><th className="pr-3 text-right">Tokens</th><th className="pr-3 text-right">Coste</th><th className="pr-3">Datos</th><th>Resultado</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id} className="border-t align-top">
                  <td className="py-1 pr-3 whitespace-nowrap">{new Date(f.created_at).toLocaleString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="pr-3">{f.perfiles?.nombre ?? "—"}</td>
                  <td className="pr-3">{FUNCIONES[f.funcion]}</td>
                  <td className="pr-3">{f.expedientes?.numero ?? "—"}</td>
                  <td className="pr-3">{f.modelo}</td>
                  <td className="pr-3 text-right tabular-nums">{f.tokens_entrada} / {f.tokens_salida}</td>
                  <td className="pr-3 text-right tabular-nums">{Number(f.coste_estimado).toFixed(4)} $</td>
                  <td className="pr-3">{f.seudonimizado ? "Seudonimizados" : <Badge variant="outline">Sin seudonimizar</Badge>}</td>
                  <td title={f.detalle ?? undefined}>{f.resultado === "ok" ? "Bien" : f.resultado === "rechazado" ? "Rechazada" : "Error"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </section>
  );
}
