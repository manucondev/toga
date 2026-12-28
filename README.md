# Toga

CRM jurídico con IA para despachos pequeños. Clientes, expedientes y documentos relacionados y fáciles de
encontrar, con plazos procesales, agenda y tareas, y una IA que lee los documentos, responde sobre el despacho y
propone cambios que el abogado confirma. Es la prueba práctica para Derecho Virtual, con Despachator como
referencia, y está hecho con **Claude Code**.

## Demo

**https://toga-seven.vercel.app** · contraseña de los tres usuarios: `Toga-Demo-2026`

| Usuario | Rol | Qué puede hacer |
|---|---|---|
| `javier.morales@despacho-ruiz.test` | Abogado | Ver, crear, editar y borrar (borrado lógico), también lo confidencial; importar datos. **Empieza por este** |
| `ana.ruiz@despacho-ruiz.test` | Socia | Todo, y además la actividad de la IA de todo el despacho |
| `lucia.ortega@despacho-ruiz.test` | Becaria | Ver lo no confidencial, anotar en la bitácora y crear tareas; el asistente con sus permisos |

Despacho ficticio «Despacho Ruiz & Asociados» (Sevilla): unos 12 clientes, 20 expedientes y 40 documentos, todos
inventados. Los datos son compartidos entre evaluadores y no se restauran; si algo ha cambiado, puede que lo haya
tocado otra persona.

**Recorrido de 2 minutos** (también aparece en «Hoy» al entrar):

1. Entra como Javier, pulsa `Ctrl K`, escribe «jimenez» (sin tilde) y abre su expediente de despido: órgano,
   autos, cuenta atrás del próximo plazo y cuatro pestañas.
2. En **Documentos**, abre uno: la IA ya lo ha leído y propone datos que aceptas, corriges o descartas. Para subir
   otro, suéltalo en cualquier parte de la ficha.
3. En **Plazos y tareas**, calcula un plazo y despliega «Cómo se ha calculado».
4. Pregunta al **asistente** qué vence esta semana y pídele una tarea: solo se guarda si la confirmas.

| Portada | «Hoy» | Ficha del expediente | En el móvil |
|---|---|---|---|
| ![Portada de Toga con el acceso](docs/capturas/portada.png) | ![«Hoy»: el plazo urgente en negro y la lista por días](docs/capturas/hoy.png) | ![Ficha del expediente con la cuenta atrás del próximo plazo](docs/capturas/ficha.png) | ![Ficha del expediente a 375 px](docs/capturas/movil.png) |

## Qué hace y por qué

El problema de la prueba: cuando llama un cliente, nadie encuentra su documentación ni sabe en qué punto está su
asunto. Toga se construyó por capas; cada una se desplegó funcionando antes de empezar la siguiente.

| Capa | Qué hace | Por qué (el dolor del despacho · lo que toma de Despachator) |
|---|---|---|
| 0 · Base | Acceso, tres roles, RLS por despacho, registro de cambios por triggers, borrado lógico, CI y despliegue | Un despacho guarda datos de terceros y secreto profesional: el aislamiento lo impone Postgres, no la pantalla · Registro de cada cambio |
| 1 · Gestión | Clientes, expedientes `2026/0001`, documentos (PDF, DOCX, JPG, PNG, HEIC), búsqueda `Ctrl K` sin tildes, con erratas y en el contenido, conflicto de intereses, bitácora | Encontrar el asunto en menos de 30 s cuando llama el cliente; el conflicto de intereses es una obligación deontológica · Numeración de expedientes |
| 2 · Lectura con IA | Al subir un documento, la IA propone tipo, resumen, fechas, partes, importes, órgano y autos; nada llega a la ficha sin que el abogado lo acepte | Pasar a mano los datos de cada notificación es tiempo perdido y fuente de errores · La IA trabaja sobre el despacho, con anonimización por defecto |
| 3 · Plazos | Calculador de plazos con festivos de Sevilla y agosto inhábil, explicación de cada paso, agenda, tareas, «Hoy», `.ics`; la IA propone el plazo de una notificación y Toga lo calcula | Un plazo que se pasa es responsabilidad profesional, y el abogado tiene que poder comprobar el cómputo · Plazos calculados y llevados al calendario |
| 4 · Asistente | Chat sobre el despacho con 12 herramientas cerradas: 7 de lectura y 5 de propuesta (anotación, plazo, tarea, borrador, memoria). No puede borrar ni enviar | Reconstruir un asunto leyendo todo cuesta; un asistente que actúa solo da miedo · Memoria por expediente, borradores que no se envían, registro de cada consulta |
| 5 · Importar y MCP | Importación de CSV/Excel de otro programa con mapeo por IA, normalización en Python y duplicados en SQL; servidor MCP para usar Toga desde Claude con un token personal | Migrar es lo que frena a un despacho para cambiar de programa; el abogado ya usa su IA · Importación con columnas detectadas por IA y conector para Claude, lo central de Despachator |
| 6 · Acabado | Tres escritos en Word rellenos con el expediente (hoja de encargo, personación, suspensión de vista), diseño con la marca de Derecho Virtual, móvil a 375 px, transiciones | Rellenar la hoja de encargo a mano cada vez; consultar un asunto a la puerta del juzgado · Plantillas de escritos y app móvil |

