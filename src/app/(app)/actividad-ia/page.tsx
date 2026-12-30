import { notFound } from "next/navigation";
import { NumeroExpediente } from "@/components/numero-expediente";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Fragment } from "react";
import { agruparPorDiaPasado, horaMadrid, hoyMadrid } from "@/lib/agenda/fechas";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const FUNCIONES = { lectura: "Lectura de documento", asistente: "Asistente", importacion: "Importación", mcp: "MCP" } as const;
/** Coste en dólares con coma decimal y hasta cuatro decimales: «0,0123 US$». */
const COSTE = new Intl.NumberFormat("es-ES", { style: "currency", currency: "USD", maximumFractionDigits: 4 });

/**
 * «Actividad de la IA» (CA-4.10): cada llamada a un modelo del despacho, para el socio. Misma tabla que Expedientes,
 * agrupada por día («Hoy», «Ayer», «20 de diciembre»): cada fila lleva solo la hora.
 */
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
        <p className="text-sm text-muted-foreground">Últimas {filas.length} llamadas a modelos de IA del despacho · coste estimado {COSTE.format(total)}.</p>
      </div>
      <Table data-testid="actividad-ia">
        <TableHeader>
          <TableRow>
            <TableHead>Hora</TableHead>
            <TableHead className="max-sm:hidden">Persona</TableHead>
            <TableHead>Función</TableHead>
            <TableHead>Expediente</TableHead>
            <TableHead className="max-sm:hidden">Modelo</TableHead>
            <TableHead className="text-right max-sm:hidden">Tokens</TableHead>
            <TableHead className="text-right">Coste</TableHead>
            <TableHead>Datos</TableHead>
            <TableHead>Resultado</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {agruparPorDiaPasado(filas, (f) => f.created_at, hoyMadrid()).map((g) => (
            <Fragment key={g.dia}>
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={9} className="pt-5 pb-1.5 text-[13px] font-semibold">{g.etiqueta}</TableCell>
              </TableRow>
          {g.filas.map((f) => (
            <TableRow key={f.id}>
              <TableCell className="cifras">{horaMadrid(f.created_at)}</TableCell>
              <TableCell className="max-sm:hidden">{f.perfiles?.nombre ?? "—"}</TableCell>
              <TableCell>{FUNCIONES[f.funcion]}</TableCell>
              <TableCell>{f.expedientes ? <NumeroExpediente numero={f.expedientes.numero} /> : "—"}</TableCell>
              <TableCell className="max-sm:hidden">{f.modelo}</TableCell>
              <TableCell className="text-right tabular-nums max-sm:hidden">{f.tokens_entrada} / {f.tokens_salida}</TableCell>
              <TableCell className="text-right tabular-nums">{COSTE.format(Number(f.coste_estimado))}</TableCell>
              <TableCell>{f.seudonimizado ? "Ocultos" : <Badge variant="outline">Sin ocultar</Badge>}</TableCell>
              <TableCell title={f.detalle ?? undefined}>{f.resultado === "ok" ? "Bien" : f.resultado === "rechazado" ? "Rechazada" : "Error"}</TableCell>
            </TableRow>
          ))}
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
