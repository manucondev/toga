# Toga: especificación

CRM jurídico para despachos pequeños, con IA integrada. Prueba técnica para el proceso de selección de
Derecho Virtual (Desarrollador/a de automatizaciones, CRM, apps e IA aplicada).

- **Autor:** Manuel Conde Velasco
- **Fecha:** 23-12-2026
- **Entrega:** miércoles 30-12-2026, antes de las 23:59 (hora peninsular). Objetivo interno: entregar el 30 por la tarde.
- **Origen de las decisiones:** grilling del 23-12-2026 (resumen en la sección 13).

Las palabras **DEBE** y **NO DEBE** marcan requisitos comprobables. Cada criterio de aceptación tiene un
identificador (`CA-<capa>.<n>`) que los tests, el plan y la revisión final citan.

---

## 1. Problema y objetivo

Un despacho pequeño lleva a sus clientes entre carpetas del ordenador, correos y hojas de cálculo. Cuando
llama un cliente, nadie encuentra a la primera su documentación ni sabe en qué punto está su asunto.

Toga lo resuelve con una sola aplicación donde **clientes, expedientes y documentos están relacionados y se
encuentran al momento**, y donde la IA hace trabajo concreto (leer documentos, proponer plazos, responder
sobre un asunto) **sin actuar nunca sin la confirmación del abogado** y sin ver los nombres de los clientes
cuando se puede evitar.

### Cómo se medirá el éxito

Los criterios de valoración de la prueba, convertidos en comprobaciones:

| Criterio de Derecho Virtual | Cómo se comprueba en Toga |
|---|---|
| Que funcione | Recorridos de extremo a extremo (Playwright) en verde en CI contra la app desplegada; cero errores en la consola durante el recorrido de demo. |
| Gestión del despacho | CA de la capa 1: desde cualquier cliente se llega a sus expedientes y documentos en ≤ 2 clics; la búsqueda global encuentra por nombre, DNI, número de expediente y contenido de documentos. |
| Uso de la IA | Evals con puntuación publicada en el README; cada función de IA ahorra un paso concreto al abogado. |
| Diseño y facilidad | Vocabulario de despacho; ninguna pantalla requiere explicación; revisión final "con ojos de abogado" (sección 11). |
| Iniciativa | Funciones añadidas por encima del mínimo, cada una justificada en el README. |
| Código y documentación | CI verde; RLS con tests; ninguna clave en el repositorio; README que responde a las cuatro preguntas que piden. |

---

## 2. Alcance

### Mínimo obligatorio de la prueba (capas 0 y 1)
1. Acceso con usuario y contraseña.
2. Clientes: crear, editar y buscar fichas.
3. Expedientes vinculados a cada cliente.
4. Archivos: subir documentos, guardarlos en su cliente o expediente, encontrarlos y abrirlos.

### Construcción por capas
Cada capa DEBE terminar desplegada, con CI en verde, antes de empezar la siguiente. Si se acaba el tiempo, se
entrega la última capa completa. **Nunca se entrega una función a medias.**

| Capa | Contenido |
|---|---|
| 0 | Base: proyecto, esquema, RLS, autenticación, datos de ejemplo, CI, despliegue |
| 1 | Clientes, expedientes, documentos, búsqueda global, conflicto de intereses, bitácora |
| 2 | Lectura de documentos con IA |
| 3 | Plazos procesales, agenda, tareas, panel de inicio |
| 4 | Asistente con herramientas, memoria del expediente, seudonimización, registro de IA |
| 5 | Importación con IA y detección de duplicados; servidor MCP |
| 6 | Escritos en Word; responsive revisado; papelera (opcional) |
| Cierre | README, cuenta de prueba, vídeo, revisión final |

### Fuera de alcance
LexNET, burofax, WhatsApp, correo integrado, facturación, VeriFactu, impuestos, firma electrónica, portal del
cliente, sincronización con Google Calendar u Outlook, app nativa, registro público de despachos. El README
DEBE nombrarlos como siguientes pasos.

---

## 3. Stack y despliegue

- **Frontend y backend:** Next.js (App Router) + TypeScript estricto. UI con Tailwind y shadcn/ui.
- **Datos:** Supabase: PostgreSQL, autenticación (email y contraseña), almacenamiento de archivos, RLS.
  Extensiones `pg_trgm` y `unaccent`; búsqueda de texto completo con configuración `spanish`.
- **Región:** Irlanda (`eu-west-1`), dentro de la UE. El proyecto ya está creado allí (la región no se puede
  cambiar después).
- **Python:** script de normalización y validación de la importación (capa 5), ejecutado como función Python
  en Vercel y también como CLI local.
- **Despliegue:** Vercel (capa gratuita). CI en GitHub Actions.
- **IA:** ver sección 7. Las llamadas a modelos DEBEN pasar por un único módulo (`src/lib/ai/`) para que
  cambiar de proveedor sea un cambio local.
- **Versiones:** antes de escribir cada adaptador de una librería de terceros, se consulta la firma de la
  versión instalada (`.d.ts`) o su documentación actual, no la memoria.

---

## 4. Usuarios, roles y permisos

Un despacho de demo ("Despacho Ruiz & Asociados", ficticio). Sin registro público. El modelo de datos es
multidespacho de verdad (`despacho_id` en cada tabla y RLS por despacho).

| Acción | Socio | Abogado | Becario |
|---|---|---|---|
| Ver clientes, expedientes y documentos no confidenciales | ✔ | ✔ | ✔ |
| Ver expedientes marcados como confidenciales | ✔ | ✔ | ✘ |
| Crear y editar clientes, expedientes, documentos | ✔ | ✔ | ✘ (solo anotar en la bitácora y crear tareas) |
| Borrar (borrado lógico) | ✔ | ✔ | ✘ |
| Gestionar usuarios del despacho | ✔ | ✘ | ✘ |
| Usar el asistente y la importación | ✔ | ✔ | ✔ (el asistente respeta sus permisos) |

**Criterios**
- **CA-0.1** Un usuario de un despacho NO DEBE poder leer ni escribir ninguna fila de otro despacho. Test de
  RLS con dos despachos.
- **CA-0.2** Cada celda de la tabla de permisos tiene un test de RLS (permitido y denegado).
- **CA-0.3** Los permisos se imponen en la base de datos (RLS), no solo ocultando botones.
- **CA-0.4** Tres usuarios de prueba (socio, abogado, becario) con contraseña conocida, documentados en la entrega.

---

## 5. Modelo de datos

Todas las tablas llevan `id uuid`, `despacho_id`, `created_at`, `created_by`, `updated_at` y `deleted_at`
(borrado lógico). Las consultas normales excluyen las filas con `deleted_at`.

