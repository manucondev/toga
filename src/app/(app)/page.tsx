import Link from "next/link";
import type { ReactNode } from "react";
import { ListaTareas } from "@/components/tareas/tareas";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { diaMadrid, horaMadrid, hoyMadrid, lunesDe, sumarDias } from "@/lib/agenda/fechas";
import { agendaEntre, documentosPorRevisar, misTareas, ultimosExpedientes } from "@/lib/datos/agenda";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { fechaLegible } from "@/lib/plazos/calcular";

/** Panel de inicio (CA-3.9): lo que hay que hacer hoy y esta semana. Sin gráficos de relleno. */
export default async function Panel() {
  const usuario = await obtenerUsuarioActual();
  const hoy = hoyMadrid();
  const lunes = lunesDe(hoy);
  const [proximos, semana, tareas, porRevisar, recientes] = await Promise.all([
    agendaEntre(hoy, sumarDias(hoy, 7)),
    agendaEntre(lunes, sumarDias(lunes, 6)),
    misTareas(usuario.id),
    documentosPorRevisar(),
    ultimosExpedientes(),
  ]);
  const vencidosHoy = proximos.plazos.filter((p) => p.vencimiento === hoy);
  const enSieteDias = proximos.plazos.filter((p) => p.vencimiento !== hoy);
  const senalamientos = semana.eventos.filter((e) => e.tipo === "senalamiento");

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Panel</h1>
        <p className="text-muted-foreground">{usuario.despacho} · {fechaLegible(hoy)}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Bloque titulo="Plazos que vencen hoy" vacio="Ningún plazo vence hoy." testid="plazos-hoy" destacado={vencidosHoy.length > 0}>
          {vencidosHoy.map((p) => (
            <li key={p.id}><Link href={`/expedientes/${p.expediente_id}`} className="hover:underline">{p.descripcion}</Link> <span className="text-muted-foreground">· {p.expedientes?.numero}</span></li>
          ))}
        </Bloque>
        <Bloque titulo="Plazos de los próximos 7 días" vacio="Sin vencimientos en los próximos 7 días." testid="plazos-7-dias">
          {enSieteDias.map((p) => (
            <li key={p.id} className="flex flex-wrap gap-x-2">
              <Link href={`/expedientes/${p.expediente_id}`} className="hover:underline">{p.descripcion}</Link>
              <span className="text-muted-foreground">· {p.expedientes?.numero}</span>
              <span className="ml-auto">{fechaLegible(p.vencimiento)}</span>
            </li>
          ))}
        </Bloque>
        <Bloque titulo="Señalamientos de la semana" vacio="Sin señalamientos esta semana." testid="senalamientos">
          {senalamientos.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-x-2">
              <span className="tabular-nums">{new Date(`${diaMadrid(e.inicio)}T12:00:00Z`).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", timeZone: "UTC" })} {horaMadrid(e.inicio)}</span>
              {e.expediente_id ? <Link href={`/expedientes/${e.expediente_id}`} className="hover:underline">{e.titulo}</Link> : e.titulo}
              {e.lugar && <span className="text-muted-foreground">· {e.lugar}</span>}
            </li>
          ))}
        </Bloque>
        <Card data-testid="mis-tareas">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Mis tareas</CardTitle>
            <Link href="/tareas" className="text-sm underline">Ver todas</Link>
          </CardHeader>
          <CardContent>
            <ListaTareas tareas={tareas.slice(0, 6)} conExpediente />
          </CardContent>
        </Card>
        <Bloque titulo="Documentos leídos pendientes de revisar" vacio="Nada pendiente de revisar." testid="por-revisar">
          {porRevisar.map((d) => (
            <li key={d.id} className="flex flex-wrap gap-x-2">
              <Link href={`/documentos/${d.id}`} className="hover:underline">{d.nombre}</Link>
              {d.expedientes && <span className="text-muted-foreground">· {d.expedientes.numero}</span>}
              <Badge variant="outline" className="ml-auto">Por revisar</Badge>
            </li>
          ))}
        </Bloque>
        <Bloque titulo="Últimos expedientes" vacio="Sin expedientes." testid="ultimos-expedientes">
          {recientes.map((e) => (
            <li key={e.id}><Link href={`/expedientes/${e.id}`} className="hover:underline">{e.numero} · {e.titulo}</Link></li>
          ))}
        </Bloque>
      </div>
    </section>
  );
}

function Bloque({ titulo, vacio, testid, destacado = false, children }: { titulo: string; vacio: string; testid: string; destacado?: boolean; children: ReactNode[] }) {
  return (
    <Card data-testid={testid} className={destacado ? "border-destructive" : undefined}>
      <CardHeader>
        <CardTitle className="text-base">{titulo}</CardTitle>
      </CardHeader>
      <CardContent className="text-sm">
        {children.length === 0 ? <p className="text-muted-foreground">{vacio}</p> : <ul className="flex flex-col gap-1">{children}</ul>}
      </CardContent>
    </Card>
  );
}
