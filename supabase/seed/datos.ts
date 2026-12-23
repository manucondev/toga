/**
 * Datos de ejemplo del despacho de demo (CA-0.11). TODO ES FICTICIO: personas, empresas, DNI (rango 99xxxxxx,
 * válidos de formato), direcciones, teléfonos y asuntos. Los documentos se generan a partir de estos datos
 * (documentos.ts), así que son coherentes entre sí: lo que dice una demanda cuadra con la ficha del asunto.
 */

export type ClaveUsuario = "socia" | "abogado";

export type ClienteSemilla = {
  clave: string;
  tipo: "fisica" | "juridica";
  nombre: string;
  documento_identidad: string;
  email: string;
  telefono: string;
  direccion: string;
  notas?: string;
};

export type TipoDocumentoSemilla =
  | "demanda"
  | "sentencia"
  | "auto"
  | "decreto"
  | "notificacion"
  | "contrato"
  | "factura"
  | "escritura"
  | "denuncia"
  | "recurso"
  | "alegaciones"
  | "papeleta"
  | "informe"
  | "carta";

export type DocumentoSemilla = {
  tipo: TipoDocumentoSemilla;
  formato: "pdf" | "docx";
  fecha: string; // AAAA-MM-DD
  titulo: string;
};

export type ParteSemilla = {
  rol: "contrario" | "procurador_contrario" | "perito" | "testigo" | "otro";
  nombre: string;
  documento_identidad?: string;
};

export type ExpedienteSemilla = {
  clave: string;
  cliente: string;
  titulo: string;
  materia: string;
  jurisdiccion: "civil" | "penal" | "social" | "contencioso" | "administrativo";
  organo_judicial?: string;
  numero_autos?: string;
  estado: "abierto" | "en_tramite" | "suspendido" | "cerrado";
  responsable: ClaveUsuario;
  confidencial?: boolean;
  fecha_apertura: string; // AAAA-MM-DD: fija el año del número de expediente
  hechos: string; // una o dos frases: se reutilizan en los documentos
  importe?: number; // euros
  memoria: string;
  partes: ParteSemilla[];
  documentos: DocumentoSemilla[];
};

