# Auditoría de UX de Toga

28-12-2026, sobre `main` en `dc76772`. Solo lectura: código de `src/app` y `src/components`, spec, README, guion
del vídeo, capturas del artefacto `capturas` de CI (run 52345512962) y la portada pública en producción. Sin
sesión en vivo: los recuentos de clics salen del código y de las capturas, no de cronometrar a nadie.

Cómo se cuentan los clics: un clic o una tecla de atajo que cambia de pantalla o envía algo. Escribir en un campo
no cuenta como clic, pero cada campo que hay que rellenar se anota como «decisión».

---

## Top 10 por impacto

| # | Hallazgo | Pantalla | Sev. | Esfuerzo |
|---|---|---|---|---|
| 1 | La portada no dice cómo entrar en la demo ni enseña la IA arriba: quien evalúa llega a «Con el email y la contraseña que te ha dado el despacho» sin usuarios a la vista | Portada / acceso | alta | S |
| 2 | Lo que crea un abogado no se puede corregir ni quitar: no hay editar ni borrar de plazos, tareas, señalamientos, partes, anotaciones ni documentos (el README dice que el abogado puede «borrar») | Ficha del expediente, agenda | alta | M |
| 3 | Los señalamientos no se pueden asociar a un expediente desde la app y la ficha del expediente no los muestra: preparar una vista no tiene la vista en la ficha | Agenda, ficha del expediente | alta | M |
| 4 | La propuesta de plazo del asistente no dice a qué expediente va ni qué día vence; se confirma a ciegas, con fechas en formato `2026-12-10` | Asistente | alta | S |
| 5 | Callejones sin salida de la becaria: cambia el estado de una tarea ajena y falla (y el desplegable se queda con el valor nuevo), el asistente le propone plazos y memorias que no puede confirmar, y «Revisar el primero» la lleva a una propuesta sin botones que dice «nada se guarda hasta que lo aceptes» | Ficha, Hoy, documento, asistente | alta | M |
| 6 | «Hoy» mezcla alcances sin decirlo: plazos y señalamientos de todo el despacho, tareas solo tuyas. Javier no puede ver «lo mío de esta semana»; la tarjeta negra puede ser un plazo de otro | Hoy, agenda | alta | S |
| 7 | No hay avisos tras guardar: plazo, tarea, anotación y parte se guardan sin mensaje; solo el señalamiento dice «Añadido a la agenda». Copiar el token o un borrador tampoco avisa | Toda la app | media | S |
| 8 | Las pestañas de la ficha no van en la URL: ningún enlace lleva a «Plazos y tareas» o «Documentos», y al volver atrás se cae en «Resumen» | Ficha del expediente | media | S |
| 9 | Revisar un documento obliga a bajar para ver el original (la vista previa está debajo de la propuesta), a pulsar Aceptar dato a dato y, al terminar, no hay siguiente paso | Ficha del documento | media | M |
| 10 | En el móvil no se puede volver a una conversación del asistente; en ningún sitio se ven las conversaciones de un expediente desde su ficha (se guardan todas: falta el acceso, no la función) | Asistente, ficha | alta | S |

---

## Escenarios

### 1. Javier, 9:00: qué tengo hoy y esta semana

**Hoy: 0 clics** (entra en «Hoy»), **1 clic** para la semana completa (Agenda). **Propuesto: 0 clics**, con un
interruptor «Míos / Todo el despacho».

- Lo bueno: la tarjeta negra, los tres recuentos y la lista por días se leen de un vistazo. La lista de dos
  semanas responde a «esta semana» sin salir de la pantalla.
- Duda: «Plazos esta semana» y «Señalamientos» cuentan **todo el despacho** (`agendaEntre` no filtra por
  responsable), pero «Tareas tuyas» solo las suyas. Javier no sabe si «2 señalamientos» son suyos; en la captura de
  Ana, los de «JM» son de Javier. Las iniciales ayudan, pero obligan a leer fila por fila.
- Duda: las tarjetas «Plazos esta semana» y «Señalamientos» llevan a `/agenda` sin filtrar ni marcar nada: el clic
  no responde a la pregunta de la tarjeta.
