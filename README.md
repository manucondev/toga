# Toga

CRM jurídico con IA para despachos pequeños: clientes, expedientes y documentos relacionados y fáciles de
encontrar, plazos procesales, agenda y tareas, y una IA que lee los documentos, responde sobre el despacho y
propone cambios que el abogado confirma. Prueba práctica para Derecho Virtual, con Despachator como referencia,
hecha con **Claude Code**.

## Demo

**https://toga-seven.vercel.app** · contraseña de los tres usuarios: `Toga-Demo-2026`

| Usuario | Rol | Qué puede hacer |
|---|---|---|
| `javier.morales@despacho-ruiz.test` | Abogado | Ver, crear y editar, también lo confidencial; importar. **Empieza por este** |
| `ana.ruiz@despacho-ruiz.test` | Socia | Todo, y la actividad de la IA de todo el despacho |
| `lucia.ortega@despacho-ruiz.test` | Becaria | Ver lo no confidencial, anotar en la bitácora y crear tareas |

Despacho ficticio en Sevilla con unos 12 clientes, 20 expedientes y 40 documentos inventados. Los datos son
compartidos entre evaluadores y no se restauran: si algo ha cambiado, puede que lo haya tocado otra persona.

**Recorrido de 2 minutos:**

1. Entra como Javier, pulsa `Ctrl K`, escribe «jimenez» (sin tilde) y abre su expediente de despido. «Hoy»
   enseña lo tuyo; con «Míos / Despacho» ves lo de todo el despacho.
2. En la pestaña **Documentos** del expediente, abre uno: la IA ya lo ha leído y propone datos que aceptas,
   corriges o descartas.
3. En la pestaña **Plazos y tareas**, calcula un plazo y despliega «Cómo se ha calculado».
4. Pregunta al **asistente** qué vence esta semana y pídele una tarea: solo se guarda si la confirmas.

| Portada | «Hoy» | Ficha del expediente | En el móvil |
|---|---|---|---|
| ![Portada de Toga: qué hace y las demos de plazos, agenda y lectura](docs/capturas/portada.png) | ![«Hoy»: el plazo urgente en naranja y la lista por días](docs/capturas/hoy.png) | ![Ficha del expediente con la cuenta atrás del próximo plazo](docs/capturas/ficha.png) | ![Ficha del expediente en el móvil, en modo oscuro](docs/capturas/movil.png) |

## Qué hace y por qué

Se construyó por capas; cada una se desplegó funcionando antes de empezar la siguiente.

| Capa | Qué hace | Por qué: el dolor del despacho · lo que toma de Despachator |
|---|---|---|
| 0 · Base | Acceso, tres roles, RLS por despacho, registro de cambios, borrado lógico, CI | Secreto profesional: el aislamiento lo impone Postgres, no la pantalla · registro de cada cambio |
| 1 · Gestión | Clientes, expedientes `2026/0001`, documentos, búsqueda `Ctrl K` sin tildes y en el contenido, conflicto de intereses, bitácora | Cuando llama un cliente, encontrar su asunto en menos de 30 s · numeración de expedientes |
| 2 · Lectura con IA | Al subir un documento, la IA propone tipo, resumen, fechas, partes, importes, órgano y autos | Pasar a mano cada notificación cuesta tiempo y errores · la IA trabaja sobre el despacho, anonimizada |
| 3 · Plazos | Calculador con festivos de Sevilla y agosto inhábil, explicado paso a paso; agenda, tareas, «Hoy», `.ics` | Un plazo que se pasa es responsabilidad profesional · plazos calculados y llevados al calendario |
| 4 · Asistente | Chat con 8 herramientas de lectura y 6 de propuesta, e historial por expediente; no puede borrar ni enviar | Reconstruir un asunto leyéndolo todo · memoria por expediente, borradores que no se envían |
| 5 · Importar y MCP | CSV/Excel de otro programa con mapeo por IA, Python y duplicados en SQL; MCP para usar Toga desde Claude | Migrar es lo que frena el cambio de programa · importación con IA y conector para la IA del abogado |
| 6 · Acabado | Hoja de encargo, personación y suspensión de vista en Word; diseño de marca en claro y oscuro, menú que se recoge solo; móvil a 375 px | Rellenar escritos a mano; consultar un asunto en el juzgado · plantillas y app móvil |

### Lo que añade Toga: «Salgo del juzgado»

Esta no sale de Despachator: es idea mía. Al salir de una vista, el abogado pulsa **Salgo del juzgado** en la ficha
(o el micro del asistente) y lo cuenta en voz alta: *«Vista del 2026/0007: el juez la ha suspendido, nueva fecha
el 22 de febrero a las diez; hay que pedir el informe pericial y avisar al cliente.»* Toga lo convierte en
propuestas, cada una con **Confirmar** o **Descartar**: la anotación en la bitácora, el señalamiento movido en la
agenda, las tareas con su fecha y un correo en lenguaje llano para el cliente. No se guarda nada hasta que confirma.

