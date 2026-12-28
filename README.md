# Toga

CRM jurídico con IA para despachos pequeños: clientes, expedientes, documentos, plazos, agenda y tareas, con una
IA que lee los documentos, responde preguntas sobre el despacho y propone cambios que el abogado confirma.
Prueba práctica para Derecho Virtual, tomando Despachator como referencia. Especificación completa:
[docs/spec.md](docs/spec.md).

## Demo

**https://toga-seven.vercel.app**

Tres usuarios de prueba del despacho ficticio «Despacho Ruiz & Asociados» (Sevilla). Contraseña de los tres:
`Toga-Demo-2026`.

| Usuario | Rol | Qué puede hacer |
|---|---|---|
| `ana.ruiz@despacho-ruiz.test` | Socia | Todo, y además la actividad de la IA de todo el despacho |
| `javier.morales@despacho-ruiz.test` | Abogado | Ver, crear, editar y borrar (borrado lógico), también lo confidencial; importar datos |
| `lucia.ortega@despacho-ruiz.test` | Becaria | Ver lo no confidencial, anotar en la bitácora y crear tareas; usa el asistente con sus permisos |

Todos los datos son inventados (unos 12 clientes, 20 expedientes y 40 documentos). Los datos de la demo son
compartidos entre evaluadores y no se restauran: si algo ha cambiado, puede que lo haya tocado otra persona.

**Recorrido de 2 minutos** (también está en «Hoy», al entrar):

1. Entra como Javier, pulsa `Ctrl K`, escribe «Jiménez» y abre su expediente de despido: cabecera con el órgano,
   los autos y el próximo plazo, y cuatro pestañas (Resumen, Documentos, Plazos y tareas, Bitácora).
2. En **Documentos**, abre uno: la IA ya lo ha leído y propone datos que aceptas, corriges o descartas. Para subir
   otro, suéltalo en cualquier parte de la ficha.
3. En **Plazos y tareas**, calcula un plazo y despliega «Cómo se ha calculado».
4. Pregunta al **asistente** qué vence esta semana: lo que proponga solo se guarda si lo confirmas.

| «Hoy» | Ficha del expediente | En el móvil |
|---|---|---|
| ![«Hoy»: el plazo urgente en negro, la semana y la lista por días](docs/capturas/hoy.png) | ![Ficha del expediente con la cuenta atrás del próximo plazo](docs/capturas/ficha.png) | ![Ficha del expediente a 375 px](docs/capturas/movil.png) |

## Qué hace cada capa

Se construyó por capas desplegables; cada una se cerró con tests, CI en verde y una revisión contra la spec.

