import Link from "next/link";
import { Chat } from "@/components/asistente/chat";
import { TarjetaPropuesta } from "@/components/asistente/tarjeta-propuesta";
import { TextoConEnlaces } from "@/components/asistente/texto-con-enlaces";
import { Card, CardContent } from "@/components/ui/card";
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

  return (
    <section className="grid gap-4 md:grid-cols-[14rem_1fr]">
      <aside className="flex flex-col gap-2 text-sm">
        <Link href={expediente ? `/asistente?expediente=${expediente.id}` : "/asistente"} className="font-medium text-naranja hover:underline">Nueva conversación</Link>
        <ul className="flex flex-col gap-1">
          {(lista ?? []).map((c) => (
            <li key={c.id}>
              <Link href={`/asistente?c=${c.id}`} className={c.id === conversacionId ? "font-medium" : "text-muted-foreground hover:underline"}>
                {c.titulo}
              </Link>
            </li>
          ))}
        </ul>
      </aside>
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-[30px] leading-[1.15]">Asistente</h1>
          <p className="text-sm text-muted-foreground">
            {expediente ? (
              <>Sobre el expediente <Link href={`/expedientes/${expediente.id}`} className="text-naranja hover:underline">{expediente.numero} · {expediente.titulo}</Link>. </>
            ) : null}
            Consulta clientes, expedientes, documentos, plazos y tareas. Lo que proponga no se guarda hasta que lo confirmes.
          </p>
        </div>
        <Card>
          <CardContent className="flex flex-col gap-3 pt-6" data-testid="conversacion">
            {vista.length === 0 && sueltas.length === 0 && <p className="text-sm text-muted-foreground">Pregunta, por ejemplo: «¿Qué plazos vencen esta semana?» o «Resume el último documento de este expediente».</p>}
            {vista.map((e, i) =>
              e.tipo === "propuesta" ? (
                porId.has(e.id) ? <TarjetaPropuesta key={e.id} propuesta={porId.get(e.id)!} /> : null
              ) : (
                <div key={i} className={e.tipo === "usuario" ? "t-aparece max-w-[80%] self-end rounded-2xl rounded-br-md bg-bloque-hondo px-3.5 py-2 text-sm" : "t-aparece text-sm"} data-testid={`mensaje-${e.tipo}`}>
                  {e.tipo === "asistente" ? <TextoConEnlaces texto={e.texto} /> : <p className="whitespace-pre-line">{e.texto}</p>}
                </div>
              ),
            )}
            {sueltas.map((p) => (
              <TarjetaPropuesta key={p.id} propuesta={p} />
            ))}
          </CardContent>
        </Card>
        <Chat conversacionId={conv?.id ?? null} expedienteId={conv ? null : (expediente?.id ?? null)} inicial={pregunta} />
        <p className="text-xs text-muted-foreground">
          Antes de enviar nada al modelo, Toga sustituye por fichas los nombres, DNI, correos, teléfonos y direcciones que conoce. Los nombres de
          personas que no están en Toga no se detectan, y las imágenes y los escaneos se envían sin seudonimizar. Límite: {limiteDiario()} llamadas de IA por persona y día.
        </p>
      </div>
    </section>
  );
}