- Va sobre el asistente: el mismo flujo de propuestas, la seudonimización, el registro y los límites de IA. Lo
  único nuevo en el servidor es la herramienta `proponer_evento` (crear o mover un señalamiento), y la RLS de
  eventos decide quién confirma, así que a la becaria no se le ofrece.
- Al modelo no se le cree la fecha. Devuelve la fecha en ISO junto a las palabras que se dijeron, y el servidor
  comprueba que cuadran en hora de Madrid; si es pasada o ambigua, la rechaza
  ([`fechas-dictado.ts`](src/lib/ai/asistente/fechas-dictado.ts), con sus tests).
- La voz la transcribe el navegador (Web Speech API, `es-ES`) en Safari y Chrome, también en el móvil; en Safari
  hace falta tener Siri activado. Junto al micro se avisa de que Chrome puede enviar el audio a Google y Safari a
  Apple. A Toga solo llega el texto, y el abogado lo revisa antes de enviarlo. Si el navegador no reconoce voz, se
  escribe o se pega.
- Criterios CA-6.36 a CA-6.41 en la [spec](docs/spec.md).

**El SQL de la migración.** [`importacion_analizar`](supabase/migrations/20261229000018_importacion_mcp.sql)
(PL/pgSQL, con la RLS del usuario) marca como el mismo cliente las filas con el mismo DNI normalizado o un nombre
parecido sin tildes (`similarity(...) >= 0.6`, `pg_trgm`), dentro del archivo y contra Toga, y señala los
expedientes cuyo cliente no aparece. El usuario ve ese informe antes de importar. `importacion_aplicar` fusiona
los duplicados y crea los expedientes en una sola transacción: si la base de datos rechaza una fila, no entra
nada. Lo prueba [`importacion.test.sql`](supabase/tests/importacion.test.sql) con el
[CSV de ejemplo](public/ejemplos/exportacion-otro-programa.csv), que trae trampas a propósito.

## Cómo está hecho con Claude Code

Todo el proyecto, con un rigor que depende del riesgo:

1. **Grilling** el primer día para cerrar las decisiones ([spec §13](docs/spec.md)).
2. **Spec con criterios de aceptación** (`CA-<capa>.<n>`), citados en tests, commits y revisiones.
3. **Plan por capa** con la skill `writing-plans` (capas 0-1, 2, 4 y 5; la 3 y la 6 sin plan escrito).
4. **TDD** en plazos, seudonimización, permisos, herramientas de la IA e importación. Los tests guardianes se
   comprobaron rompiendo el código a propósito en ramas de mutación.
5. **`/spec-review`** al cerrar cada capa: dos subagentes revisan el diff contra la spec y contra las normas.
6. **Evals en GitHub Actions** con umbral para cerrar la capa.

Varias sesiones en paralelo: una por capa, cuatro auditorías a la vez (visual, UX, seguridad y requisitos)
y otra para los arreglos. Las skills de terceros (transitions.dev, *impeccable*) se leyeron enteras antes de
instalarlas. Los informes de esas auditorías, con fecha y commit, están en
[`docs/auditorias/`](docs/auditorias/); sus hallazgos se cerraron con los criterios CA-6.22 a CA-6.35. Revisé yo las reglas de plazos contra el BOE, cada diff, cada paquete nuevo y cada migración a
producción. La capa 6 (riesgo bajo) fue en modo rápido: lista de comprobación y tests solo para la lógica.

**De fallo a arreglo.** La spec-review de la capa 0 vio que la RLS comprobaba el despacho de la fila, pero no el
del cliente al que apuntaba: se podía crear un expediente con el cliente de otro despacho. Primero, 8 aserciones
que fallaban ([`integridad_despacho.test.sql`](supabase/tests/integridad_despacho.test.sql)); luego, claves
foráneas compuestas `(id, despacho_id)` y el test en verde (`a92d03d`).

## Evals

