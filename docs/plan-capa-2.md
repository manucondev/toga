# Toga, capa 2 (lectura de documentos con IA): plan de implementación

> **Para quien implementa:** sesión nueva con `/tdd`, implementando este plan tarea a tarea, un test cada vez
> (red → green), commit por tarea.

**Objetivo:** al subir un documento, la IA lo lee sola y propone tipo documental, resumen, fechas, partes, importes,
órgano, número de autos y datos del cliente. El abogado acepta, corrige o descarta cada dato antes de que nada
llegue a las fichas.

**Arquitectura:** toda llamada a un modelo pasa por `src/lib/ai/`. Un proveedor es una interfaz con dos
implementaciones: Anthropic y la simulada para tests y e2e. La lectura se lanza con `after()` de Next al registrar
el documento y usa la sesión del usuario, nunca la `service_role`, así que la RLS sigue mandando. El texto se
seudonimiza antes de salir y se restaura al volver. La respuesta se valida con Zod aunque la API ya la haya
ajustado al esquema.

**Stack y dependencias** (comprobado el 27-12-2026):
- `@anthropic-ai/sdk` 1.25 (anthropics/anthropic-sdk-typescript; mantenedores de anthropic.com): cliente de la
  API. Es la única dependencia nueva. Salidas estructuradas con `client.messages.parse()` y
  `output_config.format` = `zodOutputFormat(esquema)` desde `@anthropic-ai/sdk/helpers/zod`.
- Modelo `claude-haiku-5-5`: entrada de texto e imágenes, $0,10 / $0,50 por millón de tokens hasta 100.000 de
  entrada; caché de prompts desde 512 tokens. Leer un documento cuesta menos de una décima de céntimo.
- `after` de `next/server` (Next 16.5.3 instalado): ejecuta la lectura después de responder.

**Spec:** `docs/spec.md`, capa 2 (CA-2.1 a CA-2.12) y sección 7 (CA-7.1, 7.3 a 7.6), más CA-9.3.

## Restricciones globales

- Todo lo de `docs/plan-capa-0-1.md` sigue vigente (RLS, sin claves en el repo, datos ficticios, español de despacho).
- Ninguna llamada a un modelo fuera de `src/lib/ai/`. Ningún import de `@anthropic-ai/sdk` fuera de su adaptador.
- `ANTHROPIC_API_KEY` solo en el servidor. Nunca con prefijo `NEXT_PUBLIC_` y nunca en el bundle: se amplía el
  test `bundle_sin_service_role` de la capa 1.
- La salida del modelo es entrada no fiable: se valida con Zod antes de guardarla o mostrarla (spec §7.4).
- Nada de lo extraído se escribe en clientes, expedientes o partes sin la confirmación del abogado (CA-2.5).
- El proveedor simulado NO DEBE poder activarse en producción (`VERCEL_ENV=production`), aunque esté puesta la
  variable que lo elige.
- En Haiku 5.5, las salidas estructuradas no garantizan las mayúsculas de los `enum`, y una propiedad opcional
  puede perderse si va antes de una obligatoria. Por eso todas las propiedades son obligatorias (con `null`
  cuando falta el dato) y los enums se comparan sin distinguir mayúsculas. Fuente: «Structured outputs on Claude
  5.5 and earlier», documentación oficial. Límite: 16 propiedades con unión de tipos por petición.
- Antes de escribir el adaptador: mirar la firma instalada (`.d.ts`) de `messages.parse`, `zodOutputFormat` y los
  bloques de imagen y documento. Una llamada real mínima en cuanto exista.

## Foco de revisión

- La respuesta del modelo trae una ficha (`[CLIENTE_1A2B]`) que no estaba en el diccionario, o la ficha de otro
  expediente: se deja tal cual, sin restaurar a ningún dato real. Tarea 3.
- Un documento se borra (borrado lógico) mientras se lee: la lectura no lo resucita ni escribe en él. Tarea 5.
- Dos lecturas del mismo documento a la vez (doble clic en «Reintentar»): solo una llama al modelo. Tarea 5.
- Un becario abre un documento con propuesta: ve la propuesta, pero no puede aplicarla (RLS, no solo el botón). Tarea 6.
- Una foto HEIC: al modelo va la copia JPEG de la vista previa, porque la API no admite HEIC. Si no hay copia,
  la lectura acaba en `error` con un motivo legible. Tarea 5.

## Estructura de archivos

