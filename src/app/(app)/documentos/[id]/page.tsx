import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EstadoLectura } from "@/components/lectura/estado-lectura";
import { PanelRevision } from "@/components/lectura/panel-revision";
import { limiteColgada, type PropuestaGuardada } from "@/lib/ai/extraccion/leer";
import { datosPendientes } from "@/lib/ai/extraccion/revision";
import { obtenerDocumento } from "@/lib/datos/documentos";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { AVISO_SIN_VISTA_PREVIA } from "@/lib/documentos/vista-previa";
import { fechaCorta, puedeEditar } from "@/lib/vocabulario";

function tamanoLegible(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default async function VerDocumento({ params }: PageProps<"/documentos/[id]">) {
  const { id } = await params;
  const [{ documento: d, urlVista, urlDescarga }, usuario] = await Promise.all([obtenerDocumento(id), obtenerUsuarioActual()]);
  const cliente = d.clientes as unknown as {
    id: string; nombre: string; documento_identidad: string | null; email: string | null; telefono: string | null; direccion: string | null;
  } | null;
  const expediente = d.expedientes as unknown as { id: string; numero: string; titulo: string; organo_judicial: string | null; numero_autos: string | null } | null;
  const propuesta = d.extraccion as PropuestaGuardada | null;
  const editor = puedeEditar(usuario.rol);
  const esImagen = d.mime.startsWith("image/");
  const sinVistaPrevia = d.mime === "image/heic" && !d.ruta_vista_previa;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold break-all">{d.nombre}</h1>
          <p className="text-sm text-muted-foreground">
            {cliente && <Link href={`/clientes/${cliente.id}`} className="underline">{cliente.nombre}</Link>}
            {expediente && (
              <> · <Link href={`/expedientes/${expediente.id}`} className="underline">{expediente.numero} · {expediente.titulo}</Link></>
            )}
            {" · "}{tamanoLegible(d.tamano)} · subido el {fechaCorta(d.created_at)}
          </p>
        </div>
        {urlDescarga && (
          <Button asChild variant="outline" className="ml-auto">
            <a href={urlDescarga}>Descargar</a>
          </Button>
        )}
      </div>

      <EstadoLectura
        documentoId={d.id}
        estado={d.estado_lectura}
        motivo={d.error_lectura}
        seudonimizado={propuesta?.seudonimizado ?? null}
        puedeEditar={editor}
        colgada={d.estado_lectura === "leyendo" && Date.parse(d.updated_at) < Date.parse(limiteColgada())}
      />

      {propuesta && (d.estado_lectura === "leido" || d.estado_lectura === "revisado") && (
        <PanelRevision
          documentoId={d.id}
          datos={propuesta.datos}
          revision={propuesta.revision ?? {}}
          pendientes={datosPendientes(propuesta.datos, expediente !== null)}
          puedeEditar={editor && d.estado_lectura === "leido"}
          actuales={{
            tipo_documental: d.tipo_documental,
            organo: expediente?.organo_judicial ?? null,
            numero_autos: expediente?.numero_autos ?? null,
            cliente: {
              nombre: cliente?.nombre ?? null,
              documento: cliente?.documento_identidad ?? null,
              email: cliente?.email ?? null,
              telefono: cliente?.telefono ?? null,
              direccion: cliente?.direccion ?? null,
            },
          }}
        />
      )}

      {sinVistaPrevia || !urlVista ? (
        <Alert>
          <AlertDescription>{sinVistaPrevia ? AVISO_SIN_VISTA_PREVIA : "No se ha podido preparar la vista previa. Puedes descargar el archivo."}</AlertDescription>
        </Alert>
      ) : esImagen ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL firmada de corta duración: no pasa por next/image
        <img src={urlVista} alt={`Vista previa de ${d.nombre}`} title={`Vista previa de ${d.nombre}`} className="max-h-[75vh] w-auto self-start rounded border" />
      ) : d.mime === "application/pdf" ? (
        <iframe src={urlVista} title={`Vista previa de ${d.nombre}`} className="h-[75vh] w-full rounded border" />
      ) : (
        <Alert>
          <AlertDescription>Los documentos de Word no tienen vista previa: descárgalo para abrirlo. Su texto aparece abajo.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Texto del documento</CardTitle>
        </CardHeader>
        <CardContent>
          {d.texto_extraido ? (
            <p className="max-h-96 overflow-y-auto whitespace-pre-line text-sm">{d.texto_extraido}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Este documento no tiene texto extraíble (es una imagen o un PDF escaneado). La IA lo lee a partir de la imagen, sin seudonimizar.
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