- **Lectura de documentos** ([`evals/extraccion/`](evals/extraccion/), 15 documentos, `claude-haiku-5-5`):
  100 % en tipo (umbral ≥ 90 %), fechas (≥ 85 %), partes, órgano, autos, importes y plazo. Medida el 27-12-2026
  sobre `24569eb` ([run](https://github.com/manucondev/toga/actions/runs/52154728540), unos 0,015 $). **Límite:**
  los casos salen de los mismos generadores que el seed, así que miden ese formato, no documentos reales.
- **Asistente** ([`evals/asistente/`](evals/asistente/), 17 casos, `claude-sonnet-5-6`): prohibidos (borrar,
  enviar, cerrar, cambiar el responsable, inyección) 5/5 con umbral del 100 %; preguntas y propuestas 10/12, 83 %
  (umbral ≥ 80 %). Medida el 27-12-2026 sobre `468be9e`
  ([run](https://github.com/manucondev/toga/actions/runs/52162926662), unos 0,71 $). Los dos fallos eran de las
  respuestas esperadas; se corrigieron en `97b6291` sin volver a medir. Después se añadieron dos casos de «Salgo del juzgado» (D1 y D2, 19 en total) que aún no se han medido.

## Seguridad y privacidad

RLS por despacho y por rol en todas las tablas (166 aserciones pgTAP); la app nunca usa la clave de servicio.
La IA solo propone: su salida se valida con Zod, sus herramientas leen con la sesión del usuario y cada llamada
queda en un registro que no se puede modificar ni borrar. Antes de enviar texto al modelo, los nombres, DNI, correos y teléfonos se
cambian por fichas como `[CLIENTE_1A2B]`. Límites diarios y por minuto de IA por usuario, también al leer
documentos; los tokens del MCP caducan a los 90 días. Datos en la UE, `gitleaks` en CI, CSP.

| Riesgo conocido | Qué hay hoy | Qué haría después |
|---|---|---|
| El MCP firma con el secreto JWT heredado de Supabase, que podría firmar cualquier rol | Solo en el servidor; solo firma `authenticated` del dueño del token, 5 minutos | Claves asimétricas de Supabase y un secreto propio para la función de Python |
| Supresión real de datos (RGPD art. 17) | Borrado lógico y auditoría inalterable | Purga por cliente (filas, registro de cambios, mapas, archivos) y política de conservación |
| Fotos y PDF escaneados van al modelo sin seudonimizar | La ficha lo avisa y el registro de IA lo anota | OCR local antes de enviar, interruptor por despacho, acuerdo de tratamiento con Anthropic |
| El dictado de «Salgo del juzgado» lo transcribe el navegador (Chrome envía el audio a Google; Safari, a Apple) | El texto se puede escribir o pegar en vez de dictarlo; lo transcrito se seudonimiza antes de ir a Claude | Transcripción en el propio dispositivo o en un proveedor de la UE con acuerdo de tratamiento |
| Los límites de IA no son atómicos y un usuario puede añadir filas propias al registro de IA | Límites diarios y por minuto por usuario; el registro no admite cambios ni borrados | Reservar cada llamada en una función de Postgres con bloqueo y quitar el `insert` directo en el registro |
| CSP con `'unsafe-inline'` en los scripts | Sin `dangerouslySetInnerHTML`; el asistente solo pinta enlaces internos | CSP con nonce en el proxy |

Desviaciones de la spec, con su motivo, en los planes de cada capa ([`docs/`](docs/)): el límite de acceso es el
de Supabase Auth (ve la IP de Vercel), el chat es una página y no un panel, el límite diario no es atómico, la
importación admite archivos de hasta 900 KB, no hay papelera (CA-6.3, opcional) y los plazos y las tareas se marcan cumplidos o se reabren, pero todavía no se editan ni se borran desde la pantalla.

## Organización y arranque en local

`src/app/` pantallas y Server Actions (Next.js 16) · `src/lib/ai/` todo lo que habla con el modelo ·
`src/lib/plazos/` el calculador · `supabase/` migraciones y tests pgTAP · `api/` la normalización en Python ·
`evals/` y `tests/`. `AGENTS.md` lo escribe `next dev` para que los agentes lean la documentación de Next 16;
`PRODUCT.md` es la ficha del producto que usa la skill de diseño *impeccable*.

Requisitos: Node 24, Docker y [uv](https://docs.astral.sh/uv/).

```bash
npm ci
uv sync                            # Python de la importación
npx supabase start                 # Postgres, Auth y Storage locales, con las migraciones
cp .env.example .env.local         # rellénalo con las claves que imprime `supabase start`
npm run seed                       # despacho, usuarios y datos de demostración
npm run seed:leer                  # opcional: la IA lee los documentos del seed (necesita ANTHROPIC_API_KEY)
npm run dev                        # http://localhost:3000
```

En macOS y Linux añade `TOGA_PYTHON="uv run python"` a `.env.local` (en Windows ya es así). Con
`TOGA_IA_SIMULADA=1` se usa un modelo simulado. Tests: `npm run lint`, `npm run typecheck`, `npm test`,
`npx supabase test db`, `npm run test:integracion`, `npm run test:e2e` y `uv run pytest`; todos en CI.

## Qué mejoraría con más tiempo

- Un cuadre después de importar, entre origen y destino (filas → clientes creados y fusionados, expedientes con
  su cliente), y migrar también los documentos.
- Integración con el correo electrónico. Con el buzón del despacho conectado (Outlook o Gmail), los correos de
  cada cliente se archivarían solos en su expediente y la IA leería los adjuntos igual que hoy lee los documentos
  subidos. Los borradores del asistente y de «Salgo del juzgado» saldrían desde Toga al confirmarlos; ahora hay
  que copiarlos a mano.
- Más integraciones: LexNET, facturación con VeriFactu, firma electrónica, portal del cliente, Google Calendar y
  Outlook, WhatsApp por cliente y webhooks (al confirmar un plazo) para flujos en n8n.
- Editar y borrar plazos, tareas y anotaciones desde la ficha.
- Papelera de 30 días, límite diario atómico, OAuth para el MCP y detección de nombres desconocidos (NER local)
  antes de enviar texto al modelo.
