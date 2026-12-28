import Link from "next/link";
import { Chat } from "@/components/asistente/chat";
import { TarjetaPropuesta } from "@/components/asistente/tarjeta-propuesta";
import { TextoConEnlaces } from "@/components/asistente/texto-con-enlaces";
import { Hilo } from "@/components/asistente/hilo";
import type { Propuesta } from "@/lib/ai/asistente/propuestas";
import { limiteDiario } from "@/lib/ai/asistente/conversar";
import { vistaConversacion } from "@/lib/ai/asistente/vista";
import type { MensajeChat } from "@/lib/ai/proveedor";
import { mapaVacio, restaurar, type Mapa } from "@/lib/ai/seudonimizar";
import { crearClienteServidor } from "@/lib/supabase/servidor";

/** Una respuesta puede encadenar varias llamadas al modelo: más margen que el de por defecto. */
export const maxDuration = 120;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Asistente (CA-4.1): general, o con un expediente como contexto (?expediente=). */
export default async function Asistente({ searchParams }: PageProps<"/asistente">) {
  const sp = await searchParams;
  const conversacionId = typeof sp.c === "string" && UUID.test(sp.c) ? sp.c : null;
  const supabase = await crearClienteServidor();
  const [{ data: lista }, { data: conv }] = await Promise.all([
    supabase.from("conversaciones_ia").select("id, titulo, updated_at, expedientes(numero)").order("updated_at", { ascending: false }).limit(15),
    conversacionId
      ? supabase.from("conversaciones_ia").select("id, expediente_id, mensajes, mapa, expedientes(id, numero, titulo)").eq("id", conversacionId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  // ?pregunta= deja escrita una petición (por ejemplo, «Actualiza la memoria», desde la ficha). No se envía sola.
  const pregunta = typeof sp.pregunta === "string" ? sp.pregunta.slice(0, 300) : "";
  const expedienteParam = typeof sp.expediente === "string" && UUID.test(sp.expediente) ? sp.expediente : null;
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

  const vacia = vista.length === 0 && sueltas.length === 0;

  // Como un chat: la lista de conversaciones a la izquierda; a la derecha el hilo, que se desplaza por dentro, y
  // la caja de pregunta fija abajo. La sección ocupa el alto del panel (sin la cabecera ni los márgenes).
  return (
    <section className="grid h-[calc(100dvh-6rem)] min-h-[28rem] grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
      <aside className="hidden min-h-0 flex-col gap-1 text-[13.5px] md:flex">
        <Link
          href={expediente ? `/asistente?expediente=${expediente.id}` : "/asistente"}
          className="mb-2 flex h-9 items-center justify-center rounded-full bg-tinta px-4 text-sm font-medium text-white transition-colors duration-200 hover:bg-tinta/90"
        >
          Nueva conversación
        </Link>
        <h2 className="px-2.5 pt-2 pb-1 text-[12.5px] font-normal text-tercera">Conversaciones</h2>
        <ul className="-mr-2 flex min-h-0 flex-col gap-px overflow-y-auto pr-2">
          {(lista ?? []).map((c) => (
            <li key={c.id}>
              <Link
                href={`/asistente?c=${c.id}`}
                aria-current={c.id === conversacionId ? "page" : undefined}
                className={
                  c.id === conversacionId
                    ? "block truncate rounded-lg bg-bloque px-2.5 py-1.5 font-medium"
                    : "block truncate rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors duration-200 hover:bg-bloque hover:text-foreground"
                }
              >
                {c.titulo}
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      <div className="flex min-h-0 flex-col">
        <div className="mx-auto flex w-full max-w-3xl flex-col pb-3">
          <div className="flex items-baseline gap-3">
            <h1 className="text-[22px]">Asistente</h1>
            <Link href={expediente ? `/asistente?expediente=${expediente.id}` : "/asistente"} className="ml-auto text-[13px] font-medium text-naranja hover:underline md:hidden">
              Nueva conversación
            </Link>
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
                porId.has(e.id) ? <TarjetaPropuesta key={e.id} propuesta={porId.get(e.id)!} /> : null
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
                  {e.tipo === "asistente" ? <TextoConEnlaces texto={e.texto} /> : <p className="whitespace-pre-line">{e.texto}</p>}
                </div>
              ),
            )}
            {sueltas.map((p) => (
              <TarjetaPropuesta key={p.id} propuesta={p} />
            ))}
          </div>
        </Hilo>

        <div className="mx-auto w-full max-w-3xl pt-3">
          <Chat conversacionId={conv?.id ?? null} expedienteId={conv ? null : (expediente?.id ?? null)} inicial={pregunta} sugerencias={vacia} />
          <p className="mt-2 text-center text-xs leading-snug text-tercera">
            Antes de enviar nada al modelo, Toga sustituye por fichas los nombres, DNI, correos, teléfonos y direcciones que conoce; los nombres que
            no están en Toga no se detectan y las imágenes se envían sin seudonimizar. Límite: {limiteDiario()} llamadas de IA por persona y día.
          </p>
        </div>
      </div>
    </section>
  );
}
