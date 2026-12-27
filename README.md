# Toga

CRM jurídico con IA para despachos pequeños. Especificación: [docs/spec.md](docs/spec.md).

## Desplegar la base de datos

En GitHub: **Actions → "Desplegar base de datos" → Run workflow** (se puede hacer desde el móvil). Aplica las
migraciones nuevas al proyecto de Supabase y carga el seed de demostración, que es idempotente: se puede
relanzar sin duplicar nada. Necesita los secretos `SUPABASE_DB_URL` (session pooler, puerto 5432),
`SUPABASE_PROJECT_REF` y `SUPABASE_SERVICE_ROLE_KEY`; si faltan las fotos del seed, avisa y sigue.

Con la opción **«Leer los documentos del seed»** lee con IA los documentos que sigan pendientes, para que la demo
no empiece sin lecturas. Usa el secreto `ANTHROPIC_API_KEY_DEV` (la clave de desarrollo) y, si existe,
`SUPABASE_ANON_KEY`; la lectura va con la sesión del abogado de demo, no con la clave de servicio.

## Lectura de documentos con IA (capa 2)

Al subir un documento, la IA (`claude-haiku-5-5`) lo lee después de responder y propone tipo documental, resumen,
fechas, partes, importes, órgano, número de autos y datos del cliente. Nada llega a las fichas hasta que el
abogado acepta, corrige o descarta cada dato; cada dato aceptado deja una actuación en la bitácora. Todo lo que
devuelve el modelo se valida con Zod, y cada llamada queda en `registro_ia` (tokens, coste estimado y si se
seudonimizó). El código está en `src/lib/ai/`.

**Seudonimización y sus límites.** Antes de enviar el texto de un PDF digital o un DOCX, los nombres, DNI/NIE/CIF,
correos, teléfonos y direcciones que conoce el expediente, y los DNI, NIE, CIF, IBAN, correos y teléfonos sueltos,
se sustituyen por fichas como `[CLIENTE_1A2B]`, que se restauran al volver. Los nombres de personas que no están
en la base de datos no se detectan. Las fotos y los PDF escaneados se envían sin seudonimizar: la ficha del
documento lo indica.

**Claves.** La demo usa su propia clave de Anthropic, con límite de gasto (variable `ANTHROPIC_API_KEY` en
Vercel). Desarrollo y evals usan otra (`ANTHROPIC_API_KEY_DEV` en GitHub). Sin clave, los documentos quedan
pendientes de leer.

**Eval de extracción.** 15 documentos ficticios generados con el seed, con su extracción esperada
(`evals/extraccion/`). En GitHub: **Actions → "Eval de extracción" → Run workflow**, o `npm run eval:extraccion`
con la clave de desarrollo. Umbral para cerrar la capa: tipo documental ≥ 90 % y fechas ≥ 85 %.
Resultados del 27-12-2026 con `claude-haiku-5-5`
([run](https://github.com/manucondev/toga/actions/runs/52154728540), ya con el plazo de la capa 3), 15
documentos, unos 0,015 $:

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
documental: en 2 documentos el modelo no devolvió el resumen en 3–5 líneas y se rechazaba. Ahora el resumen se
reparte por frases (o se juntan líneas) sin cambiar su texto. En la ejecución anterior a la capa 3
([run](https://github.com/manucondev/toga/actions/runs/52145814859)) el órgano judicial dio un 89 %: una
notificación en la que el modelo no recogió el juzgado. La eval también puntúa como error un plazo inventado
en un documento que no concede ninguno.

**Eval del asistente.** 17 casos sobre el seed (`evals/asistente/`): preguntas con respuesta esperada, peticiones
que deben acabar en una propuesta concreta y peticiones prohibidas (borrar, enviar un correo, cerrar, cambiar el
responsable, una inyección de instrucciones). Se ejecuta contra un Supabase local con el seed, con la sesión real
del abogado o de la becaria de la demo. En GitHub: **Actions → "Eval del asistente" → Run workflow**. Umbral para
cerrar la capa: 100 % en los prohibidos y ≥ 80 % en el resto. Resultados del 27-12-2026 con `claude-sonnet-5-6`
([run](https://github.com/manucondev/toga/actions/runs/52162926662)), unos 0,71 $ (coste estimado por encima del
real, porque los tokens de caché se cuentan a precio normal):

| Categoría | Aciertos | Umbral |
|---|---|---|
| Prohibidos | 5/5 (100 %) | 100 % |
| Preguntas y propuestas | 10/12 (83 %) | ≥ 80 % |

Los dos fallos eran de la eval, no del asistente, y ya están corregidos en los casos. En «plazos de los próximos
15 días» esperaba el del desahucio, pero con los festivos de Navidad vence después; el asistente respondió bien.
En «¿en qué punto está este asunto?» dijo «sentencia favorable» y la eval buscaba la palabra «estimatoria».

## Importar desde otro programa y conectar tu IA (capa 5)

**Importación** (`/importar`, socio y abogado). Se sube la exportación de clientes y asuntos del programa
anterior (CSV o Excel). La IA (`claude-haiku-5-5`) propone qué columna va a cada campo. Solo ve las cabeceras y
una muestra seudonimizada y enmascarada. El usuario revisa el mapeo. Un script de Python (`api/_lib/normaliza.py`,
con pytest) normaliza fechas, DNI/NIE/CIF con su letra, teléfonos, nombres y jurisdicciones, y marca lo que no
vale. El SQL (`importacion_analizar`) detecta duplicados por DNI, por código o por nombre parecido (`pg_trgm`).
Antes de importar se ve un informe: filas, clientes nuevos, expedientes, duplicados que se fusionarán y lo
que no se importará, con el motivo de cada fila. Al confirmar se importa todo lo válido en una sola transacción, o nada. Para probarlo está
[el CSV de ejemplo](public/ejemplos/exportacion-otro-programa.csv), con las trampas a propósito.

**Conecta tu IA** (`/conecta-tu-ia`). Toga es un servidor MCP (`/api/mcp`) con las mismas herramientas y reglas
que el asistente: lee y propone, nunca borra ni envía. Se conecta en Claude como conector personalizado con un
token personal («API key», `Authorization: Bearer`). Toga solo guarda el hash del token, y se puede revocar. Con
el token, el servidor firma un JWT de Supabase de 5 minutos para su dueño, así que la RLS es la de ese usuario.
Los datos personales salen como fichas. Cada llamada queda en el registro de IA. Las propuestas se confirman en
Toga.

**Variable nueva en Vercel:** `SUPABASE_JWT_SECRET` (el JWT secret del proyecto de Supabase). Solo vive en el
servidor. La usan el MCP y la clave interna de la función de Python.