```
supabase/migrations/2026122700001_registro_ia.sql   # tabla registro_ia + RLS; documentos.error_lectura
src/lib/ai/
  proveedor.ts            # interfaz Proveedor + elegirProveedor() (Anthropic o simulado, con la guarda de producción)
  anthropic.ts            # único adaptador del SDK: parse(), imagen/PDF, cache_control en el system
  simulado.ts             # respuestas fijas por nombre de archivo, para e2e y tests
  reintentos.ts           # espera exponencial ante 429/5xx/timeout, con sleep inyectable
  registro.ts             # escribe una fila de registro_ia por intento
  coste.ts                # coste estimado a partir de los tokens (tabla de precios con fuente y fecha)
  seudonimizar.ts         # diccionario del expediente + regex → fichas; restaurar()
  extraccion/esquema.ts   # esquema Zod de la extracción + normalizar() (enums, fechas ISO)
  extraccion/prompt.ts    # prompt del sistema (≥512 tokens, para que entre en caché)
  extraccion/leer.ts      # orquesta: estado, seudonimizar, llamar, validar, reintentar, restaurar, guardar
src/app/(app)/documentos/lectura-acciones.ts   # reintentar, aplicar y descartar datos propuestos
src/components/lectura/   # estado de lectura y panel de revisión
evals/extraccion/         # casos (documento + extracción esperada) y script de puntuación
.github/workflows/eval-extraccion.yml           # eval a mano (workflow_dispatch), con la clave de desarrollo
```

### Tarea 1: registro de IA y estado de error

**Objetivo:** existe `registro_ia` (campos de la spec §5) con RLS por despacho. Cada usuario ve las filas de su
despacho y nadie las edita ni las borra. `documentos` gana `error_lectura text`, el motivo legible del error.

**Cubre:** CA-2.10, CA-7.6 (estructura), CA-0.1 y CA-0.2 para la tabla nueva.

**Archivos:** migración nueva; `supabase/tests/registro_ia.test.sql` (pgTAP).

**Tests:**
- `registro_ia_aislado_por_despacho`: un usuario de otro despacho no lee ni inserta filas ajenas.
- `registro_ia_no_se_edita_ni_borra`: update y delete denegados también al socio (es un registro de auditoría).
- `registro_ia_seudonimizado_obligatorio`: la columna `seudonimizado` es `not null`.

### Tarea 2: esquema de la extracción

**Objetivo:** un esquema Zod con todo lo de CA-2.2 y una función `normalizar()` que se aplica antes de validar:
pasa los enums a minúsculas, acepta fechas `AAAA-MM-DD` y rechaza las imposibles, recorta espacios.

**Cubre:** CA-2.2, CA-9.3.

**Archivos:** `src/lib/ai/extraccion/esquema.ts` y su test.

**Interfaces:**
```ts
type Extraccion = { tipo_documental: TipoDocumental; resumen: string; // 3–5 líneas
  fechas: { fecha: string; significado: string }[]; partes: { nombre: string; rol: string; documento: string | null }[];
  importes: { cantidad: number; concepto: string }[]; organo: string | null; numero_autos: string | null;
  cliente_detectado: { nombre: string | null; documento: string | null; email: string | null; telefono: string | null; direccion: string | null } };
```

**Tests:**
- `esquema_acepta_extraccion_completa`: un ejemplo válido de cada tipo documental pasa.
- `normalizar_enum_sin_mayusculas`: `"Sentencia"` se normaliza a `sentencia`.
- `rechaza_tipo_desconocido`: `"recurso de casación"` no valida (no está en la lista de CA-2.2).
- `rechaza_fecha_imposible`: `2026-02-30` no valida.
- `resumen_fuera_de_rango`: más de 5 líneas o vacío no valida (la API no impone longitudes).
- `documento_detectado_se_normaliza`: un DNI con guiones sale con el formato de `normalizarDocumentoIdentidad`;
  uno con letra incorrecta se convierte en `null` en lugar de llegar a una ficha.

### Tarea 3: seudonimización

**Objetivo:** `seudonimizar(texto, entidades)` sustituye los datos conocidos del expediente y los patrones
(DNI, NIE, CIF, IBAN, teléfono, correo) por fichas estables. `restaurar(valor, mapa)` deshace la sustitución en
textos y en objetos anidados. TDD obligatorio (spec §10).

**Cubre:** CA-7.5, CA-2.6 (texto).

**Archivos:** `src/lib/ai/seudonimizar.ts` y su test.

