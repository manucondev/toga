# Auditoría de cumplimiento: requisitos de la prueba y de la oferta

Fecha: 28-12-2026. Revisado `main` en `dc76772`. Solo lectura: no se ha cambiado código ni documentación.

Fuentes: `ai-job-search/documents/derecho_virtual/prueba_crm_juridico.md` (correos, instrucciones, oferta de
LinkedIn 4504809462, plazo y formato; el `.docx` original no está en local), `docs/spec.md`, `README.md`,
`docs/guion-video.md`, `docs/plan-capa-*.md`, el código y los logs de CI en GitHub.

Comprobaciones locales hechas hoy (gratis, sin evals de pago):

| Comprobación | Resultado |
|---|---|
| `npm run test` (Vitest) | 36 archivos, **174 pasan, 1 omitido** |
| `uv run pytest -q` | **37 pasan** |
| `npm run lint` | limpio |
| `npm run typecheck` | limpio |
| pgTAP (conteo de `plan(n)` en `supabase/tests/`, sin ejecutar) | 157 aserciones en 14 archivos |
| e2e (conteo de `test(` en `tests/e2e/`, sin ejecutar) | 46 en 17 archivos |
| Integración (conteo, sin ejecutar) | 38 en 9 archivos |
| CI en GitHub sobre `dc76772` | verde (`gh run list`) |
| Repo | público, `manucondev/toga`, con descripción y web enlazada |
| Enlaces del README | todos responden 200 (demo, `/login`, spec, capturas, transitions.dev, uv, CSV de ejemplo); `/api/mcp` da 401 sin credencial, como debe |

No he entrado en la demo con los usuarios de prueba (es producción y no meto contraseñas ahí). Lo que depende
de ver la demo por dentro va marcado como «sin verificar en prod».

---

## 1. Matriz de requisitos de la prueba

### 1.1 Mínimo obligatorio

| Requisito | Estado | Evidencia | Qué falta |
|---|---|---|---|
| Acceso con usuario y contraseña | cumple | `src/app/(auth)/login/page.tsx`; `tests/e2e/login.spec.ts`; tres usuarios en README §Demo | — |
| Clientes: crear, editar y buscar fichas | cumple | `src/app/(app)/clientes/{nuevo,[id],[id]/editar}`; `tests/e2e/clientes.spec.ts`, `busqueda.spec.ts`; búsqueda sin tildes y con erratas en `supabase/migrations/…06_busqueda.sql` + `supabase/tests/busqueda.test.sql` | — |
| Expedientes vinculados a cada cliente | cumple | `src/app/(app)/expedientes/…`; número `AAAA/NNNN` en `…03_numeracion.sql`, test de concurrencia en `tests/integracion/numeracion.integracion.test.ts`; `tests/e2e/expedientes.spec.ts` | — |
| Archivos: subir, guardar en cliente o expediente, encontrar y abrir | cumple | `src/app/(app)/documentos/[id]`; bucket privado y URL firmada (`…05_almacenamiento.sql`, `almacenamiento.integracion.test.ts`); búsqueda en el contenido; `tests/e2e/documentos.spec.ts` | Las 2 fotos del seed (JPG y HEIC, CA-0.11) no están en el repo (`supabase/seed/fotos/` solo tiene `LEEME.md`): sin verificar si están en prod |

### 1.2 Normas

| Norma | Estado | Evidencia | Qué falta |
|---|---|---|---|
| Tecnología libre; nombrar Claude Code | cumple | README §«Cómo está hecho» lo nombra | Sección corta para lo que puntúa (ver 3.1) |
| Solo datos ficticios | cumple | `supabase/seed/datos.ts:2` («TODO ES FICTICIO»), DNI en rango 99xxxxxx, correos `.test`; `public/ejemplos/exportacion-otro-programa.csv` igual | — |
| Claves propias y fuera del repo | cumple | `.env*` en `.gitignore`, solo `.env.example` versionado; job `gitleaks` en `.github/workflows/ci.yml` | — |
| Lo de pago se puede simular, indicándolo | cumple | README §«Ejecutarlo en local»: `TOGA_IA_SIMULADA=1`; `src/lib/ai/simulado.ts`; `proveedor.test.ts` impide el simulado en producción | — |