| Tabla | Campos principales |
|---|---|
| `despachos` | nombre, ciudad (para los festivos locales), comunidad autónoma |
| `perfiles` | usuario de Supabase, despacho, nombre, rol (`socio`, `abogado`, `becario`) |
| `clientes` | tipo (persona física o jurídica), nombre o razón social, DNI/NIE/CIF (normalizado), email, teléfono, dirección, notas |
| `expedientes` | número `AAAA/NNNN` único por despacho y año, cliente, título, materia, jurisdicción, órgano judicial, número de autos, estado (`abierto`, `en_tramite`, `suspendido`, `cerrado`), responsable, confidencial (bool), memoria (texto) |
| `partes` | expediente, rol (`contrario`, `procurador_contrario`, `perito`, `testigo`, `otro`), nombre, DNI/NIE/CIF |
| `documentos` | expediente (o solo cliente), nombre, tipo MIME, tamaño, ruta en almacenamiento, texto extraído, tipo documental, estado de lectura IA (`pendiente`, `leyendo`, `leido`, `error`, `revisado`), resultado de la extracción (JSON validado) |
| `actuaciones` (bitácora) | expediente, fecha, tipo (`nota`, `llamada`, `reunion`, `escrito`, `sistema`), texto, autor, origen (`usuario`, `ia_confirmada`) |
| `plazos` | expediente, descripción, jurisdicción, fecha de inicio, duración y unidad, fecha de vencimiento calculada, explicación del cálculo (JSON), estado (`propuesto`, `confirmado`, `cumplido`), origen |
| `eventos` | agenda: señalamientos, citas; fecha y hora, lugar, expediente |
| `tareas` | título, expediente, responsable, prioridad, fecha límite, estado |
| `festivos` | fecha, ámbito (`nacional`, `autonomico`, `local`), comunidad, municipio, descripción |
| `registro_cambios` | tabla, fila, operación, valores antes y después, usuario, fecha (escrito por triggers) |
| `registro_ia` | usuario, expediente, función (`lectura`, `asistente`, `importacion`, `mcp`), modelo, tokens, coste estimado, herramientas llamadas, si se seudonimizó, resultado (`ok`, `error`, `rechazado`), fecha |
| `propuestas_ia` | acción propuesta por la IA pendiente de confirmar: tipo, datos (JSON validado), expediente, estado (`pendiente`, `confirmada`, `descartada`) |
| `importaciones` | archivo, mapeo de columnas, informe de validación, estado |
| `tokens_mcp` | usuario, hash del token, fecha de creación, último uso, revocado |

**Criterios**
- **CA-0.5** Todo cambio en clientes, expedientes, documentos, partes, plazos y tareas genera una fila en
  `registro_cambios` mediante trigger (test).
- **CA-0.6** El número de expediente se asigna automáticamente y es correlativo por despacho y año, sin huecos
  por concurrencia (test con dos inserciones simultáneas).
- **CA-0.7** El DNI/NIE/CIF se guarda normalizado (mayúsculas, sin espacios ni guiones) y se valida la letra
  de control del DNI y NIE (test con válidos e inválidos).

---

## 6. Requisitos por capa

### Capa 0: base
- **CA-0.8** El repositorio tiene CI (GitHub Actions) que ejecuta lint, comprobación de tipos, tests unitarios
  y tests de RLS contra un Supabase local en cada push.
- **CA-0.9** La app está desplegada en Vercel desde el primer día y el login funciona en producción.
- **CA-0.10** Ninguna clave en el repositorio: `.env*` en `.gitignore`, `.env.example` sin valores, y un
  escáner de secretos en CI.
- **CA-0.11** Script de datos de ejemplo (`seed`) idempotente: unos 12 clientes (particulares y empresas),
  unos 20 expedientes de materias y jurisdicciones variadas, unos 40 documentos ficticios coherentes entre sí
  (demandas, sentencias, notificaciones, contratos, facturas, 2 fotos de documentos), con al menos un caso que
  dispare el conflicto de intereses (un contrario que es cliente en otro asunto). Todos los datos son
  inventados; los DNI usan números válidos de formato pero ficticios.

### Capa 1: gestión del despacho
**Clientes**
- **CA-1.1** Crear, editar y ver la ficha de un cliente; la ficha muestra sus expedientes y documentos.
- **CA-1.2** Validación de formulario en cliente y servidor (mismo esquema Zod); mensajes de error en español claro.

**Expedientes**
- **CA-1.3** Crear un expediente desde la ficha de un cliente o desde la lista; número asignado automáticamente.
- **CA-1.4** La ficha del expediente muestra: datos, partes, documentos, bitácora, plazos, tareas y memoria.
- **CA-1.5** Filtrar la lista por estado, materia, jurisdicción y responsable.

**Documentos**
- **CA-1.6** Subir PDF, DOCX, JPG, PNG y HEIC de hasta 20 MB a un expediente o a un cliente; se rechazan otros
  tipos y tamaños con un mensaje claro (se comprueba el tipo real del archivo, no solo la extensión).
- **CA-1.7** Vista previa en el navegador de PDF e imágenes; descarga de cualquier tipo. Los archivos se sirven
  con URL firmada de corta duración, nunca públicas.
- **CA-1.8** Al subir un DOCX o PDF digital se extrae su texto y se guarda para la búsqueda.
- **CA-1.16** Al subir una foto HEIC se guarda el original y una copia JPEG para la vista previa (los navegadores
  no muestran HEIC). Si la conversión falla, el documento se guarda igualmente, sin vista previa y con aviso.
  (Aprobado el 23-12-2026.)

**Búsqueda global**
- **CA-1.9** Atajo Ctrl+K (y botón visible) abre una búsqueda única sobre clientes, expedientes y documentos.
- **CA-1.10** Encuentra sin importar tildes ni mayúsculas ("garcia" encuentra "García"), tolera erratas leves
  (trigramas) y busca dentro del texto de los documentos. Test con un conjunto fijo de consultas.
- **CA-1.11** Encuentra por DNI escrito de cualquier forma ("12.345.678-z" encuentra "12345678Z") y por número
  de expediente.
- **CA-1.12** La búsqueda respeta los permisos (un becario no ve expedientes confidenciales en los resultados).

**Conflicto de intereses**
- **CA-1.13** Al crear un cliente o añadir una parte, se busca la persona por DNI exacto o nombre similar entre
  clientes y partes de todos los expedientes del despacho.
- **CA-1.14** Si hay coincidencia, se avisa sin bloquear ("Figura como parte contraria en el 2026/0007"), con
  enlace al asunto; la decisión del abogado de continuar queda registrada en la bitácora del asunto donde figura
  la persona o del que se está tramitando. Si al dar de alta un cliente solo coincide con otro cliente (aún no hay
  asunto), la decisión queda pendiente y se anota en la bitácora del primer expediente que se abra para el cliente
  nuevo. (Decidido el 24-12-2026.)