- Falta: en la Agenda tampoco hay filtro por responsable, y la vista semanal pinta «Nada previsto» siete veces.
- Propuesta: interruptor «Míos / Despacho» en «Hoy» y en la Agenda (por defecto «Míos» para abogado y becaria,
  «Despacho» para la socia), y recuentos que digan de quién son («3 plazos tuyos esta semana»).

### 2. Llama un cliente: encontrarlo y decir cómo va su asunto en menos de 10 s

**Hoy: `Ctrl K` + apellido + `Intro` (1 atajo, 1 decisión) y 0–1 clics más.** Cabe en 10 s si el cliente tiene un
asunto abierto. **Propuesto: igual**, con búsqueda por teléfono.

- Lo bueno: la búsqueda sin tildes, el autofoco, las flechas y `Intro`; la ficha del cliente da arriba lo que se
  pregunta por teléfono (abiertos, próximo plazo, última actividad).
- No encuentra: **no se busca por teléfono** (la función `buscar` indexa nombre, documento y email). Con el número
  en la pantalla del móvil es lo primero que se teclea.
- Duda: en la ficha del cliente, el estado de cada asunto es una etiqueta («En trámite»), sin el próximo hito de
  ese asunto. Con dos asuntos abiertos, el «Próximo plazo» de arriba no dice de cuál hasta que lees el número.
- En el móvil, el teléfono del cliente no es un enlace `tel:`.
- Propuesta: teléfono en la búsqueda; en la lista de expedientes del cliente, el próximo plazo o señalamiento de
  cada uno en la misma fila.

### 3. Cliente nuevo con un documento: cliente → expediente → documento → aceptar lo leído → plazo

**Hoy: unos 16–20 clics y 3 formularios.** Clientes (1) → Nuevo cliente (1) → formulario (5–7 decisiones) →
Crear (1) → Nuevo expediente (1, cliente ya elegido, bien) → formulario (4 decisiones) → Crear (1) → pestaña
Documentos (1) → elegir archivo (1) → Subir (1) → enlace al documento (1) → esperar la lectura → Aceptar por cada
dato (tipo, órgano, autos, cliente, cada parte: 5–7 clics) → bajar al plazo detectado → fecha de notificación si
falta → Confirmar (1). **Propuesto: unos 9–10 clics.**

- Duda: se teclean los datos del cliente (DNI, dirección) que la IA va a leer después del documento. El orden
  natural en el despacho es al revés: «tengo este papel».
- Duda: después de crear el expediente se cae en «Resumen», no en «Documentos». El texto de la caja de subida
  avisa de que se puede soltar en la ficha, pero solo se ve si ya estás en la pestaña.
- Falta: un «Aceptar todo lo marcado» en la propuesta. Cada dato es un clic y un refresco.
- Falta: al terminar de revisar, ni «Volver al expediente» ni «Siguiente documento por revisar».
- Error de texto: en la tarjeta del plazo detectado falta un espacio: «…los festivos del despacho.Comprueba la
  fecha…» (`documentos/[id]/page.tsx`, la plantilla une dos frases sin espacio).
- Soltar varios archivos sube solo el primero, sin avisar del resto.
- Propuesta: tras crear el expediente, abrir la pestaña Documentos (con la pestaña en la URL, hallazgo T8);
  «Aceptar todos» con los conflictos de intereses como excepción; al acabar, un botón al siguiente paso.
  Más adelante: «Nuevo asunto desde un documento» (subir primero y que la propuesta rellene cliente y expediente).

### 4. Llega una notificación: calcular y guardar el plazo y verlo en la agenda

**Hoy, a mano: `Ctrl K` → expediente (1) → pestaña Plazos y tareas (1) → 3 decisiones (plazo, fecha,
duración) → Guardar (1) → Agenda (1) → flechas hasta la semana del vencimiento (1–4).** 5–8 clics.
**Propuesto: 4 clics**, con un enlace directo al día en la agenda.