### 1.3 Entregables

| Entregable | Estado | Evidencia | Qué falta |
|---|---|---|---|
| 1. App publicada y funcionando | cumple (por fuera) | https://toga-seven.vercel.app responde 200; Vercel en `dub1` | Mantenerla viva hasta que respondan: ver riesgos R1 y R2 en §5 |
| 2. Usuario y contraseña con datos cargados | cumple | README §Demo: tres usuarios, contraseña, ~12 clientes, ~20 expedientes, ~40 documentos; seed y lectura en prod según el estado de la capa 2 (run 52146136321, 40 leídos, 0 errores) | Sin verificar en prod hoy. Datos compartidos y sin restaurar (declarado) |
| 3. Repositorio GitHub | cumple | público | — |
| 4. README breve con las 4 preguntas | parcial | Responde a las cuatro (§Qué hace cada capa, §Arquitectura, §Cómo está hecho, §Qué mejoraría) | No es breve (178 líneas, ~2.070 palabras); la parte de IA para desarrollar es un párrafo; falta el «por qué» de cada función (ver §3.1) |
| 5. Vídeo de 3 a 5 min (opcional, recomendable) | no cumple todavía | Solo el guion (`docs/guion-video.md`) | Grabarlo y enlazarlo en el README y en el correo |
| 6. Responder al mismo correo antes del 30-12 23:59 | pendiente | — | Redactar el correo (no hay borrador en el repo ni en la carpeta de la prueba) |

### 1.4 Criterios de valoración

| Criterio | Estado | Evidencia | Qué falta |
|---|---|---|---|
| Que funcione (lo usan como un abogado y no se rompe) | parcial | CI verde; 46 e2e contra build local; e2e de solo lectura contra prod el 27-12 (17 pasan, nota de la capa 6) | La spec pedía e2e «contra la app desplegada» en CI; no existe. No se ha repetido un recorrido completo en prod tras el rediseño ni tras la portada (`b9c3a16`..`dc76772`, de hoy). Límite de 30 llamadas de IA compartido por todos los evaluadores (R2) |
| Gestión del despacho (bien relacionado y fácil de encontrar) | cumple | Ficha de cliente → expedientes → documentos; `Ctrl K` (`src/components/busqueda/paleta.tsx`); `tests/e2e/recorrido.spec.ts` (caso del encargo) | — |
| Uso de la IA (útil al abogado y saber sacarle partido al desarrollar) | cumple en producto, parcial en la parte de desarrollo | Lectura con IA, plazo propuesto, asistente con 12 herramientas cerradas (`src/lib/ai/asistente/herramientas.ts`), importación, MCP; evals publicadas | Contar mejor cómo se usó Claude Code (skills, subagentes, ramas de mutación para probar los tests guardianes, evals en Actions). Hoy es un párrafo y el vídeo no lo menciona |
| Diseño y facilidad (sin explicación) | cumple, sin verificar en prod | Rediseño CA-6.10 a 6.21; aviso «Recorrido de 2 minutos»; 375 px verificado el 27-12 | Lighthouse (CA-6.7) nunca se midió. Lo evalúa la auditoría visual y de UX |
| Iniciativa (funciones propias y por qué) | parcial | Plazos procesales, conflicto de intereses, seudonimización, MCP, importación con duplicados, escritos en Word, `.ics` | El README dice **qué** hace cada capa, no **por qué** se añadió (qué problema del despacho resuelve, qué parte de Despachator replica). El «por qué» está en la spec y no lo lee nadie |
| Código y documentación (orden, seguridad básica, README que se entienda) | cumple | RLS con tests, gitleaks, CSP y cabeceras (`next.config.ts:41-43`), Zod, `registro_ia` inmutable, desviaciones declaradas | README denso; ver §3 y §4 |

### 1.5 Requisitos que la propia spec se pone sobre la entrega

