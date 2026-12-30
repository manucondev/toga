# Guion del vídeo (recorrido de 4:15)

> El vídeo final se montó sin voz: capturas reales de la demo animadas, con frases en pantalla, música y
> efectos. Este guion fue su base; la columna de locución hizo de guion para esas frases.

La entrega lleva dos vídeos: primero una película corta que vende Toga, sin voz y hecha aparte, y después este
recorrido, que enseña cómo funciona.

Grabación de pantalla de https://toga-seven.vercel.app con voz. Ventana a 1280 px y zoom del navegador al 110 %.
Unas 600 palabras de locución: a ritmo tranquilo salen unos 3:50.

**Antes de grabar**

- Entrar una vez como Javier, para que la primera carga no salga en el vídeo, y cerrar sesión.
- Tener en el escritorio un PDF ficticio con texto (por ejemplo, una notificación de sentencia) y el
  [CSV de ejemplo](../public/ejemplos/exportacion-otro-programa.csv) descargado.
- Abrir en otra pestaña el README en GitHub (sección «Cómo está hecho con Claude Code»), `docs/spec.md` por un
  criterio `CA-3.1` y el run de la eval del asistente en Actions.
- Comprobar que a Javier le quedan llamadas de IA ese día: el asistente avisa si se ha llegado al límite.
- «Salgo del juzgado»: dar permiso de micrófono a toga-seven.vercel.app en el navegador antes de grabar (en Safari, con
  Siri activado). Si el micro falla, escribir o pegar el mismo texto en el cuadro: el resto de la escena es igual.