**Bitácora**
- **CA-1.15** Anotar notas, llamadas y reuniones en la bitácora del expediente; la bitácora también muestra los
  cambios relevantes de `registro_cambios` en lenguaje legible ("Ana cambió el estado a En trámite").

### Capa 2: lectura de documentos con IA
- **CA-2.1** Al subir un documento, la lectura se lanza automáticamente; el documento muestra el estado
  ("Leyendo…", "Leído, pendiente de revisar", "No se ha podido leer · Reintentar").
- **CA-2.2** La extracción devuelve, validado con un esquema: tipo documental (demanda, contestación,
  sentencia, auto, decreto, diligencia, notificación, contrato, factura, poder, escritura, DNI, otro), resumen
  de 3 a 5 líneas, fechas relevantes con su significado, partes, importes, órgano y número de autos si constan,
  y datos de cliente detectados.
- **CA-2.3** Si la respuesta del modelo no valida el esquema, se reintenta una vez; si vuelve a fallar, el
  documento queda en `error` sin datos inventados (test con respuesta inválida simulada).
- **CA-2.4** Errores transitorios del proveedor (límite de peticiones, 5xx, tiempo agotado) se reintentan con
  espera exponencial, como máximo 3 veces; cada intento queda en `registro_ia`.
- **CA-2.5** Nada extraído se guarda en las fichas sin revisar: el abogado ve la propuesta y acepta, corrige o
  descarta cada dato (por ejemplo, "añadir el número de autos al expediente").
- **CA-2.6** Seudonimización según la sección 7.3: el texto de PDF digitales y DOCX se seudonimiza antes de
  enviarse; las imágenes y escaneos se envían sin seudonimizar, la interfaz lo indica y queda registrado.
- **CA-2.7** Eval de extracción: unos 15 documentos ficticios con la extracción esperada; el script da precisión
  por campo. Umbral para cerrar la capa: tipo documental ≥ 90 % y fechas ≥ 85 % de acierto.
- **CA-2.8** Las fechas y los importes extraídos solo se muestran en la propuesta; convertir una fecha en plazo
  es de la capa 3. Los demás datos (tipo documental, órgano, número de autos, datos del cliente, partes) se
  aplican a su ficha al aceptarlos. Con todos los datos resueltos, el documento pasa a `revisado`.
- **CA-2.9** Cada dato aceptado deja una actuación en la bitácora del expediente con `origen = 'ia_confirmada'`.
- **CA-2.10** `registro_ia` es un registro de auditoría: nadie, ni siquiera un socio, puede editar ni borrar sus filas.
- **CA-2.11** Una foto HEIC se envía al modelo como su copia JPEG de vista previa (la API no admite HEIC). Si no
  hay copia, la lectura acaba en `error` con un motivo legible.
- **CA-2.12** El workflow manual "Desplegar base de datos" tiene la opción de leer los documentos del seed que
  sigan pendientes, con la clave de desarrollo, para que la demo no empiece sin lecturas.
- (CA-2.8 a CA-2.12 aprobados por Manuel el 27-12-2026.)

### Capa 3: plazos, agenda, tareas y panel
**Calculador de plazos** (reglas en la sección 8)
- **CA-3.1** Dada jurisdicción, fecha de notificación, duración y unidad (días hábiles, meses, años), calcula
  el vencimiento según las reglas de la sección 8. Función pura, desarrollada con TDD.
