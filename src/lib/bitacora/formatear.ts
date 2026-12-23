/**
 * Cambios de registro_cambios en lenguaje legible para la bitácora (CA-1.15). Devuelve null si el cambio no es
 * relevante para la bitácora (p. ej. una actuación, que ya aparece por sí misma, o la memoria).
 */
import { ESTADOS_EXPEDIENTE, ROLES_PARTE } from "@/lib/vocabulario";

type Fila = Record<string, unknown>;

export type Cambio = {
  tabla: string;
  operacion: "INSERT" | "UPDATE" | "DELETE";
  antes: Fila | null;
  despues: Fila | null;
  usuario_id: string | null;
};

const seBorro = (antes: Fila, despues: Fila) => !antes.deleted_at && Boolean(despues.deleted_at);

function cambiosDeExpediente(c: Cambio, nombres: Record<string, string>): string[] {
  if (c.operacion === "INSERT") return ["abrió el expediente"];
  const antes = c.antes ?? {};
  const despues = c.despues ?? {};
  if (c.operacion === "DELETE" || seBorro(antes, despues)) return ["borró el expediente"];
  const frases: string[] = [];
  if (antes.estado !== despues.estado) {
    frases.push(`cambió el estado a ${ESTADOS_EXPEDIENTE[despues.estado as keyof typeof ESTADOS_EXPEDIENTE] ?? despues.estado}`);
  }
  if (antes.responsable_id !== despues.responsable_id) {
    const nuevo = despues.responsable_id ? nombres[despues.responsable_id as string] : null;
    frases.push(nuevo ? `asignó el expediente a ${nuevo}` : despues.responsable_id ? "cambió el responsable" : "dejó el expediente sin responsable");
  }
  if (antes.confidencial !== despues.confidencial) {
    frases.push(despues.confidencial ? "marcó el expediente como confidencial" : "quitó la marca de confidencial");
  }
  if (antes.titulo !== despues.titulo) frases.push(`cambió el título a «${despues.titulo}»`);
  return frases;
}

function cambiosDeParte(c: Cambio): string[] {
  const fila = c.despues ?? c.antes ?? {};
  const rol = ROLES_PARTE[fila.rol as keyof typeof ROLES_PARTE]?.toLowerCase() ?? "parte";
  if (c.operacion === "INSERT") return [`añadió a ${fila.nombre} como ${rol}`];
  if (c.operacion === "DELETE" || seBorro(c.antes ?? {}, c.despues ?? {})) return [`quitó a ${fila.nombre} de las partes`];
  return [];
}

function cambiosDeDocumento(c: Cambio): string[] {
  const fila = c.despues ?? c.antes ?? {};
  if (c.operacion === "INSERT") return [`subió el documento ${fila.nombre}`];
  if (c.operacion === "DELETE" || seBorro(c.antes ?? {}, c.despues ?? {})) return [`borró el documento ${fila.nombre}`];
  return [];
}

export function formatearCambio(c: Cambio, nombres: Record<string, string>): string | null {
  const frases =
    c.tabla === "expedientes" ? cambiosDeExpediente(c, nombres)
    : c.tabla === "partes" ? cambiosDeParte(c)
    : c.tabla === "documentos" ? cambiosDeDocumento(c)
    : [];
  if (frases.length === 0) return null;
  const quien = (c.usuario_id && nombres[c.usuario_id]) || "El sistema";
  const lista = frases.length === 1 ? frases[0] : `${frases.slice(0, -1).join(", ")} y ${frases.at(-1)}`;
  return `${quien} ${lista}`;
}