| Tiempo | Pantalla y qué se hace | Qué se dice |
|---|---|---|
| 0:00–0:10 | **Portada** (`/login`). Bajar despacio hasta «Lo que hace Toga» y volver arriba. | «Esto es Toga, un CRM jurídico para despachos pequeños. Lo he hecho para esta prueba con Claude Code, tomando Despachator como referencia.» |
| 0:10–0:20 | Pulsar **Entrar en tu despacho**, escribir el correo de **Javier Morales** y la contraseña → **Entrar**. | «Entro como Javier, abogado del despacho de demostración. Todos los datos son ficticios.» |
| 0:20–0:40 | **Hoy.** Señalar con el ratón la tarjeta naranja, los recuentos y la lista por días; pulsar **Despacho** en «Míos / Despacho» y volver a **Míos**. | «En "Hoy", en naranja, el plazo que no me puedo saltar, y debajo una sola lista por días: plazos, señalamientos y tareas. Veo lo mío, o lo de todo el despacho con un clic. A la derecha, los documentos que la IA ha leído y tengo que revisar.» |
| 0:40–1:05 | `Ctrl K` → escribir «jimenez» → abrir el cliente → abrir el expediente de despido → pasar por las cuatro pestañas. | «Llama un cliente. Con Ctrl K escribo su apellido, sin tilde. Su ficha me dice lo que necesito al teléfono: asuntos abiertos, próximo plazo y última actividad. Un clic y estoy en el expediente: el juzgado, los autos y cuántos días quedan. Menos de treinta segundos. Ese era el problema de la prueba.» |
| 1:05–1:35 | Arrastrar el PDF sobre la ficha y soltarlo → aviso de documento subido → abrir el documento: «Leyendo…» y luego la propuesta → **Aceptar** en un dato. | «Subo una notificación. La IA la lee y propone el tipo, un resumen, las fechas, las partes y el plazo. Antes de enviarla al modelo, los nombres y los DNI que Toga conoce se cambian por fichas. Y nada llega a la ficha hasta que lo acepto o lo corrijo. Lo hice así porque pasar a mano cada notificación es donde se pierde tiempo y donde se cuelan los errores.» |
| 1:35–1:55 | Pestaña **Plazos y tareas** → el plazo propuesto → desplegar **Cómo se ha calculado** → **Confirmar y crear el plazo**: aviso abajo «Plazo guardado: vence el …». | «El plazo no lo calcula la IA: lo calcula Toga, con los días hábiles, los festivos de Sevilla y agosto inhábil, y enseña cada paso. Un plazo que se pasa es responsabilidad del abogado, así que tiene que poder comprobar el cómputo. Las reglas las verifiqué yo en el BOE y el calculador se escribió con los tests primero.» |
| 1:55–2:20 | **Asistente** (carril de la izquierda): «¿Qué vence esta semana?». Luego: «Crea una tarea para preparar con Rafael Jiménez el juicio por despido» → tarjeta de propuesta, con el expediente al que va → **Confirmar**. Señalar el historial de conversaciones a la izquierda. | «El asistente responde con los datos del despacho y solo ve lo que puede ver el usuario. Cuando algo cambiaría datos, no lo hace: me lo propone y yo confirmo. No tiene ninguna herramienta para borrar ni para enviar. Despachator lo hace igual: lo que sale del despacho se queda en borrador.» |
| 2:20–2:50 | **Salgo del juzgado** (idea propia, no de Despachator). En el expediente de despido de Jiménez → **Salgo del juzgado** → pulsar el micro y decir: «El juez ha suspendido el juicio; nueva fecha el 15 de febrero a las diez. Hay que pedir el informe pericial antes del 20 de enero y avisar al cliente.» → **Convertir en propuestas** → señalar las cuatro tarjetas → **Confirmar** en «Mover en la agenda». | «Esto no lo tiene Despachator. Salgo de una vista y se lo cuento a Toga con el móvil. Lo convierte en lo que tendría que apuntar a mano: la nota en la bitácora, el juicio movido en la agenda, la tarea con su fecha y un correo para el cliente en lenguaje llano. Las fechas las comprueba Toga, no la IA, y no se guarda nada hasta que confirmo.» |
| 2:50–3:05 | **Importar** → subir el CSV de ejemplo → «2. Columnas» → «3. Informe antes de importar». | «Para migrar desde otro programa, la IA propone qué columna va a cada campo y Python normaliza los datos. Los duplicados, por DNI o por un nombre parecido, los busca SQL, y la importación entra entera o no entra.» |
| 3:05–3:40 | Pestaña del README («Cómo está hecho con Claude Code») → `docs/spec.md` en un `CA-3.1` → el run de la eval del asistente en Actions. | «Cómo lo he construido. Con Claude Code empecé por una entrevista que cerró las decisiones, y de ahí salió una spec con criterios de aceptación numerados. Por cada capa, un plan; en lo crítico, plazos, permisos y seudonimización, los tests van primero. Al cerrar cada capa, una revisión con dos subagentes contra la spec, y cada fallo se arregla con un test que antes falla. Lo que hace el modelo se mide con evals en GitHub Actions: el asistente no hizo ninguna de las cinco cosas prohibidas. Yo he revisado los diffs, las reglas de plazos y cada cosa que iba a producción.» |
| 3:40–3:50 | Volver a «Hoy». | «Los datos están en la UE y cada despacho está aislado en la base de datos. En el README están las evals, los riesgos que conozco y lo siguiente que haría. Gracias.» |

**Si sobra tiempo (unos 15 s cada una, antes del cierre):** En el expediente → **Generar escrito ▾** → **Hoja de
encargo** → abrir el Word descargado. «Los escritos de trámite salen en Word con los datos del expediente. Lo que Toga no sabe, como los honorarios, queda resaltado para rellenarlo.»

Y «Conecta tu IA» → **Generar token**. «Y se puede usar desde
Claude con un conector MCP y un token personal, con los mismos permisos. Es lo central de Despachator.» Revocar el
token después de grabar.

**Si falla la IA en directo** (límite diario o clave): en vez de subir el PDF, abrir desde «Hoy» uno de «Leídos
por la IA, por revisar» y enseñar su propuesta.