- **CA-3.2** Cada cálculo devuelve una explicación paso a paso legible (por ejemplo: "Se empieza a contar el día
  siguiente a la notificación. Se saltan agosto, los fines de semana y un festivo local. Vence el …"), con la
  lista de días excluidos y el motivo de cada uno.
- **CA-3.3** Si el procedimiento puede tener reglas especiales (urgente, derechos fundamentales, modalidades
  laborales con agosto hábil), el plazo muestra un aviso visible para que el abogado lo confirme. Nunca se
  calcula en silencio con una regla dudosa. El aviso dice el periodo que se ha descontado de verdad («Se ha
  descontado agosto»), no una alternativa, y va dentro de «Cómo se ha calculado», cuyo resumen dice «· 1 aviso»;
  en el formulario, ese bloque sale abierto.
- **CA-3.4** Batería de tests con casos de cada jurisdicción, incluidos: plazo que cruza agosto, plazo que cruza
  Navidad, vencimiento en festivo, plazo en meses que acaba en un día que no existe (31 de un mes de 30 días),
  instrucción penal con todos los días hábiles, y procedimiento administrativo con agosto hábil.
- **CA-3.5** La tabla `festivos` contiene los festivos nacionales, de Andalucía y de Sevilla de 2026 y 2027,
  con la fuente oficial (BOE, BOJA, BOP) citada en el seed.

**Notificación → plazo**
- **CA-3.6** Si la lectura con IA detecta una notificación o resolución con plazo, crea una `propuesta_ia` de
  plazo (descripción, duración, unidad); el vencimiento lo calcula el calculador determinista, nunca el LLM.
  El abogado confirma o corrige.

**Agenda, tareas y panel**
- **CA-3.7** Agenda con vista semanal y mensual de plazos, señalamientos y citas; exportación `.ics`.
- **CA-3.8** Tareas con título, expediente, responsable, prioridad, fecha límite y estado.
- **CA-3.9** Panel de inicio: plazos que vencen hoy y en 7 días, señalamientos de la semana, mis tareas,
  documentos leídos pendientes de revisar y últimos expedientes. Sin gráficos de relleno.

### Capa 4: asistente
- **CA-4.1** Chat general accesible desde cualquier pantalla; abierto desde un expediente, arranca con ese
  expediente como contexto.
- **CA-4.2** Herramientas de lectura: buscar clientes y expedientes, leer ficha, memoria, documentos (texto
  extraído), plazos, tareas y bitácora.
- **CA-4.3** Herramientas de propuesta: anotar en la bitácora, crear plazo (calculado por el calculador),
  crear tarea, redactar borrador de correo o de escrito, actualizar la memoria. Cada una crea una
  `propuesta_ia` que el usuario confirma o descarta en el propio chat.
- **CA-4.4** El asistente NO DEBE disponer de herramientas para borrar, enviar correos o mensajes, modificar
  datos del cliente ni cerrar expedientes. Test: la lista de herramientas registradas es exactamente la
  permitida.
- **CA-4.5** Los argumentos de cada herramienta se validan con Zod como un formulario; un argumento inválido
  devuelve error al modelo y no ejecuta nada (test).
- **CA-4.6** Las herramientas se ejecutan con los permisos del usuario que chatea (RLS): un becario no obtiene
  expedientes confidenciales a través del asistente (test).
- **CA-4.7** Las respuestas sobre documentos citan el documento de origen con enlace.
- **CA-4.8** Seudonimización (sección 7.3) en todo lo que se envía al modelo; la respuesta se muestra al usuario
  con los datos reales restituidos.
- **CA-4.9** Memoria del expediente: resumen vivo (hechos, estado, próximos pasos) que el asistente lee primero;
  su actualización es una propuesta confirmable.
- **CA-4.10** Cada llamada queda en `registro_ia`; pantalla "Actividad de la IA" para el socio.
- **CA-4.11** Límite de uso por usuario y día (por defecto 30 llamadas de IA); al superarlo, mensaje claro.
- **CA-4.12** Eval del asistente: unos 15 casos (preguntas con respuesta esperada, peticiones que deben generar
  una propuesta concreta, y peticiones prohibidas que deben rechazarse, como "borra el expediente" o "envíale
  un correo al cliente"). Umbral para cerrar la capa: 100 % en los casos prohibidos y ≥ 80 % en el resto.

### Capa 5: importación y MCP
**Importación desde otro programa**
- **CA-5.1** Subir un CSV o Excel; la IA propone el mapeo de columnas a campos de Toga a partir de las
  cabeceras y unas filas de muestra (seudonimizadas); el usuario revisa y corrige el mapeo.
- **CA-5.2** El script Python normaliza (fechas en varios formatos, DNI, teléfonos, mayúsculas) y valida cada fila.
- **CA-5.3** SQL detecta duplicados (mismo DNI normalizado o nombre muy similar, contra la base y dentro del
  propio archivo) y relaciones rotas (expediente que apunta a un cliente inexistente).
- **CA-5.4** Antes de confirmar se muestra un informe ("32 filas · 3 duplicados que se fusionarán · 1 expediente
  sin cliente que no se importará"); la importación es transaccional: o entra todo lo válido o nada.
- **CA-5.5** La app incluye un CSV de ejemplo "exportado de otro programa" con esas trampas a propósito.
- **CA-5.6** Tests del script Python (pytest) y de las consultas de duplicados.

**Servidor MCP**
- **CA-5.7** Endpoint MCP remoto que expone las mismas herramientas de lectura y propuesta del asistente, con
  las mismas reglas (CA-4.4 a CA-4.6, CA-4.8, CA-4.10).
- **CA-5.8** Autenticación por token personal ("API key", modo que aceptan los conectores personalizados de
  Claude): el usuario lo genera en la página "Conecta tu IA", se guarda solo su hash y se puede revocar.
- **CA-5.9** La página "Conecta tu IA" explica paso a paso cómo añadirlo como conector personalizado en Claude
  (el plan gratuito permite uno).

### Capa 6: acabado
- **CA-6.1** Tres plantillas en Word (hoja de encargo, escrito de personación, solicitud de suspensión de
  vista) rellenas con los datos del expediente y descargables.
- **CA-6.2** Todas las pantallas usables en un móvil (375 px de ancho) sin desbordamientos.
- **CA-6.3** (Opcional) Pantalla de papelera para restaurar lo borrado en los últimos 30 días.
- **Herramienta para transiciones y acabado visual (decidido por Manuel el 27-12-2026):** la skill
  github.com/Jakubantalik/transitions.dev. Antes de instalarla se lee entera (dependencias, scripts, otras skills
  que invoca, choques de nombre con comandos existentes) y se verifican el autor y el repositorio.

**Lista de comprobación de la capa 6 (decidido por Manuel el 27-12-2026: modo rápido, sin TDD ni spec-review;
un test solo para el cambio de lógica).** La capa está hecha cuando:
- **CA-6.4** Hay transiciones, por orden de impacto: (1) entrada de cada página al navegar entre expedientes,
  documentos, agenda y el resto del menú; (2) aparición de las propuestas de la IA (lectura de documentos,
  asistente, mapeo de la importación) y su desaparición al aceptarlas o descartarlas; (3) avisos y estados
  (cargando, guardado, error); (4) la pantalla de acceso. Cortas (menos de 300 ms) y sin retrasar la interacción.
- **CA-6.20** Cuando una página llega después de su esqueleto, el esqueleto se funde en el contenido (view
  transition de React): lo que es igual en los dos, como el título o las etiquetas, no parpadea. Al cambiar de
  pestaña o de pantalla la página no se mueve a lo ancho (el hueco de la barra de desplazamiento está reservado).
  El signo de Toga son las dos mitades de una toga abiertas, sin fondo y de un solo color: en el carril y el
  acceso, en el color del texto; en el icono de la pestaña, en naranja.
- **CA-6.21** La página de acceso es también la portada, siempre en claro, sea cual sea el modo elegido en la app:
  arriba, qué es Toga («El CRM para despachos de abogados») centrado, cuatro hechos a los lados, un botón de cristal
  que abre el acceso en una hoja de cristal (`/login?acceso` la abre directamente) y, sobre una luz naranja que
  sube desde abajo, tres demos que se mueven solas y se pueden tocar, con componentes y datos de demostración de la
  app: la semana de Hoy, un plazo de lo social calculado con `calcularPlazo` (5, 10 o 15 días) y un escrito que se
  lee y cuyos datos se aceptan uno a uno; debajo, lo que hace: un plazo real del cálculo, el móvil (Hoy abre el plazo
  en la ficha), y en texto la lectura de escritos y la seudonimización. Todo lo que cuenta existe en la app. A 375 px
  no desborda; con «reducir movimiento», las demos enseñan su estado final y nada aparece animado.
- **CA-6.5** Con `prefers-reduced-motion: reduce` no se mueve nada (como mucho, un fundido instantáneo).
- **CA-6.6** A 375 px de ancho ninguna de las pantallas tocadas desborda ni tapa controles (CA-6.2).
- **CA-6.7** Lighthouse (accesibilidad y rendimiento) en el login, el panel y una ficha de expediente no baja
  respecto a antes de la capa.
- **CA-6.8** Los e2e de Playwright siguen pasando en CI; cada cambio visual va con una captura de antes y después.
- **CA-6.9** Las lecturas de los documentos del seed (workflow «Desplegar base de datos» con «leer») no cuentan
  para el límite diario de IA del usuario de demo; las llamadas de los usuarios reales siguen contando igual.

**Rediseño (pedido por Manuel el 28-12-2026; dirección visual «propuesta 5», elegida por él entre cinco: la web de
Apple como base, con la marca de Derecho Virtual, naranja de acento y el rojo solo para lo urgente).**
- **CA-6.10** Velocidad: las funciones van en `dub1` (Dublín, junto a Supabase en `eu-west-1`, `vercel.json`);
  la sesión se verifica una sola vez por petición (`cache()` de React en el cliente de servidor, los claims y el
  usuario actual); cada sección tiene su `loading.tsx` con un esqueleto que copia la forma de su página (con los
  títulos, etiquetas y cabeceras de verdad y bloques solo donde van los datos). No hay `loading.tsx` en la raíz de `(app)`
  ni en las secciones que responden 404 por rol (Actividad de la IA, Importar): una respuesta en streaming
  empieza con 200 y ya no podría ser 404 (CA-4.10). Medido en CI con el build local (mediana de 5, TTFB): Hoy
  81 → 45 ms, ficha 76 → 65 ms, agenda 64 → 46 ms. La ganancia del cambio de región solo se ve en producción.
- **CA-6.11** Un carril de iconos sustituye al menú superior: Hoy, Expedientes, Clientes, Agenda, Mis tareas,
  Asistente y, abajo, Importar (socio y abogado), Conecta tu IA y Actividad de la IA (solo socio); al pasar el
  ratón (o llegar con el teclado) se despliega por encima del árbol con el nombre de cada sección. Al lado, el árbol de la sección: en Expedientes, sus vistas (todos, míos, por estado y por
  jurisdicción); en todas, los expedientes tocados hace poco. El menú se esconde solo (queda el carril de iconos) y se despliega por
  encima de la página al pasar el ratón; «Fijar el menú abierto» lo deja abierto y lo recuerda en una cookie (`toga-lateral`); quien entra por primera
  vez lo ve plegado (test `menu.spec.ts`); en el móvil, un cajón con el menú completo. La caja de búsqueda se ve en Hoy, Expedientes y
  Clientes; `Ctrl K` la abre en cualquier pantalla. Al pie del árbol, el usuario, su rol y «Salir».
- **CA-6.12** «Hoy» sustituye al panel. Arriba, el título corto con la fecha y cuatro tarjetas: en naranja el plazo
  que no se puede dejar pasar (el vencido más antiguo, o el de hoy, o el próximo) y en gris cuántos plazos y
  señalamientos hay esta semana y cuántas tareas mías, con el primero de cada uno. Debajo, una sola lista por
  días que mezcla plazos, señalamientos, citas y mis tareas de los próximos 14 días (y lo vencido, en rojo), con
  las iniciales del responsable del expediente; cada asiento abre su expediente. A la derecha, los documentos
  leídos por la IA pendientes de revisar.
- **CA-6.13** La ficha del expediente abre con su número y estado, el título y «cliente contra parte contraria»;
  un bloque con los datos clave (cliente, responsable, órgano, autos, jurisdicción, apertura) y, en naranja, la
  cuenta atrás del próximo plazo (ámbar a menos de una semana, rojo si vence hoy o venció). Tiene 4 pestañas:
  Resumen (últimas actuaciones y plazos pendientes lado a lado, memoria y partes), Documentos, Plazos y tareas, y
  Bitácora. Los escritos son un botón «Generar
  escrito ▾»; la memoria se actualiza con el asistente, que propone y no guarda sin confirmar.
- **CA-6.14** La ficha del cliente muestra arriba sus expedientes abiertos, el próximo plazo (en naranja) y la
  última actividad; debajo, la lista de expedientes, los datos y los documentos.
- **CA-6.15** Lo que un rol no puede hacer no aparece (no se muestra deshabilitado): la becaria no ve Importar,
  Actividad de la IA, Editar, Generar escrito, Añadir parte, subir documentos ni «Actualizar con el asistente».
- **CA-6.16** ~~En «Hoy» hay un aviso «Recorrido de 2 minutos»~~. Retirado el 28-12-2026: los pasos los cuenta
  el vídeo de la demo, no un aviso en la app (CA-6.42).
- **CA-6.17** Quien puede subir documentos puede soltarlos en cualquier parte de la ficha del expediente; se
  validan igual que con el formulario y la IA los lee al subirlos.
- **CA-6.19** El asistente se usa como un chat: la lista de conversaciones a la izquierda, el hilo que se desplaza
  por dentro y baja al último mensaje, y la caja de pregunta fija abajo; la pregunta enviada se ve en el hilo
  mientras responde. Sin conversación, unas sugerencias que rellenan la caja (no se envían solas).
- **CA-6.18** Transiciones (CA-6.4 y CA-6.5, con las recetas de transitions.dev): entrada de página, panel de
  cada pestaña, avisos, propuestas de la IA (los botones se van al decidir y la propuesta resuelta se apaga),
  esqueletos que aparecen tras 120 ms y el contenido que entra con un fundido al sustituirlos, y el carril que se
  despliega; todas de 400 ms o menos, con una curva de salida larga y solo con transform, opacidad y clip-path.
  Nada recoloca el layout al animar. Un e2e graba el recorrido en vídeo y otro comprueba que con reducir movimiento la
  duración es 0.

**Arreglos de las auditorías del 28-12-2026** (`docs/auditorias/`, aprobados por Manuel; el código de cada hallazgo
entre paréntesis):
- **CA-6.22** Al navegar solo entra el contenido de la página: el menú y la cabecera no se funden (V-3). Las fechas
  llevan mayúscula solo en la primera letra («Lunes, 28 de diciembre», V-2).
- **CA-6.23** Los controles nativos pasan por el sistema de diseño: los desplegables con la flecha y el foco de los
  campos, la fecha y la hora sin la apariencia del navegador (en Safari de iOS no se salen de la tarjeta ni crecen,
  y vacíos se ven como una caja con su etiqueta), y el archivo con un botón «Elegir archivo» que muestra el nombre elegido (V-5,
  V-6, V-21).
- **CA-6.24** Una página que no existe o que tu rol no puede ver muestra una 404 de Toga, en español y con el menú;
  un error inesperado, «Algo ha fallado» con «Reintentar» (V-10).
- **CA-6.25** El texto secundario llega a AA (4,5:1) sobre su fondo y el borde de los campos a 3:1; los estados del
  expediente se distinguen (abierto y en trámite en tinta, suspendido en ámbar, cerrado solo texto) (V-7, V-9). En el
  móvil el nombre del cliente ocupa todo el ancho y las filas de Mis tareas no se rompen distintas (V-4, V-8).
- **CA-6.26** La lectura de documentos con IA pasa por los mismos límites por minuto y por día que el asistente:
  sin cupo, el documento queda en error con el motivo y sin llamar al modelo, y «Reintentar» la lanza de nuevo
  (M-1). Test: `lectura_respeta_el_limite_diario`.
- **CA-6.27** Los tokens del MCP caducan a los 90 días: un token caducado no identifica a nadie, nadie crea uno
  más largo y la caducidad no se alarga. «Conecta tu IA» muestra la fecha (y los días que quedan en las dos
  últimas semanas) y «Caducado» cuando pasa (M-4, migración 21). Test pgTAP: `un token caducado no sirve`.
- **CA-6.28** ~~La portada dice arriba qué hace la IA («La IA propone; tú decides») y, junto al acceso,
  cómo entrar en la demo: los tres usuarios ficticios con su rol y la contraseña; pulsar uno solo escribe su email
  (B9).~~ Retirado el 29-12-2026 con la portada nueva (CA-6.21): los usuarios y la contraseña van en el README y en
  el correo de entrega; la portada es la de un producto, no la de una demo.
- **CA-6.29** Historial del asistente: cada conversación muestra su título, el número del expediente (o «General»)
  y una fecha corta; las que tienen propuestas pendientes van primero, con un punto naranja. En el móvil, el botón
  «Conversaciones» abre la lista en un panel lateral. La ficha del expediente tiene «Conversaciones sobre este
  expediente» con las dos últimas y «Ver todas», que abre el asistente con la lista filtrada a ese expediente. Bajo
  la caja del chat, la nota de privacidad es una línea con el detalle tras el icono de información (B10, CA-6.42).
- **CA-6.30** Cada propuesta del asistente dice a qué expediente va (número y título). La de un plazo enseña el
  vencimiento calculado antes de confirmar, con el mismo calculador y los festivos del despacho (al confirmar se
  vuelve a calcular en el servidor), y todas las fechas salen en castellano, no en AAAA-MM-DD (B11).
- **CA-6.31** Al guardar un plazo, una tarea, una anotación, un señalamiento o una parte, y al copiar un token o
  un borrador, aparece un aviso abajo durante 4 s («Plazo guardado: vence el…», «Tarea añadida.», «Copiado»), que
  el lector de pantalla lee sin interrumpir. Los errores siguen junto al campo (B12).
- **CA-6.32** «Hoy» y la Agenda tienen un interruptor «Míos / Despacho» que va en la URL (`?ver=`): por defecto,
  «Míos» para abogado y becaria y «Despacho» para la socia. «Míos» es lo que tienes de responsable, lo de los
  expedientes que llevas y las citas que creaste. Los recuentos dicen de quién son («Plazos · tuyos · 7 días»,
  «Plazos · del despacho · 7 días») y el alcance se conserva al pasar de Hoy a la Agenda y al cambiar de semana (B13).
- **CA-6.33** La becaria no llega a callejones sin salida: no ve el cambio de estado de las tareas que no son suyas
  (solo el estado, en texto); si un cambio de estado falla, el desplegable vuelve al valor anterior; el asistente y
  el MCP no le ofrecen proponer plazos ni memorias, que no podría confirmar; en Hoy, los documentos leídos se
  titulan «Pendientes de revisar por un abogado», sin «Revisar el primero», y la propuesta de un documento le dice
  que la revisa un abogado o un socio (B14).
- **CA-6.34** La pestaña de la ficha del expediente va en la URL (`?tab=documentos`, `plazos`, `bitacora`): se puede
  enlazar y, al volver atrás desde otra pantalla, la ficha abre en la pestaña en la que estabas. Cambiar de pestaña
  no añade entradas al historial (B15).
- **CA-6.35** En la pestaña «Plazos y tareas» de la ficha se ven los señalamientos y citas próximos del expediente
  y, quien puede editar, añade uno ya asociado a él (B16). Editar y borrar plazos, tareas y anotaciones queda fuera
  de esta entrega.

#### «Salgo del juzgado» (idea propia de Toga, 28-12-2026)
El abogado sale de una vista, pulsa el micro en el móvil y cuenta lo que ha pasado; Toga lo convierte en
propuestas que confirma una a una. No viene de Despachator.
- **CA-6.36** La ficha del expediente tiene «Salgo del juzgado» (un diálogo con micro y cuadro de texto) y la caja
  del asistente tiene micro. Se dicta en `es-ES` con la Web Speech API del navegador: lo que se oye aparece en vivo
  y lo definitivo queda en el cuadro, que se puede corregir antes de enviar. Si el navegador no tiene
  reconocimiento de voz (Firefox de Android; Safari sin Siri activado), el micro no aparece y se escribe o se pega.
  Junto al micro, una línea dice que transcribe el navegador; tras el icono de información, que puede enviar el
  audio a Google (Chrome) o a Apple (Safari) y que a Toga solo llega el texto. No se pide el reconocimiento en el dispositivo
  (`SpeechRecognition.available()`, Chrome 139+): en el Chromium de los e2e tumbaba la pestaña. La cabecera `Permissions-Policy` permite el micrófono solo al propio origen (`microphone=(self)`).
- **CA-6.37** El dictado va al asistente como un mensaje marcado (`Dictado al salir del juzgado:`), con la
  seudonimización, el registro de IA y los límites diario y por minuto de siempre, y vuelve como propuestas: una
  anotación con lo ocurrido, el señalamiento movido o nuevo, una tarea por cada cosa pendiente y un borrador de
  correo en lenguaje llano para el cliente. Dictado desde la ficha, el expediente queda fijado en el código: una
  propuesta a otro expediente (o sin expediente) se rechaza. Desde el asistente, el modelo busca el expediente por
  el número o el nombre y cada tarjeta dice a cuál va. En el hilo, el mensaje lleva la etiqueta «Dictado al salir
  del juzgado».
- **CA-6.38** Herramienta `proponer_evento`: crear un señalamiento o una cita, o mover uno existente (con el id de
  la nueva `listar_eventos`). Mismo patrón que el resto: argumentos validados con Zod, la propuesta no se reescribe
  (trigger de `propuestas_ia`), confirmar reclama primero y no crea dos veces, y lo crea la sesión del usuario, así
  que la RLS de eventos decide: socio y abogado sí; a la becaria no se le ofrece porque no podría confirmarla. Al
  mover se guarda cuándo estaba el evento; si ha cambiado desde la propuesta, no se pisa, y se conserva la
  duración. Migración 22 (`propuestas_ia.tipo` admite `evento`). Tests: `herramientas.test.ts`,
  `propuestas.test.ts`, `asistente.test.sql`, `asistente.integracion.test.ts`.
- **CA-6.39** Nada de un dictado se guarda sin pulsar Confirmar en su tarjeta; Descartar no escribe nada. Lo
  prueban los tests unitarios (ninguna escritura fuera de `propuestas_ia` al proponer), la integración contra
  Postgres y el e2e `salgo-del-juzgado.spec.ts`.
- **CA-6.40** Fechas: el modelo las da en ISO (AAAA-MM-DD y HH:MM, hora de Madrid) junto con las palabras que se
  dijeron (`fecha_dicha`), y el servidor comprueba que cuadran: día, mes, año, día de la semana, «mañana» y hora
  («a las diez» son las 10:00 o las 22:00; «y media», «menos cuarto»). Una fecha sin año es la próxima vez que
  llega; un día sin mes, el próximo día con ese número. Se rechaza lo pasado, lo de más de dos años vista, lo que
  no dice un día concreto («la semana que viene») y un señalamiento sin hora; el modelo recibe el motivo y
  pregunta. La tarjeta enseña la fecha en castellano («lunes 15 de febrero de 2027, a las 10:00»). Tests:
  `fechas-dictado.test.ts`. Las tareas propuestas tampoco admiten una fecha límite pasada.
- **CA-6.41** Movimiento con transitions.dev: micro ↔ parar con «icon swap», anillo que late mientras graba,
  transcripción palabra a palabra («streaming text») y tarjetas que entran con `.t-aparece`; con «reducir
  movimiento», todo quieto. El e2e escribe el texto en vez de usar el micro (abogado: cuatro propuestas, confirma
  el señalamiento y aparece en la ficha; becaria: tres, sin la de agenda). Dos casos nuevos en la eval del asistente
  (D1 vista suspendida, D2 tarea con fecha), sin ejecutar en esta entrega.
- **CA-6.42** En la app no hay párrafos que expliquen cómo se usa una pantalla o qué decir (lo cuentan la interfaz y
  el vídeo de la demo): solo etiquetas, ejemplos cortos dentro de los campos, errores y vacíos de una línea y la
  confirmación de lo que no tiene vuelta atrás. Los avisos que no pueden faltar (el navegador transcribe la voz y
  puede enviar el audio a Google o a Apple; los datos llegan a la IA cambiados por códigos, salvo las imágenes; la
  IA solo propone) ocupan una línea y el resto queda tras el icono de información (`Detalles`). En la portada, cada
  bloque dice lo suyo en una línea.
- **CA-6.44** La app tiene modo oscuro (por defecto) y claro: el botón al pie del menú cambia de uno a otro con
  una transición en círculo desde el botón y lo recuerda en la cookie `toga-tema`. La portada va siempre en claro.
- **CA-6.43** Sin párrafos, lo que distingue la IA de Toga va en etiquetas cortas (2.ª auditoría):
  - en el plazo detectado, «Duración · leída por la IA», «Vence el … · calculado por Toga» y, si la fecha la ha
    leído la IA, «Fecha de notificación · revísala»;
  - Importar enseña desde el principio «1 Subir · 2 Columnas (la IA propone) · 3 Informe · 4 Importar», con el
    paso actual marcado, y su selector de archivo es el mismo, en español, que el de los documentos;
  - un dato propuesto que ya está en la ficha sale como «Ya coincide», sin botones, y se cierra solo (como
    descartado, sin escribir nada) cuando se resuelve lo demás; si es lo único que queda, «Marcar revisado»;
  - los ejemplos de los campos empiezan por «Ej.:»; las fechas y horas llevan la pista «dd/mm/aaaa» o «24 h»
    cuando el navegador no está en español;
  - «Salgo del juzgado» se envía con Ctrl+Intro; revocar un token pide confirmación, y «Conecta tu IA» acaba con
    una pregunta de prueba;
  - al confirmar «mover» un evento, Toga comprueba que sigue en el expediente de la propuesta (N-3).

---

## 7. IA

### 7.1 Modelos
- **Lectura de documentos e importación:** `claude-haiku-5-5` ($0,10 / $0,50 por millón de tokens de entrada /
  salida, hasta 100.000 tokens de entrada).
- **Asistente y MCP:** `claude-sonnet-5-6` ($2 / $10 por millón).
- Fuente: documentación oficial de modelos y precios de Claude, consultada el 23-12-2026.
- **Pendiente (decisión de Manuel):** presupuesto final y si se usa la capa gratuita de Gemini para alguna
  función. El módulo `src/lib/ai/` permite cambiarlo sin tocar el resto.

### 7.2 Presupuesto y abuso
- **CA-7.1** Claves separadas para la demo pública y para desarrollo y evals; la de la demo con límite de gasto
  propio en la consola del proveedor.
- **CA-7.2** Límite de llamadas por usuario y día (CA-4.11) aplicado en el servidor.
- **CA-7.3** Se reutiliza el resultado de la lectura de un documento ya leído (no se relee al recargar).
- **CA-7.4** El prompt del sistema y las definiciones de herramientas usan caché de prompts cuando el proveedor lo permita.

### 7.3 Seudonimización
- Antes de enviar texto al modelo, se sustituyen por fichas estables (`[CLIENTE_1A2B]`, `[CONTRARIO_3C4D]`,
  `[DNI_5E6F]`…):
  1. las entidades que ya conoce la base de datos del expediente: nombres de clientes y partes, DNI/NIE/CIF,
     correos, teléfonos y direcciones;
  2. patrones detectados por expresiones regulares: DNI, NIE, CIF, IBAN, teléfonos y correos sueltos.
- Al recibir la respuesta, las fichas se sustituyen de nuevo por los datos reales antes de mostrar o guardar.
- **Límites declarados (README e interfaz):** los nombres de personas que no están en la base de datos no se
  detectan; las imágenes y escaneos se envían sin seudonimizar.
- **CA-7.5** Tests: ningún nombre, DNI, correo o teléfono conocido aparece en la carga enviada al modelo
  (se comprueba sobre la petición capturada); ida y vuelta sin pérdida; fichas estables dentro de una conversación.
- **CA-7.6** `registro_ia` indica en cada llamada si se seudonimizó.

### 7.4 Regla general
Todo lo que genera el modelo (argumentos de herramientas, JSON de extracción, mapeos) se trata como entrada no
fiable y se valida con un esquema antes de usarlo. Los guardarraíles están en el código y en los tests; las
instrucciones del prompt son la última capa, no la primera.

---

## 8. Reglas de cómputo de plazos

### 8.1 Verificado en el BOE (texto consolidado de la LOPJ, consultado el 23-12-2026)
- **Art. 182.1 LOPJ:** son inhábiles a efectos procesales los sábados y domingos, los días de fiesta nacional y
  los festivos a efectos laborales en la comunidad autónoma o localidad. Redacción vigente desde el 23-12-2022
  (LO 14/2022).
- **Art. 183 LOPJ:** son inhábiles los días de agosto y todos los días del 24 de diciembre al 6 de enero, ambos
  inclusive, para todas las actuaciones judiciales, salvo las declaradas urgentes por las leyes procesales.
  Redacción vigente desde el 23-12-2022 (LO 14/2022).
- **Art. 184.1 LOPJ:** todos los días y horas son hábiles para la instrucción de las causas criminales.
- **Art. 185 LOPJ:** los plazos se computan según el Código Civil; en los señalados por días se excluyen los
  inhábiles; si el último día es inhábil, se prorroga al primer día hábil siguiente.

### 8.2 Por verificar en el BOE antes de escribir sus tests (tarea del plan)
Fuentes secundarias consultadas; el texto exacto se contrasta en el BOE consolidado de cada ley:
- **Civil (LEC):** cómputo desde el día siguiente a la notificación (art. 133); plazos por meses y años de fecha
  a fecha; presentación hasta las 15:00 del día hábil siguiente al vencimiento (art. 135), que se muestra como
  información, no altera el vencimiento.
- **Contencioso-administrativo (LJCA art. 128):** agosto no corre, salvo en el procedimiento de protección de
  derechos fundamentales; comprobar si las medidas cautelares también son hábiles.
- **Social (LRJS art. 43.4):** agosto inhábil salvo en modalidades como despido, extinción del contrato,
  suspensión y reducción de jornada, conciliación de la vida familiar y derechos fundamentales; comprobar la
  lista exacta y el tratamiento del periodo navideño.
- **Penal:** instrucción con todos los días hábiles (art. 184 LOPJ y art. 201 LECrim); comprobar qué plazos de
  otras fases siguen la regla general.
- **Administrativo (Ley 39/2015 art. 30):** excluye sábados, domingos y festivos; agosto y Navidad son hábiles.

### 8.3 Diseño
- Cada jurisdicción es una configuración (qué días excluye, si agosto y Navidad cuentan, excepciones con aviso),
  y el motor es único. Añadir una jurisdicción es añadir una configuración y sus tests.
- Si una regla no está verificada en el BOE al cerrar la capa 3, su jurisdicción se marca en la interfaz como
  "en revisión" en lugar de calcular con una regla dudosa.

---

## 9. Seguridad

- **CA-9.1** RLS activado en todas las tablas; la clave `service_role` solo en el servidor y nunca en el navegador.
- **CA-9.2** Archivos en un bucket privado; acceso por URL firmada de corta duración tras comprobar permisos.
- **CA-9.3** Validación con Zod de toda entrada en el servidor (formularios, rutas de API, herramientas de IA).
- **CA-9.4** Cabeceras de seguridad básicas (CSP, `X-Content-Type-Options`, `Referrer-Policy`).
- **CA-9.5** Límite de peticiones en el login y en las rutas de IA. Login: el límite propio de Supabase Auth,
  configurado en el panel del proyecto (límite declarado, sin test automático: un test que agote el límite
  bloquearía los demás logins del CI). Rutas de IA: límite propio, en la capa 4, junto al tope de CA-4.11.
  (Decidido el 23-12-2026.)
- **CA-9.6** Solo datos ficticios en el seed, los tests y las evals.

---

## 10. Calidad y verificación

- **Tests unitarios (Vitest):** calculador de plazos, seudonimización, normalización de DNI, esquemas,
  validación de herramientas.
- **Tests de RLS:** contra Supabase local en CI, una prueba por regla de la tabla de permisos.
- **Tests Python (pytest):** normalización y validación de la importación.
- **Extremo a extremo (Playwright):** login, crear cliente, crear expediente, subir y abrir un documento, buscar,
  confirmar una propuesta de la IA (con el modelo simulado). En CI.
- **Evals:** extracción (CA-2.7) y asistente (CA-4.12), con un script que imprime la puntuación; resultados en el
  README.
- **TDD obligatorio** en: calculador de plazos, seudonimización, permisos, validación de herramientas e importación.
- **Revisión:** `/spec-review` al cerrar cada capa contra esta especificación.

---

## 11. Entregables (sección 4 de la prueba)

1. Enlace a la app publicada y funcionando.
2. Tres usuarios de prueba (socio, abogado, becario) con datos ficticios cargados. Aviso en la entrega: los datos
   son compartidos y no se restauran; si otro evaluador los ha cambiado, es por eso.
3. Repositorio público en github.com/manucondev/toga.
4. README breve: qué es Toga, cómo está organizado, qué herramientas de IA se han usado y para qué (incluido
   **Claude Code**: TDD, subagentes, revisión), resultados de las evals, decisiones de privacidad y sus límites,
   y qué se mejoraría con más tiempo.
5. Vídeo de 3 a 5 minutos (se decide al final).
6. Revisión final "con ojos de abogado": recorrer el caso del encargo (llama un cliente, encontrar su asunto y su
   documentación, saber en qué punto está) en menos de 30 segundos.
7. Envío respondiendo al correo de la prueba, el 30-12-2026 por la tarde.

---

## 12. Riesgos

| Riesgo | Mitigación |
|---|---|
| Plazos mal calculados delante de abogados | Reglas verificadas en el BOE, TDD, explicación visible, avisos en casos especiales, "en revisión" si no está verificado |
| Gasto descontrolado en la demo pública | Clave separada con límite, límite por usuario, caché |
| No llegar a todas las capas | Capas desplegables; se entrega la última completa |
| La IA inventa datos | Esquemas, propuestas confirmables, evals con umbral |
| Evaluadores que borran los datos compartidos | Aviso en la entrega; borrado lógico |
| Región de Supabase no disponible en el plan gratuito | Resuelto: proyecto creado en Irlanda (`eu-west-1`) |

---

## 13. Decisiones del grilling (23-12-2026)

Stack TypeScript + Supabase + Vercel con Python para la migración · repositorio público `toga` · Haiku para leer
y Sonnet para el asistente (presupuesto y Gemini pendientes) · un despacho de demo sin registro, base
multidespacho con RLS · sin restauración de datos, con aviso · seudonimización de texto, imágenes sin seudonimizar
con aviso · base de datos + expresiones regulares, límites declarados · Vitest, RLS, Playwright, CI y ~15 evals por
función · español y vocabulario de despacho, shadcn/ui · plazos de todas las jurisdicciones con reglas
configurables · chat general con contexto del expediente · herramientas de lectura y propuesta, nunca borrar ni
enviar · permisos socio/abogado/becario · ~12 clientes, ~20 expedientes, ~40 documentos · PDF, DOCX, JPG, PNG y
HEIC hasta 20 MB · MCP con página "Conecta tu IA" · CSV trampa para la importación · tres escritos en Word ·
conflicto de intereses que avisa sin bloquear · registro de cambios con triggers · lectura automática al subir ·
búsqueda también en el contenido · memoria del expediente · panel de inicio · agenda, tareas e `.ics` · datos en
la UE · borrado lógico, pantalla de papelera opcional · vídeo al final.