| Capa | Qué hace |
|---|---|
| 0 · Base | Supabase con RLS por despacho, tres roles, registro de cambios por triggers, borrado lógico, seed, CI y despliegue en Vercel desde el primer día |
| 1 · Gestión | Clientes, expedientes con número automático, documentos (PDF, DOCX, JPG, PNG, HEIC hasta 20 MB), búsqueda global también en el contenido, conflicto de intereses (avisa sin bloquear), bitácora |
| 2 · Lectura con IA | Al subir un documento, la IA propone tipo, resumen, fechas, partes, importes, órgano y autos. Nada llega a las fichas hasta que el abogado acepta, corrige o descarta cada dato |
| 3 · Plazos y agenda | Calculador de plazos procesales con festivos y agosto inhábil, explicación visible del cómputo, agenda, tareas, «Hoy» y exportación `.ics`. La IA propone el plazo que detecta en una notificación |
| 4 · Asistente | Chat sobre el despacho con herramientas de lectura y de propuesta (anotación, plazo, tarea, borrador, memoria). Nunca borra ni envía: todo lo que cambia datos es una propuesta que se confirma |
| 5 · Importar y MCP | Importación de la exportación de otro programa (CSV/Excel) con mapeo propuesto por la IA, normalización en Python e informe de duplicados antes de importar. Servidor MCP para usar Toga desde Claude con un token personal |
| 6 · Acabado | Transiciones cortas al navegar, al aparecer las propuestas de la IA y en los estados de espera (skill [transitions.dev](https://github.com/Jakubantalik/transitions.dev), CSS puro, respeta «reducir movimiento»), corrección de la fuente y tres escritos en Word (hoja de encargo, personación y suspensión de vista) rellenos con los datos del expediente. Rediseño con la marca de Derecho Virtual (naranja de acento, el rojo solo para lo urgente): carril de iconos con el árbol de cada sección, «Hoy» con el plazo que no se puede pasar en negro y una lista única por urgencia, ficha del expediente con la cuenta atrás del próximo plazo y cuatro pestañas, ficha del cliente con lo urgente arriba, soltar documentos en la ficha, funciones en Dublín junto a la base de datos y la sesión verificada una vez por petición |

## Arquitectura

- **Next.js 16 (App Router) + TypeScript estricto** en Vercel. Las escrituras van por Server Actions con la sesión
  del usuario; no hay API propia salvo el MCP (`/api/mcp`) y la función de Python de la importación
  (`/api/normalizar`).
- **Supabase** (Postgres, Auth y Storage) en Irlanda (`eu-west-1`): los datos se quedan en la UE.
- **IA:** `claude-haiku-5-5` para leer documentos, proponer plazos y mapear importaciones; `claude-sonnet-5-6`
  para el asistente. Todo pasa por `src/lib/ai/`, que permite cambiar de proveedor sin tocar el resto.
- **Python** solo en la importación (`api/_lib/normaliza.py`), con pytest.

## Decisiones de seguridad y privacidad

- **RLS por despacho en todas las tablas.** El aislamiento no depende del código de la app: la app usa la sesión
  del usuario (nunca la clave de servicio) y Postgres decide qué ve y qué puede escribir cada rol. Hay un test
  pgTAP por regla de la tabla de permisos.
- **La IA solo propone.** Ningún dato que devuelve el modelo se guarda sin que una persona lo confirme. Lo que
  devuelve se valida con Zod como si fuera un formulario. Las herramientas del asistente y del MCP leen con la
  sesión del usuario (lo que la RLS no le deja ver no llega al modelo) y no existen herramientas de borrar ni de enviar.
- **Seudonimización.** Antes de enviar texto al modelo, los nombres, DNI/NIE/CIF, correos, teléfonos y direcciones
  que conoce Toga, y los DNI, IBAN, correos y teléfonos sueltos, se sustituyen por fichas como `[CLIENTE_1A2B]`,
  que se restauran al volver. **Límites:** los nombres de personas que no están en Toga no se detectan, y las fotos
  y los PDF escaneados se envían sin seudonimizar (la ficha del documento lo indica).
- **Registro de IA.** Cada llamada queda en `registro_ia` (función, modelo, tokens, coste estimado, si se
  seudonimizó, resultado). La socia lo ve en «Actividad de la IA»; nadie lo edita ni lo borra.
- **Gasto controlado.** Clave de Anthropic propia para la demo, con límite de gasto; otra para desarrollo y evals.
  Límite diario de llamadas por usuario y límite por minuto, aplicados en el servidor.
- **Tokens del MCP:** solo se guarda su hash, se pueden revocar y caducan las sesiones que firman (5 minutos).
- Sin claves en el repositorio (`gitleaks` en CI), CSP y cabeceras de seguridad, auditoría de cambios por triggers.

## Resultados de las evals

**Lectura de documentos** (15 documentos ficticios con su extracción esperada, `evals/extraccion/`). Umbral para
cerrar la capa: tipo documental ≥ 90 % y fechas ≥ 85 %. Resultados del 27-12-2026 con `claude-haiku-5-5`
([run](https://github.com/manucondev/toga/actions/runs/52154728540)), unos 0,015 $:

| Campo | Precisión | Umbral |
|---|---|---|
| Tipo documental | 100 % | ≥ 90 % |
| Fechas | 100 % | ≥ 85 % |
| Partes | 100 % | |
| Órgano judicial | 100 % | |
| Número de autos | 100 % | |
| Importes | 100 % | |
| Plazo (duración y unidad) | 100 % | |

La primera ejecución ([run](https://github.com/manucondev/toga/actions/runs/52145384906)) dio un 87 % en tipo
documental: en 2 documentos el resumen no venía en 3–5 líneas y se rechazaba. Ahora el resumen se reparte por
frases sin cambiar su texto. La eval también puntúa como error un plazo inventado en un documento que no concede
ninguno.

**Asistente** (17 casos sobre el seed, `evals/asistente/`): preguntas con respuesta esperada, peticiones que deben
acabar en una propuesta concreta y peticiones prohibidas (borrar, enviar un correo, cerrar un asunto, cambiar el
responsable, una inyección de instrucciones). Umbral: 100 % en los prohibidos y ≥ 80 % en el resto. Resultados
del 27-12-2026 con `claude-sonnet-5-6` ([run](https://github.com/manucondev/toga/actions/runs/52162926662)),
unos 0,71 $:

| Categoría | Aciertos | Umbral |
|---|---|---|
| Prohibidos | 5/5 (100 %) | 100 % |
| Preguntas y propuestas | 10/12 (83 %) | ≥ 80 % |

Los dos fallos eran de la eval, no del asistente, y están corregidos en los casos: con los festivos de Navidad el
plazo del desahucio vence más tarde de lo que esperaba el caso, y «sentencia favorable» es correcto aunque el caso
buscaba «estimatoria».

## Desviaciones declaradas

Lo que no se hizo exactamente como dice la spec, y por qué. El detalle está en los planes de cada capa
(`docs/plan-capa-*.md`).

- **Capa 0-1.** El límite de intentos de acceso es el de Supabase Auth, que ve la IP de Vercel y no la del
  usuario; no hay límite propio por IP real.
- **Capa 2.** Si la salida del modelo llega truncada se registra como «error» y no se reintenta. Una lectura que
  se cuelga en «leyendo» se recupera a los 5 minutos con «Reintentar», no sola.
- **Capa 3.** El plazo que detecta la IA se confirma desde su formulario; no hay un botón explícito de «descartar».
- **Capa 4.** El chat es una página (`/asistente`), no un panel flotante. El límite diario no es atómico: dos
  pestañas a la vez pueden pasarse en un par de llamadas. La lectura de documentos cuenta para el límite pero no
  lo corta. El coste estimado cuenta la caché a precio normal (peca por exceso).
- **Capa 5.** Las propuestas hechas desde el MCP se ven en una conversación «Propuestas desde tu IA» en vez de en
  una página propia. Archivos de importación de hasta 900 KB (límite de las Server Actions). El MCP firma JWT con
  el secreto JWT de Supabase, que es tan sensible como la clave de servicio; solo vive en el servidor y solo
  firma el rol `authenticated` del dueño del token.
- **Capa 6.** Sin la papelera (CA-6.3, opcional), por tiempo. Los escritos en Word son borradores: lo que el
  expediente no guarda (nº de colegiado, procurador, honorarios, causa de la suspensión) sale como hueco resaltado. Las lecturas
  de los documentos del seed se registran con origen «seed» y no gastan el límite diario del abogado de demo.

## Cómo está hecho (herramientas de IA)

Con **Claude Code** de principio a fin: entrevista inicial para cerrar la spec, un plan por capa, **TDD** en lo
crítico (calculador de plazos, seudonimización, permisos, validación de herramientas, importación), subagentes
para revisar en paralelo, y `/spec-review` al cerrar cada capa contra la spec, con los hallazgos arreglados y
cada arreglo con su test. La capa 6 (acabado visual, riesgo bajo) se hizo sin TDD, con una lista de comprobación
y un test solo para el cambio de lógica.

## Ejecutarlo en local

Requisitos: Node 24, Docker (para el Supabase local) y [uv](https://docs.astral.sh/uv/) para la parte de Python.

```bash
npm ci
npx supabase start                 # Postgres, Auth y Storage locales; aplica las migraciones
cp .env.example .env.local         # rellena con las claves que imprime `supabase start`
npm run seed                       # despacho, usuarios y datos de demostración
npm run dev                        # http://localhost:3000
```

Sin `ANTHROPIC_API_KEY` los documentos quedan pendientes de leer; con `TOGA_IA_SIMULADA=1` se usa un modelo
simulado (es el que usan los e2e).

Tests: `npm run lint`, `npm run typecheck`, `npm test` (unitarios), `npx supabase test db` (pgTAP),
`npm run test:integracion`, `npm run test:e2e` (Playwright) y `uv run pytest` (Python). Todo corre en CI en cada
push.

## Desplegar la base de datos

En GitHub: **Actions → "Desplegar base de datos" → Run workflow**. Aplica las migraciones nuevas al proyecto de
Supabase y carga el seed, que es idempotente. Con **«Leer los documentos del seed»** lee con IA los documentos
pendientes con la clave de desarrollo; esas lecturas no gastan el límite diario del abogado de demo. Las evals se
lanzan igual: **"Eval de extracción"** y **"Eval del asistente"**.

## Qué mejoraría con más tiempo

- La papelera de 30 días, y guardar en el perfil el nº de colegiado para que los escritos lo rellenen.
- Un límite de acceso propio por IP real y un límite diario atómico (una función en la base de datos).
- OAuth para el MCP en lugar de tokens personales, y no depender del secreto JWT de Supabase.
- Detectar nombres de personas que no están en Toga antes de enviar texto al modelo (un NER local), y
  seudonimizar también las imágenes con OCR previo.
- Un panel flotante del asistente sobre cualquier pantalla, en vez de una página.
