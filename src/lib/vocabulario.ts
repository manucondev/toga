/** Textos de interfaz para los valores de la base de datos, con vocabulario de despacho. */
export const ESTADOS_EXPEDIENTE = {
  abierto: "Abierto",
  en_tramite: "En trámite",
  suspendido: "Suspendido",
  cerrado: "Cerrado",
} as const;

export const JURISDICCIONES = {
  civil: "Civil",
  penal: "Penal",
  social: "Social (laboral)",
  contencioso: "Contencioso-administrativo",
  administrativo: "Administrativo (vía administrativa)",
} as const;

export const TIPOS_CLIENTE = { fisica: "Persona física", juridica: "Empresa o entidad" } as const;

export const ROLES_PARTE = {
  contrario: "Parte contraria",
  procurador_contrario: "Procurador contrario",
  perito: "Perito",
  testigo: "Testigo",
  otro: "Otro interviniente",
} as const;

export const TIPOS_ACTUACION = {
  nota: "Nota",
  llamada: "Llamada",
  reunion: "Reunión",
  escrito: "Escrito",
  sistema: "Sistema",
} as const;

export function fechaCorta(iso: string): string {
  return new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Madrid" });
}

export function puedeEditar(rol: string): boolean {
  return rol === "socio" || rol === "abogado";
}

export const TIPOS_DOCUMENTALES = {
  demanda: "Demanda",
  contestacion: "Contestación",
  sentencia: "Sentencia",
  auto: "Auto",
  decreto: "Decreto",
  diligencia: "Diligencia",
  notificacion: "Notificación",
  contrato: "Contrato",
  factura: "Factura",
  poder: "Poder",
  escritura: "Escritura",
  dni: "DNI",
  otro: "Otro",
} as const;

/** Quién cambia el estado de una tarea (RLS de tareas): su responsable, un abogado o un socio (B14). */
export function puedeCambiarTarea(rol: string, usuarioId: string, responsableId: string | null): boolean {
  return puedeEditar(rol) || responsableId === usuarioId;
}