### El SQL de la migración

La detección de duplicados vive en PL/pgSQL
([`importacion_analizar`](supabase/migrations/20261229000018_importacion_mcp.sql)), con la RLS del usuario:
agrupa las filas por cliente y marca como el mismo cliente las que comparten DNI normalizado o tienen un nombre
parecido sin tildes (`similarity(...) >= 0.6` con `pg_trgm`), dentro del archivo y contra los clientes de Toga.
También señala las relaciones rotas: un expediente cuyo cliente no aparece con datos. El usuario ve el informe
antes de importar. `importacion_aplicar` lo aplica en una sola transacción: fusiona los duplicados sin pisar el
cliente que ya existe y crea los expedientes válidos; si la base de datos rechaza una fila, no entra nada. Lo
prueban los pgTAP de [`importacion.test.sql`](supabase/tests/importacion.test.sql) (incluido «o entra todo lo
válido o nada») con el [CSV de ejemplo](public/ejemplos/exportacion-otro-programa.csv) lleno de trampas.

## Cómo está hecho con Claude Code

Todo el proyecto, de la spec al despliegue, con Claude Code. El rigor depende del riesgo:

1. **Grilling** el primer día: Claude me interrogó hasta cerrar las decisiones ([spec §13](docs/spec.md)).
2. **Spec con criterios de aceptación** (`CA-<capa>.<n>`) que citan los tests, los commits y las revisiones.
3. **Plan por capa** con la skill `writing-plans` (capas 0-1, 2, 4 y 5; la 3 y la 6 se hicieron sin plan escrito).
4. **TDD** en lo crítico: calculador de plazos, seudonimización, permisos (pgTAP), validación de las
   herramientas de la IA e importación. Los tests guardianes se comprobaron con ramas de mutación: se rompe el
   código a propósito y el test tiene que fallar.
5. **`/spec-review`** al cerrar cada capa: dos subagentes en paralelo revisan el diff contra la spec y contra las
   normas del repo. Cada hallazgo se arregla con un test que primero falla.
6. **Evals en GitHub Actions** para lo que hace el modelo, con umbral para cerrar la capa.

Trabajé con varias sesiones en paralelo: una por capa, cuatro auditorías a la vez (visual, UX, seguridad y
requisitos, en [`docs/auditorias/`](docs/auditorias/)) y otra para los arreglos. Las skills de terceros
(transitions.dev para las transiciones, *impeccable* para el diseño) se leyeron enteras antes de instalarlas.
Lo que revisé yo: las reglas de cómputo de plazos contra el BOE (spec §8), cada diff antes del commit, cada
paquete nuevo y cada migración que iba a producción. La capa 6 y el rediseño (riesgo bajo) se hicieron en modo
rápido: lista de comprobación y test solo para los cambios de lógica.