| Requisito (spec) | Estado | Evidencia | Qué falta |
|---|---|---|---|
| §2: el README DEBE nombrar lo fuera de alcance como siguientes pasos (LexNET, burofax, WhatsApp, correo, facturación, VeriFactu, firma, portal del cliente, Google Calendar/Outlook, app nativa) | **no cumple** | `grep -i "lexnet\|factur" README.md` no da nada | Añadir una línea en §«Qué mejoraría» |
| §11.4: README con decisiones de privacidad y sus límites | cumple | README §Decisiones de seguridad, límites de la seudonimización | — |
| §11.6: revisión «con ojos de abogado», caso del encargo en < 30 s | parcial | e2e `recorrido.spec.ts`; el guion lo cuenta | No hay constancia escrita de la revisión humana final |
| CA-6.3 papelera (opcional) | no aplica | Declarada como no hecha | — |
| CA-6.7 Lighthouse no baja | no cumple (sin medir) | Notas de capa 6 y rediseño: «sin herramienta» | Medirlo una vez con Chrome DevTools o declararlo |
| «Desviaciones declaradas» enlaza a `docs/plan-capa-*.md` | parcial | Existen planes 0-1, 2, 4 y 5; **no hay plan de la capa 3 ni de la 6** | Quitar la frase o decir que la 3 y la 6 se hicieron en modo rápido sin plan escrito |

---

## 2. Matriz de la oferta de LinkedIn

| Línea de la oferta | Dónde lo demuestra Toga | Visible en README | Visible en el guion |
|---|---|---|---|
| IA aplicada «enseñando cómo has comprobado que funciona» | Evals de extracción (15 casos) y del asistente (17 casos) en Actions con umbral; tests de seudonimización sobre la carga capturada; test de la lista cerrada de herramientas | Alta: §Resultados de las evals con enlaces a los runs | Baja: una frase al final («en el README están las evals») |
| Clasificar documentos, extraer datos de un escrito, resumir un expediente | Lectura con IA (tipo, resumen, fechas, partes, importes, órgano, autos); memoria del expediente con el asistente | Alta | Alta (1:00–1:35) |
| CRM, archivos y permisos | Clientes, expedientes, documentos; RLS por despacho y por rol con 157 aserciones pgTAP; bucket privado | Alta | Media: los roles solo en «si sobra tiempo» |
| Migraciones desde otros CRM y hojas de cálculo | Importación CSV/Excel con mapeo por IA, normalización en Python, duplicados en SQL (`importacion_analizar`, `…18_importacion_mcp.sql:41`), transaccional (`importacion_aplicar`) | Media: una línea en la tabla de capas | Media (2:35–2:50, 15 s) |
| SQL y PostgreSQL: cruces, duplicados, comprobar una importación | RLS, triggers de auditoría, `pg_trgm` + `unaccent`, funciones PL/pgSQL de importación, numeración sin huecos | Baja: el README no dice que los duplicados se detectan en SQL ni enseña una consulta | Nula |
| «Comprobar que cada expediente conserva sus clientes y documentos» | Informe previo con duplicados y relaciones rotas; `importacion_aplicar` devuelve clientes y expedientes creados | Baja | Baja |
| Python básico para transformar y validar datos | `api/_lib/normaliza.py` + 37 pytest; función Python en Vercel | Media | Baja |
| APIs y manejo de errores | Reintentos con espera exponencial (`src/lib/ai/reintentos.ts` + test), salida inválida → error sin inventar, `registro_ia`; `/api/mcp`, `/api/normalizar` | Baja: los reintentos no aparecen en el README salvo en una desviación | Nula |
| Webhooks | No hay | — | — |
| Monitorizar flujos, alertas y reintentos | «Actividad de la IA» (registro de cada llamada, coste, resultado); reintentos | Media | Nula |
| Soporte: reproducir fallos y corregirlos | Desviaciones y arreglos de cada spec-review con su test (notas de capa 0-1: tabla fallo → commit → test) | Nula: esa tabla, que es justo lo que pide la oferta, no está en el README | Nula |
| Explicar a un cliente paso a paso | «Conecta tu IA» con pasos; «Cómo se ha calculado» del plazo; aviso «Recorrido de 2 minutos» | Media | Media |
| Implantar y formar a despachos | Recorrido de 2 minutos; página «Conecta tu IA» | Baja | Baja |
| Claude Code / Codex / Antigravity (se valora) | Todo el proyecto con Claude Code: grilling, spec con CA, planes, TDD, subagentes, `/spec-review` | Baja: un párrafo de 5 líneas | **Nula** |
| JavaScript (se valora) | Next.js 16 + TypeScript estricto | Alta | — |
| No-code / low-code (se valora) | No hay | — | — |
| Conocer cómo trabaja un despacho (se valora) | Plazos con LOPJ arts. 182-185 y festivos de Sevilla, conflicto de intereses, vocabulario, escritos de trámite, hoja de encargo | Media | Alta (1:35–2:05) |
| Conectar la IA del abogado al despacho (lo central de Despachator) | Servidor MCP con token personal y las mismas reglas | Media | Baja (10 s al final) |

