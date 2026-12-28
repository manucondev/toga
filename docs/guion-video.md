# Guion del vídeo (unos 3 minutos)

Grabación de pantalla sobre https://toga-seven.vercel.app, con voz. Ventana a 1280 px, zoom del navegador al
110 %. Antes de grabar: entrar una vez como Javier para que la primera carga no salga en el vídeo, cerrar el aviso
«Recorrido de 2 minutos» de «Hoy» (o enseñarlo cinco segundos y cerrarlo) y tener a mano un PDF ficticio (por
ejemplo, una notificación de sentencia).

| Tiempo | Pantalla | Qué se dice |
|---|---|---|
| 0:00–0:15 | Pantalla de acceso | «Esto es Toga, un CRM jurídico para despachos pequeños. Lo he construido para esta prueba, tomando Despachator como referencia y con IA en los sitios donde ahorra tiempo de verdad.» |
| 0:15–0:35 | Entrar como Javier (abogado). «Hoy» | «Entro como Javier, abogado del despacho de demo. En "Hoy", arriba, en negro, el plazo que no puedo dejar pasar y cuánto vence esta semana. Debajo, una sola lista por días: plazos, señalamientos y mis tareas, con lo vencido en rojo. A la derecha, los documentos que la IA ha leído y tengo pendientes de revisar.» |
| 0:35–1:00 | `Ctrl K` → «garcia lopez» → ficha del cliente → expediente → pestañas | «El caso del encargo: llama una clienta. Con Ctrl K escribo su apellido, sin tildes. Su ficha me dice primero lo que importa al teléfono: expedientes abiertos, próximo plazo y última actividad. En un clic estoy en su asunto: el órgano, los autos y, en negro, cuántos días quedan para el próximo plazo; y cuatro pestañas. Menos de 30 segundos.» |
| 1:00–1:35 | Arrastrar el PDF sobre la ficha y soltarlo → aviso «Documento subido» → ficha del documento: «Leyendo…» y la propuesta | «Subo una notificación. La IA la lee en segundo plano y propone el tipo, un resumen, las fechas, las partes y el plazo. Antes de enviarla al modelo, los nombres y los DNI que Toga conoce se cambian por fichas. Y nada se guarda hasta que yo acepto o corrijo cada dato.» Aceptar un dato. |
| 1:35–2:05 | Pestaña «Plazos y tareas» → el plazo propuesto → «Cómo se ha calculado» | «El plazo lo calcula Toga, no la IA: días hábiles, festivos y agosto inhábil, con la explicación de cada paso para que el abogado lo pueda comprobar.» |
| 2:05–2:35 | Asistente: «¿Qué vence esta semana?» y luego «Crea una tarea para llamar al perito» → tarjeta de propuesta → Confirmar | «El asistente responde con los datos del despacho y solo ve lo que ve el usuario. Cuando algo cambiaría datos, no lo hace: lo propone y yo confirmo. No tiene herramientas para borrar ni para enviar.» |
| 2:35–2:50 | Importar: subir el CSV de ejemplo → mapeo propuesto → informe | «Para migrar desde otro programa, la IA propone qué columna va a cada campo, Python normaliza DNI, fechas y teléfonos, y antes de importar veo los duplicados y lo que se queda fuera, con su motivo.» |
| 2:50–3:00 | Conecta tu IA, y cerrar en el README | «Y se puede usar desde Claude con un conector MCP y un token personal, con los mismos permisos. Los datos están en la UE, cada despacho aislado por RLS, y en el README están las evals y las decisiones que he tomado. Gracias.» |

**Si sobra tiempo:** entrar como Lucía (becaria) y enseñar que no ve el expediente confidencial que sí ve Ana, y
que en su menú y en la ficha no aparece lo que no puede hacer (Importar, Editar, Generar escrito).

**Si falla la IA en directo** (límite diario o clave): enseñar un documento del seed ya leído («Documentos leídos
«Leídos por la IA, por revisar» en «Hoy») en vez de subir uno nuevo.