**Interfaces:**
```ts
type Entidad = { tipo: "CLIENTE" | "CONTRARIO" | "PARTE" | "DNI" | "EMAIL" | "TELEFONO" | "DIRECCION"; valor: string };
function seudonimizar(texto: string, entidades: Entidad[], mapa?: Mapa): { texto: string; mapa: Mapa };
function restaurar<T>(valor: T, mapa: Mapa): T;
```

**Tests:**
- `sustituye_nombre_conocido`: «Elena Popescu» → `[CLIENTE_xxxx]`, también en mayúsculas y sin tildes.
- `sustituye_patrones_sueltos`: un DNI, un IBAN, un correo y un teléfono que no están en la base de datos.
- `ficha_estable`: el mismo valor recibe la misma ficha en dos llamadas con el mismo mapa.
- `ida_y_vuelta_sin_perdida`: `restaurar(seudonimizar(t))` devuelve `t` en 20 textos del seed.
- `restaura_objeto_anidado`: restaura dentro de la extracción (partes, cliente_detectado).
- `ficha_desconocida_no_se_restaura`: una ficha ajena al mapa se deja tal cual.
- `nombre_dentro_de_otra_palabra`: «Ana» no se sustituye dentro de «Mariana».

**Notas:** la ficha lleva un sufijo aleatorio por mapa, no un hash del dato, para que no se pueda deducir el nombre.

### Tarea 4: módulo de IA y adaptador de Anthropic

**Objetivo:** `elegirProveedor()` devuelve el adaptador de Anthropic, o el simulado si `TOGA_IA_SIMULADA=1` y no
es producción. El adaptador envía texto, imagen (JPEG o PNG) o PDF escaneado. Pone `cache_control` en el prompt
del sistema y devuelve la salida parseada y los tokens usados. `conReintentos()` repite ante 429, 5xx y tiempo
agotado con espera exponencial, como máximo 3 veces, y registra cada intento.

**Cubre:** CA-2.4, CA-7.4, CA-7.6.

**Archivos:** `src/lib/ai/{proveedor,anthropic,simulado,reintentos,registro,coste}.ts` y sus tests.

**Interfaces:**
```ts
interface Proveedor { leer(e: { sistema: string; contenido: Contenido; esquema: ZodType }):
  Promise<{ salida: unknown; modelo: string; tokensEntrada: number; tokensSalida: number }> }
type Contenido = { tipo: "texto"; texto: string } | { tipo: "imagen"; mime: "image/jpeg" | "image/png"; base64: string }
  | { tipo: "pdf"; base64: string };
```

**Tests:**
- `simulado_bloqueado_en_produccion`: con `VERCEL_ENV=production` y `TOGA_IA_SIMULADA=1`, `elegirProveedor()` lanza un error.
- `reintenta_429_y_5xx`: tres fallos transitorios y un éxito → 4 intentos, esperas crecientes (sleep falso).
- `no_reintenta_400`: un error de petición inválida no se repite.
- `maximo_tres_reintentos`: cuatro fallos → error final, sin un quinto intento.
- `cada_intento_en_registro`: un intento fallido y uno bueno dejan dos filas con su resultado.
- `peticion_con_cache_control`: con el SDK doblado desde sus tipos reales, el prompt del sistema lleva `cache_control`.
- `sdk_sin_reintentos_propios`: el cliente se crea con `maxRetries: 0`, para que cada intento pase por `conReintentos`.
- `coste_estimado`: 10.000 tokens de entrada y 1.000 de salida dan 0,0015 $.
- `humo_anthropic_real` *(solo con `ANTHROPIC_API_KEY`, fuera del CI normal)*: una lectura real de un texto corto valida el esquema.

### Tarea 5: la lectura de un documento

**Objetivo:** `leerDocumento(id)` pasa el documento a `leyendo`. Elige el contenido: texto extraído seudonimizado;
imagen o copia JPEG del HEIC; o el PDF si no tiene texto. Llama al modelo con reintentos y valida. Si la validación
falla, reintenta una sola vez. Restaura las fichas y guarda `extraccion` con estado `leido`. Si algo falla, el
estado pasa a `error`, con `error_lectura` y sin datos. `registrarDocumento` la lanza con `after()`, y la acción
`reintentarLectura` también.

**Cubre:** CA-2.1 (servidor), CA-2.3, CA-2.6, CA-2.11, CA-7.3, CA-7.6.

**Archivos:** `src/lib/ai/extraccion/{leer,prompt}.ts`; `src/app/(app)/documentos/{acciones,lectura-acciones}.ts`;
`tests/integracion/lectura.integracion.test.ts` (Supabase local con el proveedor simulado).

