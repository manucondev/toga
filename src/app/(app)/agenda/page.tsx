import Link from "next/link";
import { FormularioEvento } from "@/components/agenda/formulario-evento";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { agendaEntre, festivosDelDespacho } from "@/lib/datos/agenda";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { diaLargo, diaMadrid, esFechaValida, horaMadrid, hoyMadrid, lunesDe, mayusculaInicial, primeroDeMes, sumarDias, ultimoDeMes } from "@/lib/agenda/fechas";
import { SelectorAlcance } from "@/components/selector-alcance";
import { alcanceDe, esMio } from "@/lib/hoy/alcance";
import { puedeEditar } from "@/lib/vocabulario";

type Entrada = { clave: string; hora?: string; texto: string; tipo: "plazo" | "senalamiento" | "cita" | "tarea"; href?: string };

const ETIQUETA = { plazo: "Vence plazo", senalamiento: "Señalamiento", cita: "Cita", tarea: "Tarea" } as const;
const DIAS_SEMANA = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

/** Agenda del despacho (CA-3.7): vista semanal y mensual con vencimientos, señalamientos, citas y tareas. */
export default async function Agenda({ searchParams }: PageProps<"/agenda">) {
  const sp = await searchParams;
  const vista = sp.vista === "mes" ? "mes" : "semana";
  const hoy = hoyMadrid();
  const ref = typeof sp.fecha === "string" && esFechaValida(sp.fecha) ? sp.fecha : hoy;
  const desde = vista === "semana" ? lunesDe(ref) : lunesDe(primeroDeMes(ref));
  const hasta = vista === "semana" ? sumarDias(desde, 6) : sumarDias(lunesDe(ultimoDeMes(ref)), 6);
  const [usuario, todo, festivos] = await Promise.all([obtenerUsuarioActual(), agendaEntre(desde, hasta), festivosDelDespacho()]);
  // «Míos / Despacho» (B13), como en Hoy.
  const alcance = alcanceDe(usuario.rol, sp.ver);
  const mios = alcance === "mios";
  const plazos = mios ? todo.plazos.filter((p) => esMio({ responsableId: p.responsable_id, expedienteResponsableId: p.expedientes?.responsable_id }, usuario.id)) : todo.plazos;
  const eventos = mios ? todo.eventos.filter((e) => esMio({ expedienteResponsableId: e.expedientes?.responsable_id, creadoPor: e.created_by }, usuario.id)) : todo.eventos;
  const tareas = mios ? todo.tareas.filter((t) => t.responsable_id === usuario.id) : todo.tareas;
  const url = (q: { vista?: string; fecha?: string; ver?: string }) =>
    `/agenda?${new URLSearchParams({ vista: q.vista ?? vista, ...(q.fecha ? { fecha: q.fecha } : {}), ver: q.ver ?? alcance })}`;

  const porDia = new Map<string, Entrada[]>();
  const poner = (dia: string, e: Entrada) => porDia.set(dia, [...(porDia.get(dia) ?? []), e]);
  for (const p of plazos) poner(p.vencimiento, { clave: `p${p.id}`, tipo: "plazo", texto: `${p.descripcion}${p.expedientes ? ` · ${p.expedientes.numero}` : ""}`, href: `/expedientes/${p.expediente_id}` });
  for (const e of eventos) poner(diaMadrid(e.inicio), { clave: `e${e.id}`, tipo: e.tipo, hora: horaMadrid(e.inicio), texto: `${e.titulo}${e.lugar ? ` · ${e.lugar}` : ""}`, href: e.expediente_id ? `/expedientes/${e.expediente_id}` : undefined });
  for (const t of tareas) if (t.fecha_limite) poner(t.fecha_limite, { clave: `t${t.id}`, tipo: "tarea", texto: `${t.titulo} · ${t.perfiles?.nombre ?? ""}`, href: t.expediente_id ? `/expedientes/${t.expediente_id}` : undefined });
  const festivo = new Map(festivos.map((f) => [f.fecha, f.descripcion]));

  const dias: string[] = [];
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) dias.push(d);
  const anterior = vista === "semana" ? sumarDias(ref, -7) : sumarDias(primeroDeMes(ref), -1);
  const siguiente = vista === "semana" ? sumarDias(ref, 7) : sumarDias(ultimoDeMes(ref), 1);
  const titulo = vista === "semana"
    ? `Semana del ${fechaCortaDia(desde)} al ${fechaCortaDia(hasta)}`
    : mayusculaInicial(new Date(`${ref}T12:00:00Z`).toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" }));

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-[30px] leading-[1.15]">Agenda</h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SelectorAlcance alcance={alcance} href={(a) => url({ fecha: ref, ver: a })} />
          <Button asChild variant={vista === "semana" ? "default" : "outline"} size="sm" className={vista === "semana" ? "bg-tinta text-white hover:bg-tinta/90" : undefined}><Link href={url({ vista: "semana", fecha: ref })}>Semana</Link></Button>
          <Button asChild variant={vista === "mes" ? "default" : "outline"} size="sm" className={vista === "mes" ? "bg-tinta text-white hover:bg-tinta/90" : undefined}><Link href={url({ vista: "mes", fecha: ref })}>Mes</Link></Button>
          <Button asChild variant="outline" size="sm"><a href="/agenda/exportar" download>Exportar a calendario (.ics)</a></Button>
        </div>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <Button asChild variant="ghost" size="sm"><Link href={url({ fecha: anterior })} aria-label="Anterior">←</Link></Button>
        <span className="font-medium" data-testid="titulo-agenda">{titulo}</span>
        <Button asChild variant="ghost" size="sm"><Link href={url({ fecha: siguiente })} aria-label="Siguiente">→</Link></Button>
        {ref !== hoy && <Link href={url({})} className="font-medium text-naranja hover:underline">Hoy</Link>}
      </div>

      {vista === "semana" ? (
        <div className="flex flex-col gap-2">
          {dias.map((d) => (
            <Card key={d} className={d === hoy ? "bg-background ring-[1.5px] ring-white/40" : undefined}>
              <CardContent className="flex flex-col gap-1 py-3 text-sm">
                <p className="font-medium">
                  {diaLargo(d)}
                  {festivo.has(d) && <span className="ml-2 font-normal text-muted-foreground">· Festivo: {festivo.get(d)}</span>}
                </p>
                {(porDia.get(d) ?? []).length === 0 ? <p className="text-muted-foreground">Nada previsto.</p> : <ListaDia entradas={porDia.get(d)!} />}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl bg-border text-xs ring-1 ring-border">
          {DIAS_SEMANA.map((d) => <div key={d} className="bg-bloque p-1.5 text-center font-medium text-muted-foreground">{d}</div>)}
          {dias.map((d) => (
            <div key={d} className={`min-h-24 bg-background p-1 ${d.slice(0, 7) !== ref.slice(0, 7) ? "opacity-50" : ""} ${d === hoy ? "ring-[1.5px] ring-white/40 ring-inset" : ""}`}>
              <p className={festivo.has(d) ? "text-destructive" : "text-muted-foreground"} title={festivo.get(d)}>{Number(d.slice(8))}</p>
              <ListaDia entradas={porDia.get(d) ?? []} compacta />
            </div>
          ))}
        </div>
      )}

      {puedeEditar(usuario.rol) && (
        <div className="flex flex-col gap-2">
          <h2 className="text-[17px]">Añadir señalamiento o cita</h2>
          <FormularioEvento />
        </div>
      )}
    </section>
  );
}

function ListaDia({ entradas, compacta = false }: { entradas: Entrada[]; compacta?: boolean }) {
  const orden = [...entradas].sort((a, b) => (a.hora ?? "").localeCompare(b.hora ?? ""));
  return (
    <ul className="flex flex-col gap-1">
      {orden.map((e) => {
        const contenido = (
          <>
            {!compacta && <Badge variant={e.tipo === "plazo" ? "default" : "secondary"} className="mr-2">{ETIQUETA[e.tipo]}</Badge>}
            {e.hora && <span className="mr-1 tabular-nums">{e.hora}</span>}
            {compacta && e.tipo === "plazo" && <span className="font-semibold">Vence: </span>}
            {e.texto}
          </>
        );
        return (
          <li key={e.clave} className={compacta ? "truncate" : undefined} title={compacta ? `${ETIQUETA[e.tipo]}: ${e.texto}` : undefined} data-testid="entrada-agenda">
            {e.href ? <Link href={e.href} className="hover:text-naranja">{contenido}</Link> : contenido}
          </li>
        );
      })}
    </ul>
  );
}

function fechaCortaDia(d: string) {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
}
