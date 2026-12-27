import Link from "next/link";
import { EtiquetaLectura } from "@/components/lectura/etiqueta-lectura";
import { FormularioAnotacion } from "@/components/bitacora/formulario-anotacion";
import { LineaTiempo } from "@/components/bitacora/linea-tiempo";
import { FormularioParte } from "./formulario-parte";
import { FormularioPlazo } from "@/components/plazos/formulario-plazo";
import { ListaPlazos } from "@/components/plazos/lista-plazos";
import { FormularioTarea, ListaTareas } from "@/components/tareas/tareas";
import { festivosDelDespacho, personasDelDespacho, plazosDeExpediente, tareasDeExpediente } from "@/lib/datos/agenda";
import type { Jurisdiccion } from "@/lib/plazos/calcular";
import { SubirDocumento } from "@/components/subir-documento";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { obtenerFichaExpediente } from "@/lib/datos/expedientes";
import { TIPOS_ESCRITO } from "@/lib/escritos/plantillas";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { ESTADOS_EXPEDIENTE, JURISDICCIONES, ROLES_PARTE, fechaCorta, puedeEditar } from "@/lib/vocabulario";

export default async function FichaExpediente({ params }: PageProps<"/expedientes/[id]">) {
  const { id } = await params;
  const [{ expediente: e, partes, documentos, actuaciones, cambios, nombres }, usuario, plazos, tareas, festivos, personas] = await Promise.all([
    obtenerFichaExpediente(id),
    obtenerUsuarioActual(),
    plazosDeExpediente(id),
    tareasDeExpediente(id),
    festivosDelDespacho(),
    personasDelDespacho(),
  ]);
  const cliente = e.clientes as unknown as { id: string; nombre: string } | null;
  const responsable = e.perfiles as unknown as { nombre: string } | null;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">{e.numero} · {e.titulo}</h1>
          <p className="text-sm text-muted-foreground">
            Cliente: {cliente ? <Link href={`/clientes/${cliente.id}`} className="underline">{cliente.nombre}</Link> : "—"}
          </p>
          <div className="flex gap-2">
            <Badge variant="secondary">{ESTADOS_EXPEDIENTE[e.estado as keyof typeof ESTADOS_EXPEDIENTE]}</Badge>
            {e.confidencial && <Badge variant="outline">Confidencial</Badge>}
          </div>
        </div>
        <div className="ml-auto flex gap-2">
          <Button asChild variant="outline">
            <Link href={`/asistente?expediente=${e.id}`}>Preguntar al asistente</Link>
          </Button>
          {puedeEditar(usuario.rol) && (
            <Button asChild variant="outline">
              <Link href={`/expedientes/${e.id}/editar`}>Editar</Link>
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="datos">
        <TabsList className="flex-wrap">
          <TabsTrigger value="datos">Datos</TabsTrigger>
          <TabsTrigger value="partes">Partes</TabsTrigger>
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
          <TabsTrigger value="escritos">Escritos</TabsTrigger>
          <TabsTrigger value="bitacora">Bitácora</TabsTrigger>
          <TabsTrigger value="plazos">Plazos</TabsTrigger>
          <TabsTrigger value="tareas">Tareas</TabsTrigger>
          <TabsTrigger value="memoria">Memoria</TabsTrigger>
        </TabsList>

        <TabsContent value="datos">
          <Card>
            <CardContent className="grid gap-3 pt-6 text-sm sm:grid-cols-2">
              <Dato etiqueta="Materia" valor={e.materia} />
              <Dato etiqueta="Jurisdicción" valor={JURISDICCIONES[e.jurisdiccion as keyof typeof JURISDICCIONES]} />
              <Dato etiqueta="Órgano judicial" valor={e.organo_judicial} />
              <Dato etiqueta="Nº de autos" valor={e.numero_autos} />
              <Dato etiqueta="Responsable" valor={responsable?.nombre ?? "Sin asignar"} />
              <Dato etiqueta="Abierto el" valor={fechaCorta(e.created_at)} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="partes" className="flex flex-col gap-4">
          {puedeEditar(usuario.rol) && <FormularioParte expedienteId={e.id} />}
          <Card>
            <CardContent className="pt-6">
              {partes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay partes registradas.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {partes.map((p) => (
                    <li key={p.id} className="flex flex-wrap gap-2 py-2">
                      <span className="font-medium">{p.nombre}</span>
                      <span className="text-muted-foreground">{ROLES_PARTE[p.rol as keyof typeof ROLES_PARTE]}</span>
                      {p.documento_identidad && <span className="ml-auto text-muted-foreground">{p.documento_identidad}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documentos" className="flex flex-col gap-4">
          {puedeEditar(usuario.rol) && cliente && <SubirDocumento clienteId={cliente.id} expedienteId={e.id} />}
          <Card>
            <CardContent className="pt-6">
              {documentos.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay documentos en este expediente.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {documentos.map((d) => (
                    <li key={d.id} className="flex flex-wrap gap-2 py-2">
                      <Link href={`/documentos/${d.id}`} className="font-medium hover:underline">{d.nombre}</Link>
                      <EtiquetaLectura estado={d.estado_lectura} />
                      <span className="ml-auto text-muted-foreground">{fechaCorta(d.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="escritos">
          <Card>
            <CardContent className="flex flex-col gap-3 pt-6 text-sm">
              <p className="text-muted-foreground">
                Borradores en Word con los datos de este expediente. Lo que falta sale entre corchetes y resaltado para que lo completes.
              </p>
              <ul className="flex flex-wrap gap-2">
                {Object.entries(TIPOS_ESCRITO).map(([tipo, nombre]) => (
                  <li key={tipo}>
                    <Button asChild variant="outline">
                      <a href={`/expedientes/${e.id}/escritos/${tipo}`} download>{nombre} (.docx)</a>
                    </Button>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bitacora" className="flex flex-col gap-4">
          <FormularioAnotacion expedienteId={e.id} />
          <Card>
            <CardContent className="pt-6">
              <LineaTiempo actuaciones={actuaciones} cambios={cambios} nombres={nombres} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="plazos" className="flex flex-col gap-4">
          {puedeEditar(usuario.rol) && <FormularioPlazo expedienteId={e.id} jurisdiccion={e.jurisdiccion as Jurisdiccion} festivos={festivos} />}
          <Card>
            <CardContent className="pt-6">
              <ListaPlazos plazos={plazos} puedeEditar={puedeEditar(usuario.rol)} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="tareas" className="flex flex-col gap-4">
          <FormularioTarea expedienteId={e.id} personas={personas} usuarioId={usuario.id} />
          <Card>
            <CardContent className="pt-6">
              <ListaTareas tareas={tareas} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="memoria">
          <Card>
            <CardContent className="flex flex-col gap-2 pt-6 text-sm">
              {e.memoria ? <p className="whitespace-pre-line">{e.memoria}</p> : <p className="text-muted-foreground">Sin memoria todavía.</p>}
              <p className="text-xs text-muted-foreground">El asistente puede proponerte una memoria nueva; solo se guarda si la confirmas.</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </section>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  return (
    <div>
      <p className="text-muted-foreground">{etiqueta}</p>
      <p>{valor || "—"}</p>
    </div>
  );
}
