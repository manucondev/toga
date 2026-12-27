import Link from "next/link";
import { EtiquetaLectura } from "@/components/lectura/etiqueta-lectura";
import { SubirDocumento } from "@/components/subir-documento";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { obtenerFichaCliente } from "@/lib/datos/clientes";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { ESTADOS_EXPEDIENTE, TIPOS_CLIENTE, fechaCorta, puedeEditar } from "@/lib/vocabulario";

export default async function FichaCliente({ params }: PageProps<"/clientes/[id]">) {
  const { id } = await params;
  const [{ cliente, expedientes, documentos }, usuario] = await Promise.all([obtenerFichaCliente(id), obtenerUsuarioActual()]);
  const editor = puedeEditar(usuario.rol);

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{TIPOS_CLIENTE[cliente.tipo as keyof typeof TIPOS_CLIENTE]}</p>
          <h1 className="text-2xl font-semibold">{cliente.nombre}</h1>
        </div>
        {editor && (
          <div className="ml-auto flex gap-2">
            <Button asChild variant="outline">
              <Link href={`/clientes/${cliente.id}/editar`}>Editar</Link>
            </Button>
            <Button asChild>
              <Link href={`/expedientes/nuevo?cliente=${cliente.id}`}>Nuevo expediente</Link>
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 text-sm sm:grid-cols-2">
          <Dato etiqueta="DNI/NIE/CIF" valor={cliente.documento_identidad} />
          <Dato etiqueta="Teléfono" valor={cliente.telefono} />
          <Dato etiqueta="Email" valor={cliente.email} />
          <Dato etiqueta="Dirección" valor={cliente.direccion} />
          {cliente.notas && <Dato etiqueta="Notas" valor={cliente.notas} ancho />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Expedientes ({expedientes.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {expedientes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Este cliente no tiene expedientes.</p>
          ) : (
            <ul className="divide-y">
              {expedientes.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 py-2">
                  <Link href={`/expedientes/${e.id}`} className="font-medium hover:underline">
                    {e.numero} · {e.titulo}
                  </Link>
                  <Badge variant="secondary" className="ml-auto">
                    {ESTADOS_EXPEDIENTE[e.estado as keyof typeof ESTADOS_EXPEDIENTE]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Documentos ({documentos.length})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {puedeEditar(usuario.rol) && <SubirDocumento clienteId={cliente.id} />}
          {documentos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Este cliente no tiene documentos.</p>
          ) : (
            <ul className="divide-y">
              {documentos.map((d) => {
                const exp = d.expedientes as unknown as { numero: string } | null;
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                    <Link href={`/documentos/${d.id}`} className="font-medium hover:underline">{d.nombre}</Link>
                    <EtiquetaLectura estado={d.estado_lectura} />
                    <span className="ml-auto text-muted-foreground">
                      {exp ? `${exp.numero} · ` : ""}
                      {fechaCorta(d.created_at)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function Dato({ etiqueta, valor, ancho }: { etiqueta: string; valor: string | null; ancho?: boolean }) {
  return (
    <div className={ancho ? "sm:col-span-2" : undefined}>
      <p className="text-muted-foreground">{etiqueta}</p>
      <p className="whitespace-pre-line">{valor || "—"}</p>
    </div>
  );
}
