import { Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { EtiquetaLectura } from "@/components/lectura/etiqueta-lectura";
import { SubirDocumento } from "@/components/subir-documento";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { obtenerFichaCliente } from "@/lib/datos/clientes";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { urgencia } from "@/lib/hoy/agrupar";
import { fechaLegible } from "@/lib/plazos/calcular";
import { cn } from "@/lib/utils";
import { ESTADOS_EXPEDIENTE, TIPOS_ACTUACION, TIPOS_CLIENTE, fechaCorta, puedeEditar } from "@/lib/vocabulario";

/**
 * Ficha del cliente (CA-1.1; capa 6): arriba lo que importa cuando llama (expedientes abiertos, próximo plazo y
 * última actividad); debajo, sus datos y sus documentos.
 */
export default async function FichaCliente({ params }: PageProps<"/clientes/[id]">) {
  const { id } = await params;
  const [{ cliente, expedientes, documentos, proximoPlazo, ultimaActuacion }, usuario] = await Promise.all([obtenerFichaCliente(id), obtenerUsuarioActual()]);
  const editor = puedeEditar(usuario.rol);
  const abiertos = expedientes.filter((e) => e.estado !== "cerrado");
  const cerrados = expedientes.filter((e) => e.estado === "cerrado");
  const u = proximoPlazo ? urgencia(proximoPlazo.vencimiento, hoyMadrid()) : null;

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-col gap-5 border-b pb-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-lapiz">{TIPOS_CLIENTE[cliente.tipo as keyof typeof TIPOS_CLIENTE]}</p>
            <h1 className="text-3xl leading-tight">{cliente.nombre}</h1>
          </div>
          {editor && (
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href={`/clientes/${cliente.id}/editar`}><Pencil aria-hidden />Editar</Link>
              </Button>
              <Button asChild>
                <Link href={`/expedientes/nuevo?cliente=${cliente.id}`}><Plus aria-hidden />Nuevo expediente</Link>
              </Button>
            </div>
          )}
        </div>

        <dl className="grid grid-cols-[minmax(0,1fr)] gap-3 text-sm sm:grid-cols-[repeat(3,minmax(0,1fr))]">
          <Resumen etiqueta="Expedientes abiertos">
            <span className="cifras font-heading text-2xl leading-none">{abiertos.length}</span>
            {cerrados.length > 0 && <span className="ml-2 text-lapiz">y {cerrados.length} cerrado{cerrados.length > 1 ? "s" : ""}</span>}
          </Resumen>
          <Resumen
            etiqueta="Próximo plazo"
            testid="proximo-plazo-cliente"
            className={cn(u === "vencido" && "border-burdeos bg-burdeos-suave", u === "hoy" && "border-burdeos", u === "semana" && "border-ambar/60 bg-ambar-suave")}
          >
            {proximoPlazo ? (
              <Link href={`/expedientes/${proximoPlazo.expediente_id}`} className="block hover:underline">
                <span className={cn("font-medium", (u === "vencido" || u === "hoy") && "text-burdeos", u === "semana" && "text-ambar")}>
                  {u === "vencido" ? "Vencido el " : "Vence el "}{fechaLegible(proximoPlazo.vencimiento)}
                </span>
                <span className="block truncate text-lapiz">{proximoPlazo.descripcion} · {proximoPlazo.expedientes?.numero}</span>
              </Link>
            ) : (
              <span className="text-lapiz">Ninguno pendiente</span>
            )}
          </Resumen>
          <Resumen etiqueta="Última actividad">
            {ultimaActuacion ? (
              <Link href={`/expedientes/${ultimaActuacion.expediente_id}`} className="block hover:underline">
                <span className="font-medium">{fechaCorta(ultimaActuacion.fecha)} · {TIPOS_ACTUACION[ultimaActuacion.tipo as keyof typeof TIPOS_ACTUACION] ?? ultimaActuacion.tipo}</span>
                <span className="block truncate text-lapiz">{ultimaActuacion.texto}</span>
              </Link>
            ) : (
              <span className="text-lapiz">Sin actuaciones</span>
            )}
          </Resumen>
        </dl>
      </header>

      <Bloque titulo={`Expedientes (${expedientes.length})`}>
        {expedientes.length === 0 ? (
          <p className="text-sm text-lapiz">Este cliente no tiene expedientes.</p>
        ) : (
          <ul className="divide-y rounded-md border bg-card text-sm">
            {[...abiertos, ...cerrados].map((e) => (
              <li key={e.id} className={cn("flex flex-wrap items-center gap-3 px-4 py-2.5", e.estado === "cerrado" && "text-lapiz")}>
                <Link href={`/expedientes/${e.id}`} className="font-medium hover:underline">
                  <span className="cifras font-mono text-xs text-lapiz">{e.numero}</span> · {e.titulo}
                </Link>
                <Badge variant="secondary" className="ml-auto">{ESTADOS_EXPEDIENTE[e.estado as keyof typeof ESTADOS_EXPEDIENTE]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Bloque>

      <Bloque titulo="Datos">
        <dl className="grid gap-x-6 gap-y-3 rounded-md border bg-card p-4 text-sm sm:grid-cols-2">
          <Dato etiqueta="DNI/NIE/CIF" valor={cliente.documento_identidad} cifras />
          <Dato etiqueta="Teléfono" valor={cliente.telefono} cifras />
          <Dato etiqueta="Email" valor={cliente.email} />
          <Dato etiqueta="Dirección" valor={cliente.direccion} />
          {cliente.notas && <Dato etiqueta="Notas" valor={cliente.notas} ancho />}
        </dl>
      </Bloque>

      <Bloque titulo={`Documentos (${documentos.length})`}>
        <div className="flex flex-col gap-4">
          {editor && <SubirDocumento clienteId={cliente.id} />}
          {documentos.length === 0 ? (
            <p className="text-sm text-lapiz">Este cliente no tiene documentos.</p>
          ) : (
            <ul className="divide-y rounded-md border bg-card text-sm">
              {documentos.map((d) => {
                const exp = d.expedientes as unknown as { numero: string } | null;
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                    <Link href={`/documentos/${d.id}`} className="font-medium hover:underline">{d.nombre}</Link>
                    <EtiquetaLectura estado={d.estado_lectura} />
                    <span className="cifras ml-auto text-lapiz">
                      {exp ? `${exp.numero} · ` : ""}
                      {fechaCorta(d.created_at)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Bloque>
    </section>
  );
}

function Resumen({ etiqueta, testid, className, children }: { etiqueta: string; testid?: string; className?: string; children: React.ReactNode }) {
  return (
    <div data-testid={testid} className={cn("min-w-0 rounded-md border bg-card px-3 py-2", className)}>
      <dt className="text-xs text-lapiz">{etiqueta}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl">{titulo}</h2>
      {children}
    </section>
  );
}

function Dato({ etiqueta, valor, ancho, cifras }: { etiqueta: string; valor: string | null; ancho?: boolean; cifras?: boolean }) {
  return (
    <div className={ancho ? "sm:col-span-2" : undefined}>
      <dt className="text-xs text-lapiz">{etiqueta}</dt>
      <dd className={cn("whitespace-pre-line", cifras && "cifras")}>{valor || "Sin indicar"}</dd>
    </div>
  );
}