- Lo bueno: el cálculo y «Cómo se ha calculado» aparecen mientras escribes; la jurisdicción viene del expediente.
- Duda: al guardar, el formulario se vacía y no dice nada. El plazo aparece en la lista de al lado, pero en el
  móvil la lista queda debajo, fuera de la vista. No sabes si se ha guardado.
- Falta: si el plazo vence en tres semanas, la Agenda abre en la semana actual y hay que avanzar a mano. No hay
  enlace «Ver en la agenda» que lleve a `?fecha=`.
- Falta: un plazo mal calculado (fecha equivocada) no se puede corregir ni quitar, solo «Marcar cumplido», que
  falsea el registro (hallazgo T2).
- La lista de plazos de la ficha repite el bloque de explicación debajo de cada plazo: con cuatro plazos, la
  pestaña es muy larga.
- Propuesta: aviso «Plazo guardado: vence el jueves 21 de enero · Ver en la agenda» con enlace a esa semana;
  editar y anular plazos (con motivo en la bitácora).

### 5. Preparar una vista: todo en una pantalla, escrito en Word y resumen del asistente

**Hoy: ficha (1) + «Generar escrito» (2) + «Preguntar al asistente» (1) + escribir la petición + `Intro`.** Unos
5 clics, pero sale de la ficha. **Propuesto: 4 clics, sin salir de la ficha para el resumen.**

- Falta lo principal: **la ficha no muestra los señalamientos** (solo carga plazos y tareas). La vista que se
  prepara no está en la ficha. Y desde la app no se puede asociar un señalamiento a un expediente: el formulario de
  la Agenda no tiene campo de expediente y no se usa en ninguna otra pantalla.
- Lo bueno: «Generar escrito ▾» con tres plantillas y los huecos resaltados.
- Duda: el asistente se abre en otra página. Para volver, el enlace del expediente o atrás, y la ficha se abre en
  «Resumen». Las sugerencias del chat con expediente no incluyen «Prepárame la vista» ni «Resume el expediente»,
  solo «Resume el último documento».
- Duda: descargar el escrito no da ninguna señal en la página (depende del navegador).
- Propuesta: «Próximo señalamiento» junto a la cuenta atrás de la ficha, y añadir un señalamiento desde la ficha
  (el componente ya acepta `expedienteId`); una sugerencia «Resumen para preparar la vista» cuando el chat lleva
  expediente.

### 6. Lucía (becaria): qué puede hacer, qué no ve y dónde se atasca

Lo que no puede hacer está oculto (CA-6.15 se cumple en el menú y en la ficha, según la captura). Pero quedan
callejones:

- **Tareas ajenas:** en «Plazos y tareas» ve el desplegable de estado de todas las tareas del expediente. Si cambia
  una que no es suya, la RLS lo rechaza y aparece «No puedes cambiar esta tarea…», pero el desplegable es no
  controlado y **se queda mostrando el estado nuevo**, que no se ha guardado (`components/tareas/tareas.tsx`).
- **Asistente:** las herramientas de propuesta no dependen del rol. Si Lucía pide «crea el plazo de contestación» o
  «actualiza la memoria», el asistente lo propone, ella pulsa Confirmar y recibe «No tienes permiso…». El asistente
  le ha ofrecido algo imposible.
- **Documentos por revisar:** «Hoy» le enseña «Leídos por la IA» y «Revisar el primero». En la ficha del documento
  ve la propuesta sin botones, con el texto «nada se guarda en las fichas hasta que lo aceptes». No dice que la
  revisión es de un abogado. (En el plazo detectado sí lo dice: «Un abogado o un socio puede confirmarlo».)
- **URL directa:** `/importar` y `/actividad-ia` dan el 404 por defecto de Next, en inglés.
- Propuesta: desactivar el desplegable de tareas ajenas o explicarlo; quitarle a la becaria las herramientas
  `proponer_plazo` y `proponer_memoria` (o que el asistente las convierta en «tarea para Javier»); en el
  documento, «Lo revisa un abogado o un socio»; ocultar «Leídos por la IA» o titularlo «Pendientes de revisar por un
  abogado»; un 404 propio.

### 7. Ana (socia): el lunes, vista del despacho y de la actividad de la IA