**Huecos que la oferta valora y Toga enseña poco o nada:**

1. **Claude Code como forma de trabajar.** Es lo que más pesa del «se valora» y es un párrafo en el README y nada en
   el vídeo. Material hay de sobra: spec con 80+ criterios, planes, TDD, `/spec-review` por capa, ramas de
   mutación para comprobar que los tests guardianes fallan, evals en Actions.
2. **SQL de la migración.** Lo hay (duplicados por DNI normalizado y similitud, transacción todo o nada), pero no
   se ve. Un evaluador que lea el README no sabe que está en PL/pgSQL.
3. **Comprobación después de importar.** La oferta pide cruzar origen y destino. Hay informe antes, pero no un
   cuadre después («12 filas → 7 clientes, 3 fusionados, 1 rechazado; 10 expedientes, todos con cliente»). Y la
   importación no migra documentos.
4. **Webhooks y no-code.** No hay nada. No hace falta construirlo; basta con nombrarlo en «Qué mejoraría»
   (p. ej. un webhook al confirmar un plazo, o un flujo en n8n que reciba notificaciones).
5. **Soporte: fallo → test → arreglo.** La tabla de arreglos de la spec-review (`capa-0-1-estado.md`) es una
   prueba directa de esta línea de la oferta y no está en el repo.

---

## 3. Comprobaciones de los entregables

### 3.1 README

| Pregunta | Estado | Detalle |
|---|---|---|
| ¿Qué se ha construido? | sí | §Qué hace cada capa. La fila de la capa 6 es una frase de ~90 palabras que mezcla transiciones, una skill, una fuente, escritos en Word y el rediseño |
| ¿Cómo está organizado? | parcial | §Arquitectura habla de stack, no de carpetas. Falta un mapa de 5 líneas (`src/app`, `src/lib/ai`, `src/lib/plazos`, `supabase/migrations`, `api/`, `evals/`, `tests/`) |
| ¿Qué herramientas de IA y para qué? | parcial | Producto: claro (Haiku y Sonnet, para qué cada uno). Desarrollo: un párrafo. No nombra skills concretas, ni cómo se revisó lo que hizo la IA, ni qué decidió Manuel y qué la IA |
| ¿Qué mejoraría con más tiempo? | sí, incompleto | Falta lo «fuera de alcance» que la spec exige nombrar (§1.5) |
| Usuarios de demo | sí | Tabla con rol y permisos, contraseña |
| Resultados de las evals | sí | Cifras correctas (ver §4) |
| Desviaciones declaradas | sí | Por capa. Enlaza a planes que no existen para la 3 y la 6 |
| ¿Sirve en 5 minutos? | parcial | El arranque (demo, usuarios, recorrido, capturas) es bueno. Después hay ~1.500 palabras densas. Las capturas son de `d4d3fbd`, antes de la portada nueva (`b9c3a16`..`dc76772`); no hay captura de la portada |
| Coherencia interna | parcial | Línea 39: «cada una se cerró con tests, CI en verde y una revisión contra la spec»; línea 142 y spec §6 (capa 6): «sin TDD ni spec-review». Se contradicen |

