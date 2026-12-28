import Link from "next/link";
import { EtiquetaLectura } from "@/components/lectura/etiqueta-lectura";
import { NumeroExpediente } from "@/components/numero-expediente";
import { SubirDocumento } from "@/components/subir-documento";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { obtenerFichaCliente } from "@/lib/datos/clientes";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { diasHasta, textoDias } from "@/lib/hoy/agrupar";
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
  const dias = proximoPlazo ? diasHasta(proximoPlazo.vencimiento, hoyMadrid()) : null;

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-col gap-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 sm:flex-1">
            <p className="text-sm text-muted-foreground">{TIPOS_CLIENTE[cliente.tipo as keyof typeof TIPOS_CLIENTE]}</p>
            <h1 className="text-[30px] leading-[1.15] text-balance">{cliente.nombre}</h1>
          </div>
          {editor && (
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href={`/clientes/${cliente.id}/editar`}>Editar</Link>
              </Button>
              <Button asChild>
                <Link href={`/expedientes/nuevo?cliente=${cliente.id}`}>Nuevo expediente</Link>
              </Button>
            </div>
          )}
        </div>

        <dl className="grid grid-cols-[minmax(0,1fr)] gap-2.5 text-sm sm:grid-cols-[repeat(3,minmax(0,1fr))]">
          <Resumen etiqueta="Expedientes abiertos">
            <span className="cifra-grande block text-[40px]">{abiertos.length}</span>
            <span className="mt-1 block text-[12.5px] text-muted-foreground">{cerrados.length > 0 ? `y ${cerrados.length} cerrado${cerrados.length > 1 ? "s" : ""}` : "Ninguno cerrado"}</span>
          </Resumen>
          <Resumen
            etiqueta="Próximo plazo"
            testid="proximo-plazo-cliente"
            negra
          >
            {proximoPlazo && dias !== null ? (
              <Link href={`/expedientes/${proximoPlazo.expediente_id}`} className="block">
                <span className={cn("block text-[15px] font-semibold", dias <= 0 ? "text-[#ff8a80]" : dias < 7 && "text-[#ffb35c]")}>
                  {textoDias(dias)}
                </span>
                <span className="mt-1 block truncate">{proximoPlazo.descripcion}</span>
                <span className="mt-1 flex justify-between gap-3 text-[12.5px] text-[#a9adb3]">
                  <span className="first-letter:uppercase">{fechaLegible(proximoPlazo.vencimiento)}</span>
                  {proximoPlazo.expedientes?.numero && <NumeroExpediente numero={proximoPlazo.expedientes.numero} className="text-[#a9adb3] [&>span]:text-white" />}
                </span>
              </Link>
            ) : (
              <span className="text-[15px] font-semibold">Ninguno pendiente</span>
            )}
          </Resumen>
          <Resumen etiqueta="Última actividad">
            {ultimaActuacion ? (
              <Link href={`/expedientes/${ultimaActuacion.expediente_id}`} className="block hover:text-naranja">
                <span className="block text-[15px] font-semibold">{TIPOS_ACTUACION[ultimaActuacion.tipo as keyof typeof TIPOS_ACTUACION] ?? ultimaActuacion.tipo}</span>
                <span className="mt-1 block truncate">{ultimaActuacion.texto}</span>
                <span className="cifras mt-1 block text-[12.5px] text-muted-foreground">{fechaCorta(ultimaActuacion.fecha)}</span>
              </Link>
            ) : (
              <span className="text-muted-foreground">Sin actuaciones</span>
            )}
          </Resumen>
        </dl>
      </header>

      <Bloque titulo={`Expedientes (${expedientes.length})`}>
        {expedientes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Este cliente no tiene expedientes.</p>
        ) : (
          <ul className="divide-y text-sm">
            {[...abiertos, ...cerrados].map((e) => (
              <li key={e.id} className={cn("flex flex-wrap items-center gap-3 py-2.5", e.estado === "cerrado" && "text-muted-foreground")}>
                <Link href={`/expedientes/${e.id}`} className="font-semibold hover:text-naranja">
                  <NumeroExpediente numero={e.numero} className="mr-1" /> · {e.titulo}
                </Link>
                <Badge variant="secondary" className="ml-auto">{ESTADOS_EXPEDIENTE[e.estado as keyof typeof ESTADOS_EXPEDIENTE]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Bloque>

      <Bloque titulo="Datos">
        <dl className="grid gap-x-7 gap-y-4 rounded-2xl bg-bloque px-5 py-[18px] text-sm sm:grid-cols-2">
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
            <p className="text-sm text-muted-foreground">Este cliente no tiene documentos.</p>
          ) : (
            <ul className="divide-y text-sm">
              {documentos.map((d) => {
                const exp = d.expedientes as unknown as { numero: string } | null;
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-2 py-2.5">
                    <Link href={`/documentos/${d.id}`} className="font-medium hover:text-naranja">{d.nombre}</Link>
                    <EtiquetaLectura estado={d.estado_lectura} />
                    <span className="cifras ml-auto text-muted-foreground">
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

function Resumen({ etiqueta, testid, negra, children }: { etiqueta: string; testid?: string; negra?: boolean; children: React.ReactNode }) {
  return (
    <div data-testid={testid} className={cn("min-w-0 rounded-2xl bg-bloque px-4 py-3.5", negra && "bg-tinta text-white")}>
      <dt className={cn("text-[12.5px] font-medium text-muted-foreground", negra && "text-[#a9adb3]")}>{etiqueta}</dt>
      <dd className="mt-2">{children}</dd>
    </div>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[17px]">{titulo}</h2>
      {children}
    </section>
  );
}

function Dato({ etiqueta, valor, ancho, cifras }: { etiqueta: string; valor: string | null; ancho?: boolean; cifras?: boolean }) {
  return (
    <div className={ancho ? "sm:col-span-2" : undefined}>
      <dt className="text-[12.5px] text-muted-foreground">{etiqueta}</dt>
      <dd className={cn("mt-0.5 font-medium whitespace-pre-line", cifras && "cifras")}>{valor || "Sin indicar"}</dd>
    </div>
  );
}