**Hoy: 0 clics para la agenda del despacho (sale en «Hoy» por el alcance mezclado) y 1 clic en «Actividad de
la IA»**, un icono abajo del carril que solo se nombra al pasar el ratón. **Propuesto: 1 clic, con un resumen
arriba.**

- Falta: una vista por persona (cuántos plazos y vencidos tiene cada abogado esta semana). «Hoy» los mezcla y
  no hay filtro.
- «Actividad de la IA» es una tabla de 200 llamadas con `modelo`, «Tokens 1234 / 567» y coste con cuatro decimales.
  Es un registro de auditoría, no una vista para la socia: no hay totales por semana, por persona ni por función,
  ni filtros, ni enlace al expediente. La función «MCP» sale con la sigla.
- Falta la cifra que más le importa a la socia (y al evaluador): **cuántas propuestas de la IA se aceptaron, se
  corrigieron o se descartaron**. Los datos existen (`revision` de cada extracción, `estado` de `propuestas_ia`).
- Propuesta: arriba de la tabla, cuatro cifras de los últimos 7 días (llamadas, coste en euros, propuestas
  aceptadas/corregidas/descartadas, llamadas sin seudonimizar), filtro por persona y función, y «Tokens» en una
  columna secundaria o en un `title`.

### 8. Importar un listado antiguo en CSV

**Hoy: Importar (1) → CSV de ejemplo (1, opcional) → elegir archivo (1) → Subir (1) → revisar el mapeo (0–n
decisiones) → Aplicar (1) → Importar lo válido (1) → Ver expedientes (1).** 6–7 clics. Está bien de clics.
**Propuesto: los mismos, con otro texto.**

- Jerga: «mapeo», «muestra enmascarada», «normaliza y valida», «(ninguna columna)». Un abogado entiende «qué columna
  de tu archivo corresponde a cada dato de Toga».
- El texto de entrada es un párrafo de cinco frases. Los pasos 1–2–3 solo aparecen al subir; antes no se ve cuántos
  hay.
- «Importar lo válido» crea de golpe clientes y expedientes sin deshacer y sin decir cuántos en el botón. El
  informe va antes, pero el botón debería repetir la cifra.
- El informe es una tabla de 4 columnas sin `overflow-x-auto`: a 375 px se aprieta.
- Al terminar solo enlaza a «Ver expedientes», no a los clientes creados.
- Propuesta: pasos numerados visibles desde el principio, «Importar 8 clientes y 10 expedientes» en el botón, el
  texto en lenguaje llano, y enlaces a lo creado.

### 9. Conectar su propia IA por MCP («Conecta tu IA»): ¿lo entiende un abogado?

**Hoy: Conecta tu IA (1) → nombre → Generar token (1) → Copiar (1) → en claude.ai, 4 pasos con 5 términos
técnicos.** **Propuesto: los mismos clics, menos jerga.**

- Jerga sin explicar: «token», «conector personalizado», «URL del servidor», «API key», «Authorization: Bearer».
  El título «Conecta tu IA» se entiende; lo de dentro no.
- La URL del servidor va en `<code>` sin botón de copiar; «Copiar» el token no da señal de copiado.
- **«Revocar» no pide confirmación** y no se puede deshacer: un clic y el Claude de ese portátil deja de
  funcionar.
- El campo del nombre solo tiene etiqueta para lectores de pantalla y acepta vacío.
- «Propuestas» lleva a una conversación del asistente; no se ve cuántas hay pendientes.
- Propuesta: «llave de acceso» en lugar de «token» en los títulos (con «token» entre paréntesis una vez), una frase
  de qué es MCP («la forma estándar de que Claude use otras aplicaciones»), botones de copiar con «Copiado», una
  confirmación al revocar, y «3 propuestas pendientes» junto a cada llave.

### 10. El evaluador entra por primera vez sin guía: ¿entiende qué es Toga y encuentra la IA?

**Hoy: portada → README para buscar usuario y contraseña → volver → Entrar → «Hoy».** Si no ha leído el README, se
queda en el acceso. **Propuesto: portada → Entrar como Javier → «Hoy» con el recorrido enlazado.**

