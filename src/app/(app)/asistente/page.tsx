import Link from "next/link";
import { Chat } from "@/components/asistente/chat";
import { TarjetaPropuesta } from "@/components/asistente/tarjeta-propuesta";
import { TextoConEnlaces } from "@/components/asistente/texto-con-enlaces";
import { Hilo } from "@/components/asistente/hilo";
import { HistorialLateral, HistorialMovil } from "@/components/asistente/historial";
import { leerDictado } from "@/lib/ai/asistente/dictado";
import { historial } from "@/lib/ai/asistente/historial";
import { vencimientoPropuesto, type ContextoPropuesta } from "@/lib/ai/asistente/texto-propuesta";
import { festivosDelDespacho } from "@/lib/datos/agenda";
import type { Propuesta } from "@/lib/ai/asistente/propuestas";
import { limiteDiario } from "@/lib/ai/asistente/conversar";
import { vistaConversacion } from "@/lib/ai/asistente/vista";
import type { MensajeChat } from "@/lib/ai/proveedor";
import { mapaVacio, restaurar, type Mapa } from "@/lib/ai/seudonimizar";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { Mic } from "lucide-react";

/** Una respuesta puede encadenar varias llamadas al modelo: más margen que el de por defecto. */
export const maxDuration = 120;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Asistente (CA-4.1): general, o con un expediente como contexto (?expediente=). */
export default async function Asistente({ searchParams }: PageProps<"/asistente">) {
  const sp = await searchParams;
  const conversacionId = typeof sp.c === "string" && UUID.test(sp.c) ? sp.c : null;
  const expedienteParam = typeof sp.expediente === "string" && UUID.test(sp.expediente) ? sp.expediente : null;
  const supabase = await crearClienteServidor();
  // Con ?expediente= (desde la ficha), la lista se queda con las conversaciones de ese expediente (B10).
  let consultaLista = supabase.from("conversaciones_ia").select("id, titulo, updated_at, expedientes(numero)").order("updated_at", { ascending: false }).limit(40);
  if (expedienteParam && !conversacionId) consultaLista = consultaLista.eq("expediente_id", expedienteParam);
  const [{ data: lista }, { data: conv }, { data: pendientes }] = await Promise.all([
    consultaLista,
    conversacionId
      ? supabase.from("conversaciones_ia").select("id, expediente_id, mensajes, mapa, expedientes(id, numero, titulo)").eq("id", conversacionId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("propuestas_ia").select("conversacion_id").eq("estado", "pendiente"),
  ]);
  const porConversacion = new Map<string, number>();
  for (const p of pendientes ?? []) porConversacion.set(p.conversacion_id, (porConversacion.get(p.conversacion_id) ?? 0) + 1);
  const filas = historial(lista ?? [], porConversacion);
  // ?pregunta= deja escrita una petición (por ejemplo, «Actualiza la memoria», desde la ficha). No se envía sola.
  const pregunta = typeof sp.pregunta === "string" ? sp.pregunta.slice(0, 300) : "";
  const expedienteId = conv?.expediente_id ?? expedienteParam;
  const { data: expediente } = expedienteId
    ? await supabase.from("expedientes").select("id, numero, titulo").eq("id", expedienteId).maybeSingle()
    : { data: null };

  const vista = conv ? vistaConversacion(conv.mensajes as MensajeChat[], conv.mapa as Mapa) : [];
  const { data: propuestas } = conv
    ? await supabase.from("propuestas_ia").select("id, conversacion_id, expediente_id, tipo, datos, estado, resultado").eq("conversacion_id", conv.id)
    : { data: [] };
  const mapa = (conv?.mapa as Mapa | undefined) ?? mapaVacio();
  // Se restauran aquí, en el servidor: el mapa de fichas no se envía al navegador.
  const porId = new Map(((propuestas ?? []) as Propuesta[]).map((p) => [p.id, restaurar(p, mapa)]));
  // Las propuestas que llegan por el MCP (tu propia IA) no tienen mensaje en el chat: se enseñan al final.
  const enElChat = new Set(vista.flatMap((e) => (e.tipo === "propuesta" ? [e.id] : [])));
  const sueltas = [...porId.values()].filter((p) => !enElChat.has(p.id));

  // Contexto de cada propuesta (B11): el expediente al que va y, si es un plazo, el vencimiento calculado.
  const idsExpediente = [...new Set([...porId.values()].map((p) => (p.datos.expediente_id as string | undefined) ?? p.expediente_id).filter((x): x is string => !!x))];
  const [{ data: destinos }, festivos] = await Promise.all([
    idsExpediente.length ? supabase.from("expedientes").select("id, numero, titulo").in("id", idsExpediente) : Promise.resolve({ data: [] }),
    [...porId.values()].some((p) => p.tipo === "plazo") ? festivosDelDespacho(supabase) : Promise.resolve([]),
  ]);
  const destino = new Map((destinos ?? []).map((x) => [x.id, { numero: x.numero, titulo: x.titulo }]));
  const contexto = (p: Propuesta): ContextoPropuesta => ({
    expediente: destino.get(((p.datos.expediente_id as string | undefined) ?? p.expediente_id) ?? "") ?? null,
    vencimiento: p.tipo === "plazo" ? vencimientoPropuesto(p.datos, festivos) : null,
  });

  const vacia = vista.length === 0 && sueltas.length === 0;
  const nueva = expediente ? `/asistente?expediente=${expediente.id}` : "/asistente";
  const filtro = expedienteParam && !conversacionId && expediente ? { numero: expediente.numero, todas: "/asistente" } : null;
  const historialProps = { filas, actual: conversacionId, nueva, filtro };

  // Como un chat: la lista de conversaciones a la izquierda; a la derecha el hilo, que se desplaza por dentro, y
  // la caja de pregunta fija abajo. La sección ocupa el alto del panel (sin la cabecera ni los márgenes).
  return (
    <section className="grid h-[calc(100dvh-6rem)] min-h-[28rem] grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
      <HistorialLateral {...historialProps} />

      <div className="flex min-h-0 flex-col">
        <div className="mx-auto flex w-full max-w-3xl flex-col pb-3">
          <div className="flex items-baseline gap-3">
            <h1 className="text-[22px]">Asistente</h1>
            <span className="ml-auto flex items-center gap-4 md:hidden">
              <HistorialMovil {...historialProps} />
              <Link href={nueva} className="text-[13px] font-medium text-naranja hover:underline">Nueva conversación</Link>
            </span>
          </div>
          {expediente && (
            <p className="text-sm text-muted-foreground">
              Sobre el expediente <Link href={`/expedientes/${expediente.id}`} className="text-naranja hover:underline">{expediente.numero} · {expediente.titulo}</Link>
            </p>
          )}
        </div>

        <Hilo cuantos={vista.length + sueltas.length}>
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-5 py-2" data-testid="conversacion">
            {vacia && (
              <div className="m-auto flex max-w-md flex-col items-center gap-2 py-10 text-center">
                <p className="text-[26px] font-semibold tracking-[-0.024em]">¿En qué te ayudo?</p>
                <p className="text-sm text-muted-foreground">
                  Consulta clientes, expedientes, documentos, plazos y tareas. Lo que proponga no se guarda hasta que lo confirmes.
                </p>
              </div>
            )}
            {vista.map((e, i) =>
              e.tipo === "propuesta" ? (
                porId.has(e.id) ? <TarjetaPropuesta key={e.id} propuesta={porId.get(e.id)!} contexto={contexto(porId.get(e.id)!)} /> : null
              ) : (
                <div
                  key={i}
                  className={
                    e.tipo === "usuario"
                      ? "t-aparece max-w-[80%] self-end rounded-[20px] rounded-br-md bg-bloque-hondo px-4 py-2.5 text-[15px]"
                      : "t-aparece text-[15px] leading-relaxed"
                  }
                  data-testid={`mensaje-${e.tipo}`}
                >
                  {e.tipo === "asistente" ? <TextoConEnlaces texto={e.texto} /> : <MensajeUsuario texto={e.texto} />}
                </div>
              ),
            )}
            {sueltas.map((p) => (
              <TarjetaPropuesta key={p.id} propuesta={p} contexto={contexto(p)} />
            ))}
          </div>
        </Hilo>

        <div className="mx-auto w-full max-w-3xl pt-3">
          <Chat conversacionId={conv?.id ?? null} expedienteId={conv ? null : (expediente?.id ?? null)} inicial={pregunta} sugerencias={vacia} />
          {/* Nota de privacidad en una línea y el detalle a un clic (B10, auditoría de UX). */}
          <details className="group mt-2 text-xs leading-snug text-muted-foreground" data-testid="nota-privacidad">
            <summary className="cursor-pointer list-none text-left md:text-center [&::-webkit-details-marker]:hidden">
              Los nombres, DNI y teléfonos de tus clientes se ocultan antes de llegar a la IA.{" "}
              <span className="font-medium text-naranja group-open:hidden">Más información</span>
            </summary>
            <ul className="mt-2 flex list-disc flex-col gap-1 rounded-xl bg-bloque py-3 pr-3 pl-7 text-left">
              <li>Toga cambia por un código los nombres, DNI, correos, teléfonos y direcciones que tiene guardados. Los datos reales no salen del despacho.</li>
              <li>Un nombre que no está en Toga (por ejemplo, un testigo que nombras por primera vez) no se oculta.</li>
              <li>Las fotos y los PDF escaneados se envían tal cual.</li>
              <li>Puedes hacer {limiteDiario()} consultas al día.</li>
            </ul>
          </details>
        </div>
      </div>
    </section>
  );
}

/** Un dictado («Salgo del juzgado») se pinta sin el prefijo que lleva para el modelo y con su etiqueta. */
function MensajeUsuario({ texto }: { texto: string }) {
  const d = leerDictado(texto);
  return (
    <>
      {d.dictado && (
        <span className="mb-1 flex items-center gap-1 text-[12px] font-medium text-muted-foreground" data-testid="etiqueta-dictado">
          <Mic className="size-3.5" aria-hidden /> Dictado al salir del juzgado
        </span>
      )}
      <p className="whitespace-pre-line">{d.texto}</p>
    </>
  );
}