export const CLIENTES: ClienteSemilla[] = [
  {
    clave: "garcia", tipo: "fisica", nombre: "María del Carmen García López", documento_identidad: "99000101M",
    email: "mcarmen.garcia@correo-ficticio.test", telefono: "600 101 101", direccion: "C/ Feria 45, 3º B, 41003 Sevilla",
    notas: "Prefiere que la llamen por la tarde.",
  },
  {
    clave: "gonzalez", tipo: "fisica", nombre: "José Antonio González Pérez", documento_identidad: "99000214A",
    email: "joseantonio.gonzalez@correo-ficticio.test", telefono: "600 202 202", direccion: "Avda. de la Paz 12, 41019 Sevilla",
  },
  {
    clave: "jimenez", tipo: "fisica", nombre: "Rafael Jiménez Soto", documento_identidad: "99000327R",
    email: "rafael.jimenez@correo-ficticio.test", telefono: "600 303 303", direccion: "C/ Pureza 88, 41010 Sevilla",
    notas: "Regenta un bar en Triana hasta su despido como encargado.",
  },
  {
    clave: "fernandez", tipo: "fisica", nombre: "Isabel Fernández Romero", documento_identidad: "99000438C",
    email: "isabel.fernandez@correo-ficticio.test", telefono: "600 404 404", direccion: "C/ Real 3, 41700 Dos Hermanas (Sevilla)",
  },
  {
    clave: "navarro", tipo: "fisica", nombre: "Francisco Javier Navarro Díaz", documento_identidad: "99000542D",
    email: "fjavier.navarro@correo-ficticio.test", telefono: "600 505 505", direccion: "C/ Asunción 20, 41011 Sevilla",
  },
  {
    clave: "rodriguez", tipo: "fisica", nombre: "Carmen Rodríguez Vega", documento_identidad: "99000655F",
    email: "carmen.rodriguez@correo-ficticio.test", telefono: "600 606 606", direccion: "Plaza del Altozano 4, 41010 Sevilla",
  },
  {
    clave: "castillo", tipo: "fisica", nombre: "Rocío Castillo Marín", documento_identidad: "99000871Q",
    email: "rocio.castillo@correo-ficticio.test", telefono: "600 707 707", direccion: "C/ Sol 61, 41003 Sevilla",
  },
  {
    clave: "popescu", tipo: "fisica", nombre: "Elena Popescu", documento_identidad: "X9900123A",
    email: "elena.popescu@correo-ficticio.test", telefono: "600 808 808", direccion: "C/ Arroyo 14, 41008 Sevilla",
    notas: "Habla español con fluidez. Trabaja como cuidadora desde 2022.",
  },
  {
    clave: "guadalquivir", tipo: "juridica", nombre: "Construcciones Guadalquivir, S.L.", documento_identidad: "B99001018",
    email: "administracion@construcciones-guadalquivir.test", telefono: "954 100 100",
    direccion: "Polígono Store, C/ A nave 7, 41008 Sevilla", notas: "Interlocutor: Fernando Lozano (gerente).",
  },
  {
    clave: "aceitunas", tipo: "juridica", nombre: "Aceitunas del Aljarafe, S.A.", documento_identidad: "A99002024",
    email: "legal@aceitunas-aljarafe.test", telefono: "954 200 200",
    direccion: "Ctra. A-8077 km 4, 41930 Bormujos (Sevilla)", notas: "Interlocutora: Mercedes Aguilar (directora financiera).",
  },
  {
    clave: "talleres", tipo: "juridica", nombre: "Talleres Hermanos Ortiz, S.L.", documento_identidad: "B99003030",
    email: "taller@hermanos-ortiz.test", telefono: "954 300 300", direccion: "C/ Metalurgia 15, 41007 Sevilla",
  },
  {
    clave: "asociacion", tipo: "juridica", nombre: "Asociación Vecinal Triana Viva", documento_identidad: "G99004046",
    email: "junta@trianaviva.test", telefono: "954 400 400", direccion: "C/ Castilla 101, 41010 Sevilla",
    notas: "Presidenta: Dolores Vázquez.",
  },
];