- La portada dice «Con el email y la contraseña que te ha dado el despacho»: correcto para un cliente real, pero
  el evaluador no tiene despacho. Los usuarios de demo solo están en el README.
- La IA, que es lo que evalúa Derecho Virtual, no aparece en la primera pantalla: «Clientes, expedientes, plazos y
  documentos. Todo conectado en un solo lugar.» La IA aparece más abajo («La IA lee, tú decides»).
- En la portada, las tarjetas de ejemplo tienen botones «Aceptar» que parecen pulsables y no hacen nada.
- Dentro, el carril de iconos no tiene textos hasta pasar el ratón. El único elemento de IA del menú es «Asistente»
  (los títulos de grupo, como «IA», no se pintan). La lectura de documentos, la mejor función, está dentro de una
  pestaña de una ficha.
- El «Recorrido de 2 minutos» está bien, pero sus pasos no son enlaces («busca Jiménez», «En Documentos, abre
  uno»), y en el móvil queda al final de la página y habla de `Ctrl K`.
- Propuesta: en la portada, un bloque «¿Evalúas la demo?» con los tres usuarios y su rol (la contraseña ya es
  pública en el README; un botón que rellene el email, sin escribir la contraseña, si la auditoría de seguridad no
  lo veta); una frase de IA en el subtítulo de arriba; pasos del recorrido como enlaces directos (el expediente de
  Jiménez, su pestaña Documentos, el asistente con la pregunta ya escrita con `?pregunta=`).

---

## Hallazgos transversales

### Microcopia y etiquetas

| Pantalla | Problema | Cambio propuesto | Sev. | Esf. |
|---|---|---|---|---|
| Ficha del documento, plazo detectado | Falta un espacio: «…del despacho.Comprueba la fecha…» | Añadir el espacio en la plantilla | media | S |
| Asistente, propuestas | Fechas crudas («desde la notificación del 2026-12-10», «antes del 2026-12-30»); la anotación sale con el código de tipo (`${d.tipo}`) | Formatear con `fechaLegible` y `TIPOS_ACTUACION` | media | S |
| Pie del menú | «Ana Ruiz · Socio», «Lucía Ortega · Becario», mientras el README dice «Socia» y «Becaria» | Que la etiqueta del rol salga del perfil, o una forma neutra; que coincida con el README | baja | S |
| Asistente, Conecta tu IA | «fichas» significa dos cosas: la ficha del cliente y las sustituciones `[CLIENTE_1A2B]` | Llamar a las sustituciones «marcadores» o «seudónimos» | baja | S |
| Ficha, últimas actuaciones | «El sistema subió el documento…», «El sistema añadió a…»: el seed llena el Resumen de cambios técnicos y tapa las actuaciones de verdad | En «Resumen», solo actuaciones; los cambios, en la Bitácora; y «Toga» o el nombre de quien lo hizo en lugar de «El sistema» | media | S |
| Lista de plazos | Etiqueta «Propuesto por la IA» en un plazo que un abogado confirmó | «Detectado por la IA, confirmado por Javier Morales» | baja | S |
| Actividad de la IA | «Tokens», `modelo`, «MCP», coste en dólares con 4 decimales | Ver escenario 7 | media | S |
| Importar | «mapeo», «muestra enmascarada», «normaliza» | Ver escenario 8 | media | S |
| Formularios | No se marcan los campos obligatorios; se descubre al enviar | Marcar «(opcional)» en los que no lo son, como ya se hace en «Lugar (opcional)» | baja | S |

### Respuesta tras cada acción

| Pantalla | Problema | Cambio propuesto | Sev. | Esf. |
|---|---|---|---|---|
| Plazos, tareas, anotaciones, partes | Se guarda y el formulario se vacía en silencio. Solo el señalamiento dice «Añadido a la agenda» | Un único sistema de avisos (p. ej. Sonner, ya hay skill en el entorno) con «Plazo guardado · vence el…», «Tarea añadida», «Anotado» | media | S |
| Tareas | Si falla el cambio de estado, el desplegable se queda con el valor que no se guardó | Volver al valor anterior al fallar (desplegable controlado) | media | S |
| Copiar token, copiar borrador | Sin señal de copiado | «Copiado» durante 2 s en el botón | baja | S |
| Hoy, «Leídos por la IA» | «Y 4 más.» es texto, no enlace: no hay forma de ver la lista entera | Enlace a una lista de documentos por revisar (o a la búsqueda filtrada) | media | S |
| Ficha del documento | Al aceptar el último dato, nada sugiere qué hacer después | «Revisado. Siguiente documento por revisar ›» y «Volver al expediente» | media | S |