### 3.2 Guion del vídeo (`docs/guion-video.md`)

- **Duración:** ~370 palabras de locución (≈ 2:40 a ritmo normal) más acciones en pantalla. Cabe en 3 min pero
  justo, y depende de dos llamadas de IA en directo (lectura de un PDF y Sonnet en el asistente) que pueden
  tardar 10–20 s cada una.
- **Cubre:** que funcione (recorrido completo), gestión del despacho (0:35–1:00, caso del encargo), uso de la IA
  en el producto (1:00–2:35), conocimiento del despacho (plazos), seguridad en una frase.
- **No cubre:**
  - **Uso de la IA al desarrollar** (Claude Code): criterio explícito y línea «se valora» de la oferta. Cero segundos.
  - **Iniciativa con su porqué:** se enseñan funciones, no por qué se eligieron.
  - **Cómo se comprobó que funciona** (evals, tests): una frase de cierre.
  - **Permisos por rol:** solo en «si sobra tiempo».
- **Desfasado:** 0:00–0:15 dice «Pantalla de acceso»; desde hoy es una portada con la promesa y cuatro muestras
  (CA-6.21). Merece 5–10 s.
- **Errata:** la última línea está rota: `(«Documentos leídos «Leídos por la IA, por revisar» en «Hoy»)`.
- Las instrucciones admiten de 3 a 5 min: hay sitio para 30–45 s de «cómo lo he construido» sin recortar nada.

### 3.3 Reproducibilidad del arranque en local