**Tests:**
- `respuesta_invalida_reintenta_una_vez`: la primera salida no valida y la segunda sí → `leido`, 2 filas en el registro.
- `dos_respuestas_invalidas_dejan_error`: → `error`, `extraccion` nula, nada inventado.
- `carga_sin_datos_conocidos`: en la petición capturada no aparece ningún nombre, DNI, correo ni teléfono del expediente.
- `imagen_sin_seudonimizar_queda_registrada`: una foto → `registro_ia.seudonimizado = false`.
- `heic_usa_la_copia_jpeg`: el contenido enviado es `image/jpeg` desde `ruta_vista_previa`.
- `heic_sin_copia_queda_en_error`: sin `ruta_vista_previa` → `error` con motivo legible y sin llamada al modelo.
- `documento_ya_leido_no_se_relee`: con `leido` o `revisado`, no hay llamada al modelo (CA-7.3).
- `lectura_concurrente_una_llamada`: dos `leerDocumento` a la vez → una sola llamada (el paso a `leyendo` es
  condicional: `update … where estado_lectura in ('pendiente','error')`).
- `documento_borrado_durante_la_lectura`: no se escribe nada y queda sin resucitar.
- `subida_lanza_la_lectura`: tras `registrarDocumento`, el documento acaba en `leido` con el simulado.

### Tarea 6: estado y revisión en la interfaz

**Objetivo:** la ficha del documento y las listas muestran «Leyendo…», «Leído, pendiente de revisar» o «No se ha
podido leer · Reintentar», y si se envió sin seudonimizar lo dicen. El panel de revisión enseña cada dato
propuesto con Aceptar, Corregir y Descartar. Aceptar tipo documental, órgano, número de autos, datos del cliente
o una parte lo escribe en su ficha. Además deja una actuación `origen = 'ia_confirmada'` y marca el dato como
resuelto. Con todos los datos resueltos, el documento pasa a `revisado`. Las fechas y los importes solo se
muestran: los plazos son de la capa 3.

**Cubre:** CA-2.1 (interfaz), CA-2.5, CA-2.6 (aviso), CA-2.8, CA-2.9.

**Archivos:** `src/components/lectura/*`; `src/app/(app)/documentos/[id]/page.tsx`; `lectura-acciones.ts`;
`tests/e2e/lectura.spec.ts`.

**Tests:**
- `aplicar_valida_con_zod`: la acción rechaza un campo que no existe en la extracción, o un valor corregido inválido.
- `aplicar_no_pisa_sin_confirmar`: si el expediente ya tiene número de autos, la propuesta muestra el valor actual
  y el nuevo, y solo se sustituye al aceptar.
- `parte_aceptada_pasa_por_conflictos`: aceptar una parte contraria que es cliente muestra el aviso de CA-1.14.
- `fechas_e_importes_solo_se_muestran`: la propuesta no ofrece «Aceptar» para fechas ni importes.
- `todo_resuelto_pasa_a_revisado`: aceptar o descartar el último dato deja el documento en `revisado`.
- `aceptado_deja_actuacion_ia`: aceptar un dato crea una actuación con `origen = 'ia_confirmada'`.
- `becario_no_aplica`: la acción falla por RLS, aunque se llame directamente.
- e2e `subir_leer_revisar`: subir un PDF, ver «Leyendo…» y luego la propuesta, aceptar el número de autos y
  verlo en el expediente y en la bitácora (proveedor simulado).
- e2e `error_y_reintentar`: el simulado falla la primera vez; «Reintentar» lo deja leído.
- e2e `aviso_imagen`: una foto muestra «Enviado sin seudonimizar».

### Tarea 7: eval de extracción

**Objetivo:** unos 15 documentos ficticios con su extracción esperada, generados con los mismos generadores del
seed: 12 PDF o DOCX de tipos variados y las fotos si existen. `npm run eval:extraccion` llama al modelo real y
escribe la precisión por campo (tipo documental, fechas, partes, órgano, autos, importes). Termina con código 1 si
tipo documental < 90 % o fechas < 85 %. Un workflow manual lo ejecuta con la clave de desarrollo y deja la tabla en
el resumen.

**Cubre:** CA-2.7, CA-7.1 (usa la clave de desarrollo, no la de la demo).

**Archivos:** `evals/extraccion/{casos,puntuar.ts,ejecutar.ts}`; `.github/workflows/eval-extraccion.yml`; `package.json`.