### Estados vacíos

En general dicen qué pasa. Faltan acciones:

| Pantalla | Problema | Cambio propuesto | Sev. | Esf. |
|---|---|---|---|---|
| Ficha, «Próximo plazo: Ninguno pendiente» | «Los plazos se calculan en «Plazos y tareas»» no es un enlace | Enlace que abra la pestaña (necesita T8) | baja | S |
| Mis tareas | «No hay tareas.» | «No tienes tareas pendientes. Créalas aquí o desde un expediente.» | baja | S |
| Agenda, semana | «Nada previsto» en cada día vacío (siete veces en una semana tranquila) | Agrupar los días vacíos o atenuarlos | baja | S |

### Teclado

| Pantalla | Problema | Cambio propuesto | Sev. | Esf. |
|---|---|---|---|---|
| Búsqueda (`Ctrl K`) | Abre vacía; no ofrece los expedientes recientes ni acciones («Nuevo cliente», «Ir a la agenda») | Mostrar recientes al abrir y unas pocas acciones | baja | M |
| Global | No hay enlace «Saltar al contenido»: con el teclado se recorren 10–12 enlaces del carril y del árbol antes del contenido | Enlace oculto hasta recibir el foco | baja | S |
| Formularios | `Intro` envía en todos (formularios nativos) y en el chat (`Mayús+Intro` salto de línea). Bien | — | — | — |

### Acciones destructivas o sin vuelta atrás

| Pantalla | Problema | Cambio propuesto | Sev. | Esf. |
|---|---|---|---|---|
| Conecta tu IA | «Revocar» sin confirmación, irreversible | Diálogo «¿Revocar la llave “Claude del portátil”? Dejará de funcionar ahora.» | media | S |
| Importar | «Importar lo válido» crea en bloque sin decir cuántos | Cifra en el botón (escenario 8) | baja | S |
| Propuestas de la IA (documento y chat) | «Descartar» es definitivo y no se puede deshacer | Aceptable por ser una propuesta; como mínimo «Descartado · Deshacer» unos segundos | baja | M |
| Plazos, tareas, señalamientos, partes, anotaciones, documentos | No existe ni editar ni borrar (ni lógico). Un error solo se tapa con «Marcar cumplido». Choca con el README («Ver, crear, editar y borrar (borrado lógico)») | Editar y anular con confirmación y rastro en la bitácora; o, si no da tiempo, quitar «borrar» del README y declararlo en «Desviaciones» | alta | M |

### Consistencia entre pantallas

| Pantalla | Problema | Cambio propuesto | Sev. | Esf. |
|---|---|---|---|---|
| Ficha del expediente | Los formularios de plazo, tarea, parte y anotación están siempre abiertos y ocupan media pestaña; cliente y expediente van en página aparte | Un patrón: botón «Añadir plazo» que despliega el formulario, igual en todas | baja | M |
| Botones | «Guardar plazo», «Añadir tarea», «Anotar», «Añadir a la agenda», «Añadir parte», «Crear cliente» | Verbo + objeto en todos: «Guardar el plazo», «Añadir la tarea»… | baja | S |
| Árbol lateral | Solo Expedientes tiene vistas; en Hoy, Clientes, Agenda o Tareas el árbol enseña solo «Recientes» y ocupa 212 px | Vistas útiles por sección (Agenda: Míos / Despacho; Tareas: Pendientes / Hechas) o plegarlo por defecto fuera de Expedientes | baja | M |
| Filtros de Expedientes | Están dos veces: en el árbol (enlaces) y en el formulario de la página (desplegables + «Filtrar») | Uno de los dos | baja | S |
| Propuestas de la IA | Las de un documento se aceptan dato a dato con «Aceptar / Corregir / Descartar»; las del chat con «Confirmar / Descartar»; el plazo detectado, con un formulario y sin «Descartar» | Mismos verbos en los tres sitios («Aceptar / Corregir / Descartar») | media | S |