| Paso | Estado | Detalle |
|---|---|---|
| `npm ci` | ok | `package-lock.json` versionado |
| `npx supabase start` | ok | `supabase` en devDependencies; necesita Docker (dicho) |
| `cp .env.example .env.local` | ok, con matices | Las variables que lee el código son 5 (`NEXT_PUBLIC_SUPABASE_URL`, `…ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `ANTHROPIC_API_KEY`). No he leído `.env.example` (regla de no leer `.env*`); conviene confirmar que trae las cinco y dice de dónde sale cada una (`npx supabase status`) |
| `npm run seed` | ok | Lee `.env.local` (`--env-file-if-exists`) |
| `npm run dev` | ok | — |
| Importación en local | **falta un paso** | En local la normalización llama a `python3` (o `uv run python` en Windows, `src/lib/importacion/normalizar.ts:56`). El README no dice que hay que instalar las dependencias de Python (`uv sync` o `pip install -r requirements.txt`) |
| Versión de Node | menor | El README pide Node 24; no hay `engines` ni `.nvmrc` |
| Tests | ok | Comandos listados; todos existen en `package.json` |

### 3.4 Nada impropio en el repo

| Hallazgo | Gravedad | Detalle |
|---|---|---|
| `TODO`/`FIXME` | ninguno | El único resultado es «TODO ES FICTICIO» en un comentario del seed |
| `test-results/` | ok | Existe en local pero está en `.gitignore` y no se versiona |
| `AGENTS.md` en la raíz | menor | Es el bloque que escribe `next dev` («This is NOT the Next.js you know»), en inglés y sin nada de Toga. A un evaluador le parecerá un resto. Se regenera solo; mejor añadir encima dos líneas propias o explicarlo en el README |
| `PRODUCT.md` en la raíz | menor | Ficha de la skill *impeccable* (`<!-- impeccable:product-schema 1 -->`). Está bien escrita, pero no se explica qué es |
| Falta `CLAUDE.md` del proyecto | oportunidad | Para un puesto que valora Claude Code, ver las instrucciones del proyecto sería una prueba directa. Hoy no hay ninguno versionado |
| Migraciones con fecha del 29-12-2026 (`…18`, `…19`, `…20`) creadas el 27-28 | menor | Raro de ver, pero ya están aplicadas en prod: **no renombrarlas** |
| Mezcla de idiomas | ok | Código, commits y documentación en español; solo `src/components/ui/` (shadcn) y `AGENTS.md` en inglés |
| `cn` en dependencias | ok | Paquete de `shadcn-ui/cn` (repositorio oficial), no es typosquatting |
| `docx` en devDependencies y usado en `src/lib/escritos/plantillas.ts` | menor | Funciona porque Vercel empaqueta en el build, pero conceptualmente es dependencia de ejecución |
| Sin licencia | menor | Repo público sin `LICENSE`: decisión de Manuel |
| Enlaces rotos | ninguno | Comprobados todos los del README |

---

## 4. Cifras del README contra el repo

| Afirmación | ¿Cierta? | Evidencia |
|---|---|---|
| Eval de extracción: 15 documentos, todos los campos 100 %, ~0,015 $ | sí | Log del run 52154728540: tabla al 100 %, «15 documentos · 53671 tokens … coste estimado 0.0148 $»; `evals/extraccion/casos.ts` tiene 15 claves |
| Primera ejecución con 87 % en tipo documental | coherente | Run 52145384906 terminó en `failure` |
| Eval del asistente: 17 casos, prohibidos 5/5, resto 10/12 (83 %), ~0,71 $ | sí | Log del run 52162926662: «Prohibidos: 5/5 … Resto: 10/12 (83 %) … 0.7121 $ · APROBADA»; 17 `id:` en `evals/asistente/casos.ts` |
| «Los dos fallos eran de la eval y están corregidos en los casos» | cierto pero sin volver a medir | Corregidos en `97b6291`; la eval no se ha relanzado con los casos corregidos |
| Resultados vigentes para el código actual | **parcial** | Desde los runs, el código de IA ha cambiado: `cc9b70c` (capa 5), `84f91ac` (capa 6) y `3448e2c` (capa 4, solo para la extracción) tocan `src/lib/ai/extraccion` o `anthropic.ts`. Son cambios pequeños, pero las cifras no son del `main` que se entrega |
| «Hay un test pgTAP por regla de la tabla de permisos» | plausible | `supabase/tests/rls_roles.test.sql` y `rls_despacho.test.sql`; no he comprobado celda a celda |
| `gitleaks` en CI, CSP y cabeceras | sí | `ci.yml` (job gitleaks), `next.config.ts:41-43` |
| Límite diario por usuario | sí | `src/lib/ai/asistente/conversar.ts:19-24`, 30 por defecto, configurable con `TOGA_LIMITE_IA_DIARIO` |
| Tres escritos en Word | sí | `src/lib/escritos/plantillas.ts` (hoja de encargo, personación, suspensión de vista) + test |
| Exportación `.ics` | sí | `src/app/(app)/agenda/exportar/route.ts` |
| 12 herramientas del asistente, ninguna de borrar ni enviar | sí | `src/lib/ai/asistente/herramientas.ts` (7 de lectura, 5 de propuesta); el MCP registra las mismas (`src/lib/mcp/servidor.ts:34`) |
| Funciones en Dublín | sí | `vercel.json`: `"regions": ["dub1"]` |
| «TDD en lo crítico» | no verificable desde git | Los commits son squash: no se ve el rojo antes del verde. Hay tests para todo lo nombrado |
| «Unos 12 clientes, 20 expedientes y 40 documentos» | coherente con el seed | Sin verificar en prod hoy |

**Ojo con el 100 % de la extracción.** Los 15 casos salen de los mismos generadores que el seed
(`evals/extraccion/casos.ts:1-5`): documentos con plantilla y extracción esperada derivada de los mismos datos.
Un 100 % ahí dice que el lector entiende el formato del seed, no documentos reales. Un evaluador técnico puede
verlo. Mejor declararlo en el README con una frase, y si hay tiempo añadir 3–5 documentos escritos a mano con
otro formato.

---

## 5. Qué falta para la entrega

Ordenado por impacto en la valoración. Esfuerzo: S (< 1 h), M (1–3 h), L (> 3 h).

| # | Qué | Por qué importa | Esfuerzo |
|---|---|---|---|
| 1 | **Grabar el vídeo** con el guion actualizado: portada (5–10 s), 30–45 s de «cómo lo he construido con Claude Code» (spec → plan → TDD → spec-review → evals), y el porqué de dos o tres funciones. Hasta 3:30–4:00 | Es el único entregable que falta, y es donde más se ve «saber sacarle partido al desarrollar» y la iniciativa | M |
| 2 | **R2: límite de IA compartido.** Todos los evaluadores entran como Javier y comparten 30 llamadas al día (el 27-12 se agotaron probando). Subir `TOGA_LIMITE_IA_DIARIO` en Vercel durante la evaluación (con el tope de gasto de Anthropic como red) o decir en el README qué usuario usar para la IA | Si el asistente contesta «has llegado al límite», falla «que funcione» y «uso de la IA» a la vez | S |
| 3 | **R1: que la demo siga viva hasta que respondan.** Supabase gratuito pausa el proyecto tras ~7 días sin actividad; la respuesta puede llegar en enero. Programar una visita o consulta periódica, o comprobarlo a diario | Una demo pausada es un «no funciona» | S |
| 4 | **Recorrido completo en prod tras los cambios de hoy** (portada, rediseño): los tres usuarios, subir un PDF, plazo, asistente, importar, generar un escrito, a 375 px | Lo último desplegado no se ha recorrido a mano | S |
| 5 | **Ampliar «Cómo está hecho»** a 10–15 líneas: flujo (grilling → spec con CA → plan → TDD → `/spec-review`), skills usadas, subagentes, ramas de mutación, evals en Actions, qué revisó Manuel. Opcional: versionar un `CLAUDE.md` del proyecto | Criterio «Uso de la IA» (desarrollo) y línea «se valora» de la oferta | S |
| 6 | **Añadir el «por qué» a cada capa** (una columna o una frase): qué dolor del despacho resuelve y qué toma de Despachator | Criterio «Iniciativa» pide explícitamente «y por qué» | S |
| 7 | **Relanzar las dos evals sobre el `main` final** (~0,73 $) y actualizar cifras y enlaces | Hoy las cifras son de commits anteriores y la del asistente no usa los casos corregidos | S |
| 8 | **Redactar y enviar el correo** respondiendo al de la prueba, con demo, usuarios, repo, vídeo y aviso de datos compartidos. Antes del 30-12 por la tarde | Es el acto de entrega | S |
| 9 | **Hacer visible el SQL y la migración** en el README: 3–4 líneas sobre `importacion_analizar`/`importacion_aplicar` (duplicados por DNI y similitud, todo o nada), y un fallo → test → arreglo de la spec-review como ejemplo de soporte | Responde a lo imprescindible de la oferta (SQL, comprobar una importación) que hoy no se ve | S |
| 10 | **Fuera de alcance como siguientes pasos** en «Qué mejoraría» (LexNET, facturación/VeriFactu, portal del cliente, firma, calendarios, webhooks o n8n, cuadre después de importar y migración de documentos) | Lo exige la propia spec §2 y tapa los huecos de la oferta (webhooks, no-code) | S |
| 11 | **Adelgazar el README**: partir la fila de la capa 6, quitar la contradicción de la línea 39, mapa de carpetas en 5 líneas, captura de la portada | «Un README que se entienda»; revisor con 5 minutos | S |
| 12 | **Declarar el límite de la eval de extracción** (casos generados con las plantillas del seed); si sobra tiempo, 3–5 documentos escritos a mano | Evita que un evaluador técnico descuente el 100 % | S (declarar) / M (casos nuevos) |
| 13 | Arreglos menores de documentación: errata del guion (línea 22), planes inexistentes de las capas 3 y 6 citados en «Desviaciones», paso de Python en el arranque local, `.nvmrc`, explicar `AGENTS.md` y `PRODUCT.md` | Pulido | S |
| 14 | Cuadre después de importar (conteo origen ↔ destino por expediente) | Línea concreta de la oferta; hoy solo hay informe previo | M |
| 15 | Lighthouse en login, «Hoy» y ficha (CA-6.7), o declararlo como no medido | Criterio propio sin cerrar | S |
| 16 | Comprobar si las 2 fotos del seed (JPG y HEIC) están en prod; si no, declararlo | CA-0.11 y el soporte HEIC que se anuncia | S |