export const EXPEDIENTES: ExpedienteSemilla[] = [
  {
    clave: "E01", cliente: "aceitunas", titulo: "Reclamación de cantidad a Distribuciones Olivarera Norte",
    materia: "Reclamación de cantidad", jurisdiccion: "civil",
    organo_judicial: "Juzgado de Primera Instancia nº 5 de Sevilla", numero_autos: "Procedimiento ordinario 1234/2025",
    estado: "en_tramite", responsable: "socia", fecha_apertura: "2025-03-14", importe: 48750,
    hechos: "Distribuciones Olivarera Norte, S.L. no pagó cinco facturas por el suministro de aceituna de mesa entre septiembre y diciembre de 2024.",
    memoria: "Sentencia estimatoria en primera instancia (octubre de 2026). Pendiente de que la contraria pague o recurra.",
    partes: [
      { rol: "contrario", nombre: "Distribuciones Olivarera Norte, S.L.", documento_identidad: "B99005050" },
      { rol: "procurador_contrario", nombre: "Pilar Gómez Arenas" },
    ],
    documentos: [
      { tipo: "demanda", formato: "pdf", fecha: "2025-03-20", titulo: "Demanda de juicio ordinario" },
      { tipo: "sentencia", formato: "pdf", fecha: "2026-10-05", titulo: "Sentencia de primera instancia" },
    ],
  },
  {
    clave: "E02", cliente: "garcia", titulo: "Divorcio contencioso", materia: "Familia", jurisdiccion: "civil",
    organo_judicial: "Juzgado de Primera Instancia nº 7 de Sevilla (Familia)", numero_autos: "Divorcio contencioso 845/2025",
    estado: "en_tramite", responsable: "socia", confidencial: true, fecha_apertura: "2025-06-02",
    hechos: "La clienta solicita el divorcio tras dieciocho años de matrimonio, la custodia de su hija menor y el uso de la vivienda familiar.",
    memoria: "Medidas provisionales concedidas en septiembre de 2025. Pendiente de señalamiento de la vista principal.",
    partes: [{ rol: "contrario", nombre: "Luis Prieto Galán", documento_identidad: "99001084E" }],
    documentos: [
      { tipo: "demanda", formato: "docx", fecha: "2025-06-10", titulo: "Demanda de divorcio contencioso" },
      { tipo: "auto", formato: "pdf", fecha: "2025-09-15", titulo: "Auto de medidas provisionales" },
    ],
  },
  {
    clave: "E03", cliente: "talleres", titulo: "Recurso contra sanción de tráfico de vehículo de empresa",
    materia: "Sanciones de tráfico", jurisdiccion: "administrativo",
    organo_judicial: "Ayuntamiento de Sevilla, Área de Movilidad", numero_autos: "Expediente sancionador SAN-2025/18842",
    estado: "cerrado", responsable: "abogado", fecha_apertura: "2025-10-20", importe: 200,
    hechos: "Se sancionó a la empresa por estacionar una furgoneta en zona de carga y descarga fuera de horario, cuando el vehículo estaba descargando con autorización.",
    memoria: "Recurso de reposición estimado en diciembre de 2025: sanción anulada. Asunto cerrado.",
    partes: [{ rol: "contrario", nombre: "Ayuntamiento de Sevilla" }],
    documentos: [
      { tipo: "recurso", formato: "docx", fecha: "2025-10-27", titulo: "Recurso de reposición" },
      { tipo: "notificacion", formato: "pdf", fecha: "2025-12-10", titulo: "Notificación de resolución estimatoria" },
    ],
  },
  {
    clave: "E04", cliente: "gonzalez", titulo: "Reclamación de horas extraordinarias", materia: "Reclamación salarial",
    jurisdiccion: "social", organo_judicial: "Juzgado de lo Social nº 3 de Sevilla", numero_autos: "Procedimiento ordinario 112/2026",
    estado: "en_tramite", responsable: "abogado", fecha_apertura: "2026-01-12", importe: 6420,
    hechos: "El cliente trabajó como conductor de reparto con jornadas de once horas durante 2025 sin que se le abonaran las horas extraordinarias.",
    memoria: "Conciliación sin avenencia. Demanda presentada; pendiente de fecha de juicio.",
    partes: [{ rol: "contrario", nombre: "Logística Bética Express, S.L.", documento_identidad: "B99006066" }],
    documentos: [
      { tipo: "papeleta", formato: "pdf", fecha: "2026-01-15", titulo: "Papeleta de conciliación ante el CMAC" },
      { tipo: "demanda", formato: "docx", fecha: "2026-02-20", titulo: "Demanda de reclamación de cantidad" },
    ],
  },
  {
    clave: "E05", cliente: "jimenez", titulo: "Despido disciplinario", materia: "Despido", jurisdiccion: "social",
    organo_judicial: "Juzgado de lo Social nº 1 de Sevilla", numero_autos: "Despido 156/2026",
    estado: "en_tramite", responsable: "abogado", fecha_apertura: "2026-01-26", importe: 21300,
    hechos: "Hostelería Giralda Grupo despidió al cliente, encargado de sala con nueve años de antigüedad, alegando faltas de puntualidad que no constan documentadas.",
    memoria: "Se pide la improcedencia del despido. Papeleta presentada; pendiente de juicio.",
    partes: [{ rol: "contrario", nombre: "Hostelería Giralda Grupo, S.A.", documento_identidad: "A99007072" }],
    documentos: [
      { tipo: "carta", formato: "pdf", fecha: "2026-01-20", titulo: "Carta de despido disciplinario" },
      { tipo: "papeleta", formato: "docx", fecha: "2026-01-28", titulo: "Papeleta de conciliación por despido" },
    ],
  },
  {
    clave: "E06", cliente: "guadalquivir", titulo: "Reclamación de impago a promotora", materia: "Contratos de obra",
    jurisdiccion: "civil", organo_judicial: "Juzgado de Primera Instancia nº 12 de Sevilla", numero_autos: "Procedimiento ordinario 301/2026",
    estado: "abierto", responsable: "socia", fecha_apertura: "2026-02-09", importe: 132000,
    hechos: "Promociones Nervión Sur, S.L. no ha pagado las dos últimas certificaciones de obra de un edificio de doce viviendas terminado en 2025.",
    memoria: "Demanda presentada en marzo de 2026. Estudiar medidas cautelares si la promotora vende las viviendas.",
    partes: [{ rol: "contrario", nombre: "Promociones Nervión Sur, S.L." }],
    documentos: [
      { tipo: "contrato", formato: "pdf", fecha: "2024-05-03", titulo: "Contrato de ejecución de obra" },
      { tipo: "demanda", formato: "docx", fecha: "2026-03-02", titulo: "Demanda de reclamación de cantidad" },
    ],
  },
  {
    clave: "E07", cliente: "fernandez", titulo: "Accidente de tráfico: reclamación a aseguradora",
    materia: "Responsabilidad civil", jurisdiccion: "civil",
    organo_judicial: "Juzgado de Primera Instancia nº 3 de Dos Hermanas", numero_autos: "Juicio verbal 77/2026",
    estado: "en_tramite", responsable: "abogado", fecha_apertura: "2026-02-23", importe: 9870,
    hechos: "La clienta sufrió un alcance trasero en la A-4 que le causó un esguince cervical; la aseguradora contraria ofreció una indemnización insuficiente.",
    memoria: "Informe pericial favorable. Demanda presentada; vista pendiente.",
    partes: [
      { rol: "contrario", nombre: "Mutua Ficticia de Seguros del Sur" },
      { rol: "perito", nombre: "Andrés Molina Cuesta" },
    ],
    documentos: [
      { tipo: "informe", formato: "pdf", fecha: "2026-03-01", titulo: "Informe pericial médico" },
      { tipo: "demanda", formato: "docx", fecha: "2026-03-20", titulo: "Demanda de juicio verbal" },
    ],
  },
  {
    clave: "E08", cliente: "navarro", titulo: "Delito leve de hurto (defensa)", materia: "Delitos leves", jurisdiccion: "penal",
    organo_judicial: "Juzgado de Instrucción nº 9 de Sevilla", numero_autos: "Juicio sobre delito leve 45/2026",
    estado: "suspendido", responsable: "abogado", fecha_apertura: "2026-03-04",
    hechos: "Se acusa al cliente de llevarse sin pagar productos por valor de 87 euros de un supermercado; el cliente sostiene que pagó en caja.",
    memoria: "Juicio suspendido por incomparecencia del denunciante. Pendiente de nuevo señalamiento.",
    partes: [
      { rol: "otro", nombre: "Supermercados Ficticios del Sur, S.A." },
      { rol: "testigo", nombre: "Andrei Ionescu", documento_identidad: "Y9900456M" },
    ],
    documentos: [
      { tipo: "notificacion", formato: "pdf", fecha: "2026-03-10", titulo: "Citación a juicio por delito leve" },
      { tipo: "notificacion", formato: "pdf", fecha: "2026-04-14", titulo: "Diligencia de suspensión del juicio" },
    ],
  },
  {
    clave: "E09", cliente: "asociacion", titulo: "Molestias por obras sin licencia en local colindante",
    materia: "Relaciones de vecindad", jurisdiccion: "civil",
    organo_judicial: "Juzgado de Primera Instancia nº 18 de Sevilla", numero_autos: "Procedimiento ordinario 402/2026",
    estado: "en_tramite", responsable: "socia", fecha_apertura: "2026-03-16",
    hechos: "El titular del bar colindante a la sede vecinal hace obras de ampliación sin licencia, con ruidos de madrugada y daños en la medianera.",
    memoria: "Requerimiento extrajudicial sin respuesta. Demanda presentada pidiendo el cese de la actividad y la reparación.",
    partes: [{ rol: "contrario", nombre: "Rafael Jiménez Soto", documento_identidad: "99000327R" }],
    documentos: [
      { tipo: "carta", formato: "docx", fecha: "2026-03-18", titulo: "Requerimiento extrajudicial" },
      { tipo: "demanda", formato: "pdf", fecha: "2026-04-02", titulo: "Demanda de cesación y reparación" },
    ],
  },
  {
    clave: "E10", cliente: "rodriguez", titulo: "Herencia: partición de bienes", materia: "Sucesiones", jurisdiccion: "civil",
    organo_judicial: "Juzgado de Primera Instancia nº 2 de Sevilla", numero_autos: "División judicial de herencia 520/2026",
    estado: "abierto", responsable: "socia", fecha_apertura: "2026-04-06", importe: 310000,
    hechos: "Los tres hermanos herederos no se ponen de acuerdo en el reparto de un piso en Triana y una finca en Gerena que dejó su madre.",
    memoria: "Solicitud de división judicial presentada. Provisión de fondos cobrada.",
    partes: [{ rol: "otro", nombre: "Alberto Rodríguez Vega", documento_identidad: "99001539V" }],
    documentos: [
      { tipo: "escritura", formato: "pdf", fecha: "2026-04-08", titulo: "Copia del testamento" },
      { tipo: "factura", formato: "pdf", fecha: "2026-04-10", titulo: "Factura de provisión de fondos" },
    ],
  },
  {
    clave: "E11", cliente: "castillo", titulo: "Lesiones en una riña (acusación particular)", materia: "Lesiones",
    jurisdiccion: "penal", organo_judicial: "Juzgado de Instrucción nº 4 de Sevilla", numero_autos: "Diligencias previas 611/2026",
    estado: "en_tramite", responsable: "abogado", fecha_apertura: "2026-04-20",
    hechos: "La clienta fue golpeada a la salida de un local de la Alameda y sufrió una fractura de nariz que requirió cirugía.",
    memoria: "Personados como acusación particular. Pendiente de la declaración del investigado.",
    partes: [
      { rol: "contrario", nombre: "Iván Cordero Lara", documento_identidad: "99001648B" },
      { rol: "testigo", nombre: "Marta Peña Soler" },
    ],
    documentos: [
      { tipo: "denuncia", formato: "pdf", fecha: "2026-04-21", titulo: "Denuncia ante la Policía Nacional" },
      { tipo: "auto", formato: "pdf", fecha: "2026-05-06", titulo: "Auto de incoación de diligencias previas" },
    ],
  },
  {
    clave: "E12", cliente: "popescu", titulo: "Denegación de autorización de residencia por arraigo",
    materia: "Extranjería", jurisdiccion: "contencioso",
    organo_judicial: "Juzgado de lo Contencioso-Administrativo nº 2 de Sevilla", numero_autos: "Procedimiento abreviado 233/2026",
    estado: "en_tramite", responsable: "socia", fecha_apertura: "2026-05-11",
    hechos: "Se denegó a la clienta la autorización de residencia por arraigo social alegando falta de medios económicos, pese a tener un contrato de trabajo firmado.",
    memoria: "Recurso contencioso interpuesto. Pendiente de vista.",
    partes: [{ rol: "contrario", nombre: "Subdelegación del Gobierno en Sevilla" }],
    documentos: [
      { tipo: "notificacion", formato: "pdf", fecha: "2026-05-05", titulo: "Resolución denegatoria de la Subdelegación" },
      { tipo: "recurso", formato: "docx", fecha: "2026-06-15", titulo: "Recurso contencioso-administrativo" },
    ],
  },
  {
    clave: "E13", cliente: "guadalquivir", titulo: "Recurso contra liquidación del ICIO", materia: "Tributos locales",
    jurisdiccion: "contencioso", organo_judicial: "Juzgado de lo Contencioso-Administrativo nº 5 de Sevilla",
    numero_autos: "Procedimiento abreviado 287/2026", estado: "abierto", responsable: "socia", fecha_apertura: "2026-05-25",
    importe: 18400,
    hechos: "El Ayuntamiento liquidó el impuesto de construcciones sobre un presupuesto que incluía partidas de maquinaria no gravables.",
    memoria: "Recurso preparado tras la desestimación de la reposición.",
    partes: [{ rol: "contrario", nombre: "Ayuntamiento de Mairena del Aljarafe" }],
    documentos: [
      { tipo: "notificacion", formato: "pdf", fecha: "2026-05-20", titulo: "Liquidación del ICIO" },
      { tipo: "recurso", formato: "docx", fecha: "2026-06-25", titulo: "Recurso contencioso-administrativo" },
    ],
  },
  {
    clave: "E14", cliente: "castillo", titulo: "Reclamación de salarios impagados", materia: "Reclamación salarial",
    jurisdiccion: "social", organo_judicial: "Juzgado de lo Social nº 6 de Sevilla", numero_autos: "Procedimiento ordinario 398/2026",
    estado: "en_tramite", responsable: "abogado", fecha_apertura: "2026-06-08", importe: 4560,
    hechos: "La clienta, camarera, no cobró las nóminas de marzo, abril y mayo de 2026 ni la paga extraordinaria.",
    memoria: "Juicio señalado. Preparar prueba documental (nóminas y extractos).",
    partes: [{ rol: "contrario", nombre: "Hostelería Giralda Grupo, S.A.", documento_identidad: "A99007072" }],
    documentos: [
      { tipo: "papeleta", formato: "pdf", fecha: "2026-06-10", titulo: "Papeleta de conciliación ante el CMAC" },
      { tipo: "decreto", formato: "pdf", fecha: "2026-07-15", titulo: "Decreto de admisión y señalamiento" },
    ],
  },
  {
    clave: "E15", cliente: "aceitunas", titulo: "Contrato de suministro con cooperativa", materia: "Asesoramiento mercantil",
    jurisdiccion: "civil", estado: "abierto", responsable: "socia", fecha_apertura: "2026-06-22", importe: 1200,
    hechos: "La empresa quiere firmar un contrato de suministro de tres años con una cooperativa olivarera y pide revisar las cláusulas de precio y penalizaciones.",
    memoria: "Borrador revisado y enviado a la clienta. Factura de honorarios emitida.",
    partes: [{ rol: "otro", nombre: "Cooperativa Olivarera San Isidro" }],
    documentos: [
      { tipo: "contrato", formato: "docx", fecha: "2026-06-25", titulo: "Borrador de contrato de suministro" },
      { tipo: "factura", formato: "pdf", fecha: "2026-07-01", titulo: "Factura de honorarios" },
    ],
  },
  {
    clave: "E16", cliente: "garcia", titulo: "Responsabilidad patrimonial por caída en la vía pública",
    materia: "Responsabilidad patrimonial", jurisdiccion: "administrativo",
    organo_judicial: "Ayuntamiento de Sevilla", numero_autos: "Expediente RP-2026/0342",
    estado: "abierto", responsable: "abogado", fecha_apertura: "2026-07-06", importe: 7350,
    hechos: "La clienta se cayó por una baldosa suelta en la calle Feria y se fracturó la muñeca.",
    memoria: "Reclamación presentada. El Ayuntamiento pide subsanar documentación médica.",
    partes: [{ rol: "contrario", nombre: "Ayuntamiento de Sevilla" }],
    documentos: [
      { tipo: "alegaciones", formato: "docx", fecha: "2026-07-08", titulo: "Reclamación de responsabilidad patrimonial" },
      { tipo: "notificacion", formato: "pdf", fecha: "2026-08-10", titulo: "Requerimiento de subsanación" },
    ],
  },
  {
    clave: "E17", cliente: "talleres", titulo: "Alegaciones a acta de infracción de la Inspección de Trabajo",
    materia: "Inspección de Trabajo", jurisdiccion: "administrativo",
    organo_judicial: "Inspección Provincial de Trabajo y Seguridad Social de Sevilla", numero_autos: "Acta de infracción I412026000123456",
    estado: "en_tramite", responsable: "socia", fecha_apertura: "2026-09-14", importe: 7501,
    hechos: "La Inspección levantó acta por no registrar la jornada diaria de los seis mecánicos del taller.",
    memoria: "Alegaciones presentadas: el registro existía en papel. Pendiente de resolución.",
    partes: [{ rol: "contrario", nombre: "Inspección Provincial de Trabajo y Seguridad Social de Sevilla" }],
    documentos: [
      { tipo: "notificacion", formato: "pdf", fecha: "2026-09-10", titulo: "Acta de infracción" },
      { tipo: "alegaciones", formato: "docx", fecha: "2026-09-25", titulo: "Escrito de alegaciones" },
    ],
  },
  {
    clave: "E18", cliente: "gonzalez", titulo: "Conducción bajo los efectos del alcohol (defensa)", materia: "Seguridad vial",
    jurisdiccion: "penal", organo_judicial: "Juzgado de lo Penal nº 11 de Sevilla", numero_autos: "Procedimiento abreviado 189/2026",
    estado: "cerrado", responsable: "abogado", fecha_apertura: "2026-09-28",
    hechos: "El cliente dio 0,48 mg/l en un control de alcoholemia en la SE-30 un sábado de madrugada.",
    memoria: "Sentencia de conformidad: multa y retirada del permiso durante un año y un día. Cerrado.",
    partes: [],
    documentos: [
      { tipo: "notificacion", formato: "pdf", fecha: "2026-09-29", titulo: "Citación para juicio rápido" },
      { tipo: "sentencia", formato: "pdf", fecha: "2026-10-30", titulo: "Sentencia de conformidad" },
    ],
  },
  {
    clave: "E19", cliente: "asociacion", titulo: "Impugnación de la ordenanza de terrazas", materia: "Urbanismo",
    jurisdiccion: "contencioso", organo_judicial: "Juzgado de lo Contencioso-Administrativo nº 1 de Sevilla",
    numero_autos: "Procedimiento ordinario 512/2026", estado: "abierto", responsable: "socia", fecha_apertura: "2026-10-19",
    hechos: "La nueva ordenanza municipal permite terrazas hasta la una y media de la madrugada en calles residenciales de Triana.",
    memoria: "Demanda presentada en noviembre. Reunir firmas y mediciones de ruido.",
    partes: [{ rol: "contrario", nombre: "Ayuntamiento de Sevilla" }],
    documentos: [
      { tipo: "notificacion", formato: "pdf", fecha: "2026-10-15", titulo: "Extracto de la ordenanza publicada en el BOP" },
      { tipo: "demanda", formato: "docx", fecha: "2026-11-20", titulo: "Demanda contencioso-administrativa" },
    ],
  },
  {
    clave: "E20", cliente: "navarro", titulo: "Desahucio por falta de pago (arrendador)", materia: "Arrendamientos",
    jurisdiccion: "civil", organo_judicial: "Juzgado de Primera Instancia nº 20 de Sevilla", numero_autos: "Juicio verbal de desahucio 1103/2026",
    estado: "en_tramite", responsable: "abogado", fecha_apertura: "2026-11-16", importe: 3900,
    hechos: "El inquilino del piso que el cliente alquila en la calle Asunción debe seis mensualidades de 650 euros.",
    memoria: "Demanda de desahucio presentada. Pendiente de requerimiento al inquilino.",
    partes: [{ rol: "contrario", nombre: "Óscar Vidal Campos", documento_identidad: "99001756G" }],
    documentos: [
      { tipo: "contrato", formato: "pdf", fecha: "2023-02-01", titulo: "Contrato de arrendamiento de vivienda" },
      { tipo: "demanda", formato: "docx", fecha: "2026-11-25", titulo: "Demanda de desahucio y reclamación de rentas" },
    ],
  },
];

/** Fotos de documentos que hace Manuel a mano (CA-0.11). Si el archivo no está, el seed las omite y avisa. */
export const FOTOS = [
  { clave: "F1", cliente: "popescu", archivo: "foto-contrato-trabajo.jpg", titulo: "Foto del contrato de trabajo" },
  { clave: "F2", cliente: "fernandez", archivo: "foto-parte-amistoso.heic", titulo: "Foto del parte amistoso de accidente" },
] as const;

export type DocumentoConContexto = DocumentoSemilla & { clave: string; expediente: ExpedienteSemilla; cliente: ClienteSemilla };

export function clientePorClave(clave: string): ClienteSemilla {
  const cliente = CLIENTES.find((c) => c.clave === clave);
  if (!cliente) throw new Error(`Cliente de seed inexistente: ${clave}`);
  return cliente;
}

/** Todos los documentos generados (sin las fotos), con su expediente y cliente. */
export function todosLosDocumentos(): DocumentoConContexto[] {
  return EXPEDIENTES.flatMap((e) =>
    e.documentos.map((d, i) => ({ ...d, clave: `${e.clave}-D${i + 1}`, expediente: e, cliente: clientePorClave(e.cliente) })),
  );
}