### Móvil (375 px, capturas de CI)

| Pantalla | Problema | Cambio propuesto | Sev. | Esf. |
|---|---|---|---|---|
| Hoy | Las tres tarjetas cortan su etiqueta («Plazos esta…», «Señalamien…») y ocultan la línea de detalle | Etiquetas cortas en el móvil («Plazos», «Vistas», «Tareas») o dos columnas | media | S |
| Ficha del expediente | Tres botones en dos filas encima del título; las pestañas se salen por la derecha («Bitácora» cortada, sin indicio de desplazamiento) | En el móvil, acciones en un menú «⋯» y pestañas más cortas o con degradado al borde | media | S |
| Asistente | La lista de conversaciones está oculta (`hidden md:flex`): no se puede volver a una conversación anterior | Ver «Historial del asistente» | alta | S |
| Hoy, recorrido | Al final de la página y con `Ctrl K` | Subirlo bajo las tarjetas en el móvil y cambiar el paso 1 por «Pulsa Buscar» | baja | S |
| Importar | Tabla del informe sin desplazamiento horizontal | `overflow-x-auto` como en Actividad de la IA | baja | S |
| Ficha del cliente | Teléfono y email no son enlaces `tel:` / `mailto:` | Hacerlos enlaces | baja | S |

### ¿Las propuestas de la IA se ven como propuestas?

En la ficha del documento, sí: «Propuesta de la IA», «nada se guarda hasta que lo aceptes», «ahora — · propuesto
X». En el chat, la tarjeta dice «Propuesta: Plazo» con Confirmar y Descartar. Problemas:

| Pantalla | Problema | Cambio propuesto | Sev. | Esf. |
|---|---|---|---|---|
| Asistente | La tarjeta no dice **a qué expediente** va (en una conversación general, el abogado confirma sin ver el destino) | Número y título del expediente en la cabecera de la tarjeta | alta | S |
| Asistente | La propuesta de plazo dice «El vencimiento lo calcula Toga al confirmar»: se confirma sin ver el día | Calcular y mostrar el vencimiento (y «Cómo se ha calculado») antes de confirmar, con el mismo calculador del formulario | alta | S |
| Ficha del documento | La propuesta va encima y la vista previa del original debajo (75 vh más abajo): para cotejar un dato hay que bajar y subir | En escritorio, dos columnas: original a la izquierda, propuesta fija a la derecha | media | M |
| Ficha del expediente | Las propuestas pendientes de sus documentos no se ven en la ficha (solo una etiqueta naranja en la pestaña Documentos) | Un aviso en «Resumen»: «2 documentos con datos por revisar ›» | media | S |

### Historial del asistente (hallazgo de Manuel en el iPhone)

**Qué pasa:** en el móvil, el Asistente solo ofrece «Nueva conversación». No hay lista ni botón para volver a una
conversación anterior.

**Qué hay en el código:** las conversaciones **sí se guardan**. Falta la forma de llegar a ellas, no la función.

- La tabla `conversaciones_ia` guarda por usuario los mensajes, el expediente (`expediente_id`) y un título.
  La RLS hace que cada persona vea solo las suyas.
- En escritorio, `/asistente` enseña las 15 más recientes en una columna a la izquierda (`hidden md:flex`). En el
  móvil esa columna no se pinta y no hay nada que la sustituya.
- Cada conversación se reabre con `/asistente?c=<id>`. Al abrirla, se ven también sus propuestas de la IA con su
  estado.
- El título son los primeros 80 caracteres de la primera pregunta (`asistente/acciones.ts`). Ejemplo: «¿Qué plazos
  vencen esta semana?». Todas las que empiezan igual parecen la misma.
- La consulta trae el número del expediente de cada conversación (`expedientes(numero)`), pero la lista no lo
  muestra. Tampoco muestra la fecha. No se filtra por expediente.