**Tests:**
- `puntuar_fechas_por_conjunto`: las fechas se comparan como conjunto, sin depender del orden.
- `puntuar_tipo_exacto`: el tipo documental se compara exacto, tras normalizar.
- `umbral_devuelve_codigo`: 89 % en tipo documental → código 1.

**Notas:** la puntuación se prueba con extracciones fijas, sin llamar al modelo. Las cifras reales van al README
con su fecha y su modelo.

### Tarea 8: despliegue y cierre de la capa

**Objetivo:** la capa en producción. `ANTHROPIC_API_KEY` (la clave de la demo, con su límite de gasto) en Vercel.
El workflow «Desplegar base de datos» gana la opción «Leer los documentos del seed», que lee los pendientes con la
clave de desarrollo. El recorrido e2e de la capa 1 se amplía con la lectura. Al final, `/spec-review` contra la
capa 2 y la sección 7.

**Cubre:** CA-2.12, CA-7.1, cierre de la capa (spec §2).

**Tests:**
- `bundle_sin_claves`: ni `ANTHROPIC_API_KEY` ni `sk-ant-` aparecen en `.next/static`.
- `leer_pendientes_del_seed`: el script del workflow solo lee documentos en `pendiente` y es idempotente.
- e2e `recorrido_del_encargo` ampliado: abrir un documento del seed ya leído y ver su resumen.

**Notas:** lo que hace Manuel: crear dos claves en la consola de Anthropic (demo, con límite de gasto, y
desarrollo), poner la de la demo en Vercel y la de desarrollo como secreto `ANTHROPIC_API_KEY_DEV` en GitHub.

## Cobertura de la spec

| Criterio | Tarea | Test |
|---|---|---|
| CA-2.1 | 5, 6 | `subida_lanza_la_lectura`, e2e `subir_leer_revisar`, e2e `error_y_reintentar` |
| CA-2.2 | 2 | `esquema_acepta_extraccion_completa`, `rechaza_tipo_desconocido`, `rechaza_fecha_imposible`, `resumen_fuera_de_rango` |
| CA-2.3 | 5 | `respuesta_invalida_reintenta_una_vez`, `dos_respuestas_invalidas_dejan_error` |
| CA-2.4 | 4 | `reintenta_429_y_5xx`, `no_reintenta_400`, `maximo_tres_reintentos`, `cada_intento_en_registro` |
| CA-2.5 | 6 | `aplicar_no_pisa_sin_confirmar`, `parte_aceptada_pasa_por_conflictos`, `becario_no_aplica`, e2e `subir_leer_revisar` |
| CA-2.6 | 3, 5, 6 | `carga_sin_datos_conocidos`, `imagen_sin_seudonimizar_queda_registrada`, e2e `aviso_imagen` |
| CA-2.7 | 7 | `puntuar_fechas_por_conjunto`, `puntuar_tipo_exacto`, `umbral_devuelve_codigo`; cifras en el README |
| CA-2.8 | 6 | `fechas_e_importes_solo_se_muestran`, `todo_resuelto_pasa_a_revisado` |
| CA-2.9 | 6 | `aceptado_deja_actuacion_ia` |
| CA-2.10 | 1 | `registro_ia_no_se_edita_ni_borra` |
| CA-2.11 | 5 | `heic_usa_la_copia_jpeg`, `heic_sin_copia_queda_en_error` |
| CA-2.12 | 8 | `leer_pendientes_del_seed` |
| CA-7.1 | 7, 8 | — (claves creadas por Manuel; el workflow de eval usa `ANTHROPIC_API_KEY_DEV`) |
| CA-7.3 | 5 | `documento_ya_leido_no_se_relee` |
| CA-7.4 | 4 | `peticion_con_cache_control` |
| CA-7.5 | 3, 5 | `sustituye_nombre_conocido`, `sustituye_patrones_sueltos`, `ficha_estable`, `ida_y_vuelta_sin_perdida`, `carga_sin_datos_conocidos` |
| CA-7.6 | 1, 4, 5 | `registro_ia_seudonimizado_obligatorio`, `cada_intento_en_registro`, `imagen_sin_seudonimizar_queda_registrada` |
| CA-9.1 | 8 | `bundle_sin_claves` |
| CA-9.3 | 2, 6 | `normalizar_enum_sin_mayusculas`, `documento_detectado_se_normaliza`, `aplicar_valida_con_zod` |
| CA-0.1, CA-0.2 (tabla nueva) | 1 | `registro_ia_aislado_por_despacho`, `registro_ia_no_se_edita_ni_borra` |
| Cierre de capa | 8 | e2e `recorrido_del_encargo`; `/spec-review` |
