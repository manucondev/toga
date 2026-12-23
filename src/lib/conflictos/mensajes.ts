/** Textos del aviso de conflicto de intereses (CA-1.14). */

export type Coincidencia = {
  origen: "cliente" | "parte";
  id: string;
  nombre: string;
  documento_identidad: string | null;
  rol: string | null;
  expediente_id: string | null;
  expediente_numero: string | null;
  expediente_titulo: string | null;
  cliente_id: string;
  coincidencia: "dni" | "nombre";
};

const ROL_EN_FRASE: Record<string, string> = {
  contrario: "parte contraria",
  procurador_contrario: "procurador de la parte contraria",
  perito: "perito",
  testigo: "testigo",
  otro: "interviniente",
};

export function describirCoincidencia(c: Coincidencia): string {
  if (c.origen === "cliente") return "Es cliente del despacho";
  return `Figura como ${ROL_EN_FRASE[c.rol ?? "otro"] ?? "interviniente"} en el ${c.expediente_numero}`;
}

export function textoDecision(d: { persona: string; accion: string; autor: string; coincidencias: Coincidencia[] }): string {
  const motivos = d.coincidencias.map(describirCoincidencia).map((m, i) => (i === 0 ? m : m[0].toLowerCase() + m.slice(1)));
  return `Posible conflicto de intereses: ${d.persona}. ${motivos.join("; ")}. ${d.autor} decidió continuar y ${d.accion}.`;
}