- La ficha del expediente no enlaza a sus conversaciones. «Preguntar al asistente» siempre abre una conversación
  nueva sobre ese expediente.
- Las conversaciones «Propuestas desde tu IA» (las del MCP) van en la misma lista, mezcladas con las demás.

**Cómo debería funcionar**

| Dónde | Propuesta | Sev. | Esf. |
|---|---|---|---|
| Móvil, `/asistente` | Un botón «Conversaciones» junto a «Nueva conversación». Abre un cajón con la misma lista que en escritorio (el mismo patrón que el cajón del menú) | alta | S |
| Lista (escritorio y móvil) | Cada fila con tres datos: el título, el número del expediente (o «General») y la fecha relativa («ayer», «lun 21»). Primero las que tienen propuestas pendientes, con un punto naranja | media | S |
| Título | Que deje de ser la primera pregunta tal cual. Opción barata: «2025/0003 · ¿Qué plazos…?» o la fecha si no hay expediente. Opción mejor: un título corto generado al terminar la primera respuesta. Así se usa además el modelo pequeño | baja | S / M |
| Ficha del expediente | Debajo de «Preguntar al asistente», o en Resumen, un bloque «Conversaciones sobre este expediente (3)» con las dos últimas y «Ver todas ›». Enlaza a `/asistente?expediente=<id>`, que filtra la lista a ese expediente | media | M |
| Lista con `?expediente=` | Filtrar a ese expediente, con un enlace «Ver todas» | media | S |
| Conversaciones del MCP | Separarlas bajo «Desde tu IA», o un filtro, para que no se confundan con las del chat | baja | S |

Escenario 5: el resumen que Javier pide hoy para preparar la vista no lo encuentra mañana desde la ficha. Con el
bloque de la ficha, son 1 clic.

### Nota de privacidad bajo la caja del chat

Ahora dice (unas 45 palabras, cinco líneas en el móvil): «Antes de enviar nada al modelo, Toga sustituye por
fichas los nombres, DNI, correos, teléfonos y direcciones que conoce; los nombres que no están en Toga no se
detectan y las imágenes se envían sin seudonimizar. Límite: 30 llamadas de IA por persona y día.»

**Problemas**

- «Fichas» choca con la ficha del cliente.
- «Seudonimizar», «el modelo» y «llamadas de IA» son jerga técnica.
- Ocupa más que la caja de texto, y se repite en cada mensaje porque queda fija debajo.
- Mezcla dos asuntos: privacidad y límite de uso.

**Propuesta** (sev. media, esf. S). Una línea fija y el detalle a un clic:

> Los nombres, DNI y teléfonos de tus clientes se ocultan antes de llegar a la IA. [Más información]

«Más información» abre un recuadro o un `<details>` con esto:

> - Toga cambia por un código los nombres, DNI, correos, teléfonos y direcciones que tiene guardados. Los datos
>   reales no salen del despacho.
> - Un nombre que no está en Toga (por ejemplo, un testigo que nombras por primera vez) no se oculta.
> - Las fotos y los PDF escaneados se envían tal cual.
> - Puedes hacer 30 consultas al día.

Mejor aún, el límite solo cuando quede poco: «Te quedan 5 consultas hoy».

### Errores

| Pantalla | Problema | Cambio propuesto | Sev. | Esf. |
|---|---|---|---|---|
| Global | (Fuera del top 10 desde que entró el historial.) Sin `not-found.tsx` ni `error.tsx`: 404 y errores por defecto, en inglés y sin menú | Páginas propias en español con «Volver a Hoy» | media | S |
| Zona de soltar | El error de subida sale en `text-destructive` sobre el aviso negro: contraste bajo | Un rojo claro (como `#ff8a80` de la tarjeta negra) | baja | S |

---

## Lo que no he podido comprobar

- Tiempos reales y comportamiento en vivo (sin sesión): la espera de la lectura, el refresco del asistente, que el
  foco vuelva bien al cerrar diálogos.
- El texto exacto de los errores de las acciones del servidor que no están en el código de la interfaz.
- La portada en el móvil (solo la he leído en escritorio).
