import { z } from "zod/v4";
import type { ResultadoHerramienta } from "@/lib/ai/asistente/ejecutar";
import { HERRAMIENTAS } from "@/lib/ai/asistente/herramientas";
import { promptAsistente } from "@/lib/ai/asistente/prompt";
import { ErrorProveedor, type BloqueResultado, type DefinicionHerramienta, type MensajeChat, type Proveedor } from "@/lib/ai/proveedor";
import type { FilaRegistroIa } from "@/lib/ai/registro";
import { restaurar, seudonimizar, type Entidad, type Mapa } from "@/lib/ai/seudonimizar";

/**
 * Un turno del asistente (CA-4.1 a CA-4.11): el mensaje del usuario, las llamadas al modelo y la ejecución de
 * las herramientas que pida, hasta que responda. Guardarraíles en código:
 *   · todo lo que va al modelo va seudonimizado (sistema, mensajes y resultados de herramientas, CA-4.8);
 *   · los argumentos del modelo se restauran y se validan antes de ejecutar (CA-4.5, en `ejecutar`);
 *   · límite diario por usuario (CA-4.11), comprobado antes de cada llamada, y como mucho MAX_PASOS por mensaje;
 *   · cada llamada queda en registro_ia (CA-4.10).
 * Las dependencias llegan como «puertos» para poder probarlo sin base de datos.
 */

export const LIMITE_DIARIO = 30;

/** Límite de llamadas de IA por usuario y día (CA-4.11): TOGA_LIMITE_IA_DIARIO o, por defecto, 30. */
export function limiteDiario(entorno: Record<string, string | undefined> = process.env): number {
  const n = Number(entorno.TOGA_LIMITE_IA_DIARIO);
  return Number.isInteger(n) && n > 0 ? n : LIMITE_DIARIO;
}
export const MAX_PASOS = 6;

export type Puertos = {
  /** Llamadas de IA del usuario hoy (día de Madrid), según registro_ia. */
  llamadasHoy(): Promise<number>;
  /** Datos de personas que conoce la base de datos y ve el usuario: se sustituyen por fichas. */
  entidades(): Promise<Entidad[]>;
  registrar(f: Omit<FilaRegistroIa, "usuarioId" | "funcion" | "documentoId">): Promise<void>;
  ejecutar(nombre: string, entrada: unknown): Promise<ResultadoHerramienta>;
};

export type ContextoExpediente = { expedienteId: string; numero: string; titulo: string; memoria: string } | null;

export type Conversacion = { mensajes: MensajeChat[]; mapa: Mapa; contexto: ContextoExpediente };

export type Turno = {
  mensajes: MensajeChat[];
  mapa: Mapa;
  /** Texto final del asistente, con los datos reales. */
  respuesta: string | null;
  /** Motivo por el que se cortó: límite diario, demasiados pasos o fallo del proveedor. */
  aviso?: string;
};

export function definiciones(): DefinicionHerramienta[] {
  return HERRAMIENTAS.map((h) => {
    const esquema = z.toJSONSchema(h.argumentos, { io: "input" }) as Record<string, unknown>;
    delete esquema.$schema;
    return { nombre: h.nombre, descripcion: h.descripcion, esquema };
  });
}

const avisoLimite = (n: number) => `Has llegado al límite de ${n} llamadas de IA por día. Podrás seguir mañana; si lo necesitas antes, habla con quien administra Toga.`;

export async function responder(o: {
  proveedor: Proveedor;
  puertos: Puertos;
  conversacion: Conversacion;
  texto: string;
  hoy: string;
  /** Por defecto, LIMITE_DIARIO. */
  limite?: number;
}): Promise<Turno> {
  const limite = o.limite ?? LIMITE_DIARIO;
  const { proveedor, puertos } = o;
  const entidades = await puertos.entidades();
  const mapa: Mapa = structuredClone(o.conversacion.mapa);
  const seud = (t: string) => seudonimizar(t, entidades, mapa).texto;
  // Los resultados llegan en JSON: se seudonimizan sus valores, no el texto serializado, porque JSON escapa
  // comillas y saltos de línea y el dato escapado ya no coincidiría con el conocido.
  const seudValor = (v: unknown): unknown =>
    typeof v === "string" ? seud(v) : Array.isArray(v) ? v.map(seudValor) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, seudValor(x)])) : v;
  const seudJson = (t: string) => {
    try {
      return JSON.stringify(seudValor(JSON.parse(t)));
    } catch {
      return seud(t);
    }
  };
  const mensajes: MensajeChat[] = [...o.conversacion.mensajes, { rol: "usuario", bloques: [{ tipo: "texto", texto: seud(o.texto) }] }];
  const ctx = o.conversacion.contexto;
  const sistema = promptAsistente({ hoy: o.hoy, expediente: ctx && { id: ctx.expedienteId, numero: ctx.numero, titulo: seud(ctx.titulo), memoria: seud(ctx.memoria) } });
  const herramientas = definiciones();
  let usadas = await puertos.llamadasHoy();

  for (let paso = 0; paso < MAX_PASOS; paso++) {
    // Se vuelve a leer en cada paso: otra pestaña del mismo usuario puede estar gastando a la vez.
    if (paso > 0) usadas = Math.max(usadas, await puertos.llamadasHoy());
    if (usadas >= limite) return { mensajes, mapa, respuesta: null, aviso: avisoLimite(limite) };
    let r;
    try {
      usadas++;
      r = await proveedor.conversar({ sistema, mensajes, herramientas });
    } catch (e) {
      const motivo = e instanceof ErrorProveedor ? e.message : String(e);
      await puertos.registrar({ expedienteId: ctx?.expedienteId ?? null, modelo: proveedor.modelo, tokensEntrada: 0, tokensSalida: 0, seudonimizado: true, resultado: "error", detalle: motivo });
      return { mensajes, mapa, respuesta: null, aviso: "El asistente no ha podido responder ahora. Inténtalo de nuevo en unos segundos." };
    }
    await puertos.registrar({ expedienteId: ctx?.expedienteId ?? null, modelo: r.modelo, tokensEntrada: r.tokensEntrada, tokensSalida: r.tokensSalida, seudonimizado: true, resultado: "ok" });
    mensajes.push({ rol: "asistente", bloques: r.bloques });

    const llamadas = r.bloques.filter((b) => b.tipo === "llamada");
    if (r.parada !== "herramientas" || llamadas.length === 0) {
      const texto = r.bloques.filter((b) => b.tipo === "texto").map((b) => b.texto).join("\n\n").trim();
      return { mensajes, mapa, respuesta: restaurar(texto, mapa) || null, aviso: r.parada === "corte" ? "La respuesta se ha cortado." : undefined };
    }

    const resultados: BloqueResultado[] = [];
    for (const l of llamadas) {
      const res = await puertos.ejecutar(l.nombre, restaurar(l.entrada, mapa));
      resultados.push({ tipo: "resultado", idLlamada: l.id, contenido: seudJson(res.contenido), esError: res.esError });
    }
    mensajes.push({ rol: "usuario", bloques: resultados });
  }
  return { mensajes, mapa, respuesta: null, aviso: "El asistente ha necesitado demasiados pasos para esta petición. Prueba a dividirla en partes." };
}