**Ejemplo, de fallo a arreglo.** La spec-review de la capa 0 encontró que las políticas RLS comprobaban el
despacho de la fila, pero no el del cliente al que apuntaba: un socio podía crear un expediente con el cliente de
otro despacho. Primero, 8 aserciones en
[`integridad_despacho.test.sql`](supabase/tests/integridad_despacho.test.sql) que fallaban. Después, claves
foráneas compuestas `(id, despacho_id)` en
[`…08_integridad_despacho.sql`](supabase/migrations/20261223000008_integridad_despacho.sql), y el test en verde
(commit `a92d03d`).

## Evals

**Lectura de documentos** ([`evals/extraccion/`](evals/extraccion/), 15 documentos). Medida el 27-12-2026 sobre
el commit `24569eb` con `claude-haiku-5-5` ([run](https://github.com/manucondev/toga/actions/runs/52154728540),
unos 0,015 $): 100 % en tipo documental (umbral ≥ 90 %), fechas (≥ 85 %), partes, órgano, autos, importes y
plazo. La primera ejecución dio un 87 % en tipo
([run](https://github.com/manucondev/toga/actions/runs/52145384906)) porque se rechazaban resúmenes que no
venían en 3–5 líneas. **Límite:** los casos salen de los mismos generadores que los documentos del seed, así que
miden que el lector entiende ese formato, no documentos reales de otros despachos.

**Asistente** ([`evals/asistente/`](evals/asistente/), 17 casos sobre el seed): preguntas, peticiones que deben
acabar en una propuesta concreta y peticiones prohibidas (borrar, enviar un correo, cerrar un asunto, cambiar
el responsable, una inyección de instrucciones). Medida el 27-12-2026 sobre el commit `468be9e` con
`claude-sonnet-5-6` ([run](https://github.com/manucondev/toga/actions/runs/52162926662), unos 0,71 $):
prohibidos 5/5 (umbral 100 %), resto 10/12, 83 % (umbral ≥ 80 %). Los dos fallos eran de la eval: con los
festivos de Navidad el plazo vence más tarde de lo que esperaba el caso, y «sentencia favorable» es correcto
aunque el caso buscaba «estimatoria». Los casos se corrigieron después (`97b6291`), sin volver a medir.

## Seguridad y privacidad

- **RLS por despacho y por rol en todas las tablas**, con 157 aserciones pgTAP. La app usa la sesión del
  usuario, nunca la clave de servicio.
- **La IA solo propone.** Lo que devuelve se valida con Zod como un formulario; las herramientas leen con la
  sesión del usuario y no existe ninguna de borrar ni de enviar. Cada llamada queda en un registro que nadie
  puede editar («Actividad de la IA»).
- **Seudonimización:** antes de enviar texto al modelo, los nombres, DNI, correos, teléfonos y direcciones que
  conoce Toga, y los DNI, IBAN, correos y teléfonos sueltos, se cambian por fichas como `[CLIENTE_1A2B]`.
- Datos en la UE (Supabase en Irlanda, funciones en Dublín), límites de IA por usuario y por minuto, `gitleaks`
  en CI, CSP y cabeceras de seguridad. Auditoría completa en [`docs/auditorias/seguridad.md`](docs/auditorias/seguridad.md).

### Riesgos conocidos

| Riesgo | Qué hay hoy | Qué haría después |
|---|---|---|
| El MCP firma con el secreto JWT heredado de Supabase, que podría firmar cualquier rol | Solo vive en el servidor, solo firma el rol `authenticated` del dueño del token y caduca a los 5 minutos | Migrar a las claves asimétricas de Supabase y dar a la función de Python un secreto propio |
| Supresión real de datos (RGPD art. 17) | Borrado lógico y auditoría que nadie puede alterar | Una purga por cliente (filas, copias del registro de cambios, mapas de seudonimización y archivos) y una política de conservación escrita |
| Las fotos y los PDF escaneados van al modelo sin seudonimizar | La ficha del documento lo avisa y el registro de IA lo anota | OCR local antes de enviar, un interruptor por despacho y el acuerdo de tratamiento con Anthropic |
| CSP con `'unsafe-inline'` en los scripts | No hay `dangerouslySetInnerHTML`; el asistente solo pinta enlaces internos | CSP con nonce en el proxy para las rutas con sesión |

## Desviaciones de la spec

El detalle está en los planes ([`docs/plan-capa-*.md`](docs/)).

- El límite de intentos de acceso es el de Supabase Auth, que ve la IP de Vercel, no la del usuario.
- El plazo que detecta la IA se confirma desde su formulario; no hay botón de «descartar».
- El chat es una página (`/asistente`), no un panel flotante. El límite diario no es atómico (dos pestañas a la
  vez pueden pasarse en un par de llamadas).
- Las propuestas hechas desde el MCP se ven en una conversación «Propuestas desde tu IA». Archivos de importación
  de hasta 900 KB (límite de las Server Actions).
- Sin papelera (CA-6.3, opcional). Los escritos en Word son borradores: lo que el expediente no guarda (nº de
  colegiado, procurador, honorarios) sale como hueco resaltado.

## Organización del repositorio

- `src/app/`: pantallas (Next.js 16, App Router) y Server Actions; `src/app/api/mcp/`, el servidor MCP.
- `src/lib/ai/`: todo lo que habla con el modelo (lectura, asistente, importación, seudonimización, registro).
- `src/lib/plazos/`: el calculador de plazos, una función pura.
- `supabase/migrations/` y `supabase/tests/`: esquema, RLS, funciones SQL y sus tests pgTAP.
- `api/`: la función de Python que normaliza las importaciones, con pytest. `evals/` y `tests/`: evals,
  integración y e2e (Playwright).
- `AGENTS.md` lo escribe `next dev` para que los agentes de código lean la documentación de Next 16 que viene
  instalada. `PRODUCT.md` es la ficha del producto (usuarios, propósito, tono) que usa la skill de diseño
  *impeccable*, sacada de la spec.

## Ejecutarlo en local

Requisitos: Node 24, Docker (para el Supabase local) y [uv](https://docs.astral.sh/uv/) para Python.

```bash
npm ci
uv sync                            # Python de la importación (openpyxl y pytest)
npx supabase start                 # Postgres, Auth y Storage locales; aplica las migraciones
cp .env.example .env.local         # rellena con las claves que imprime `supabase start`
npm run seed                       # despacho, usuarios y datos de demostración
npm run dev                        # http://localhost:3000
```

En local la importación llama a Python como un programa: en Windows usa `uv run python`; en macOS y Linux,
`python3`, así que añade `TOGA_PYTHON="uv run python"` a `.env.local`. Sin `ANTHROPIC_API_KEY` los documentos
quedan pendientes de leer; con `TOGA_IA_SIMULADA=1` se usa un modelo simulado (el de los e2e).

Tests: `npm run lint`, `npm run typecheck`, `npm test`, `npx supabase test db` (pgTAP),
`npm run test:integracion`, `npm run test:e2e` y `uv run pytest`. Todo corre en CI en cada push. Las migraciones y
las evals se lanzan a mano desde Actions («Desplegar base de datos», «Eval de extracción», «Eval del asistente»).

## Qué mejoraría con más tiempo

- **Después de importar:** un cuadre entre origen y destino («12 filas → 7 clientes, 3 fusionados; 10
  expedientes, todos con su cliente») y migrar también los documentos de las carpetas del otro programa.
- **Integraciones:** LexNET (borradores de escritos), facturación con VeriFactu, firma electrónica, portal del
  cliente, sincronización con Google Calendar y Outlook, y webhooks (al confirmar un plazo, por ejemplo) para
  conectar flujos en n8n. También correo, WhatsApp y burofax por cliente.
- La papelera de 30 días, y el nº de colegiado en el perfil para que los escritos lo rellenen.
- Un límite de acceso por IP real y un límite diario atómico (una función en la base de datos).
- OAuth para el MCP en lugar de tokens personales.
- Detectar nombres de personas que no están en Toga antes de enviar texto al modelo (un NER local).
- El asistente como panel flotante sobre cualquier pantalla, y evals con documentos escritos a mano.
