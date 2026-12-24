# Toga, capas 0 y 1 (base y gestión del despacho): plan de implementación

> **Para quien implementa:** sesión nueva con `/tdd`, implementando este plan tarea a tarea, un test cada vez
> (red → green), commit por tarea.

**Objetivo:** dejar desplegado el mínimo obligatorio de la prueba (login, clientes, expedientes, documentos) sobre
una base multidespacho con RLS, registro de cambios, búsqueda global y conflicto de intereses.

**Arquitectura:** Next.js (App Router) con Server Components y Server Actions; toda regla de acceso vive en
PostgreSQL (RLS y funciones `security invoker`), y el servidor de Next solo usa la clave `anon` con la sesión del
usuario. La lógica pura (DNI, esquemas, normalización) vive en `src/lib/` y se comparte entre cliente y servidor.

**Stack y dependencias** (comprobadas en npm el 23-12-2026: nombre, versión y repositorio oficial):
- `next` 16 (vercel/next.js): framework. `@supabase/supabase-js` 2 y `@supabase/ssr` (supabase/*): cliente y
  sesión por cookies. `supabase` CLI 3 (supabase/cli): Postgres local, migraciones y tests en CI.
- `zod` 4 (colinhacks/zod): un esquema por formulario, compartido cliente/servidor.
- `unpdf` (unjs/unpdf): texto de PDF digitales. `mammoth` (mwilliamson/mammoth.js): texto de DOCX.
  `file-type` (sindresorhus/file-type): tipo real del archivo por sus bytes. `heic-convert`
  (catdad-experiments/heic-convert): copia JPEG de las fotos HEIC para la vista previa (CA-1.16).
- `pdf-lib` (Hopding/pdf-lib) y `docx` (dolanmiu/docx): generar los documentos ficticios del seed.
  `@faker-js/faker` (faker-js/faker) con locale `es`: nombres y direcciones ficticias.
- `vitest` 5 y `@playwright/test` (microsoft/playwright): tests. Tailwind + shadcn/ui (los componentes se copian
  con su CLI, no son una dependencia).
- Escáner de secretos: la GitHub Action oficial `gitleaks/gitleaks-action`. **No** el paquete npm `gitleaks`, que
  no es del proyecto oficial.

**Spec:** `docs/spec.md` (capas 0 y 1, secciones 4, 5, 6 y 9). Planes siguientes: `docs/plan-capa-2.md` … uno por
capa, escritos al cerrar la anterior.

## Restricciones globales

- TypeScript `strict`; ninguna clave en el repositorio; `.env.example` sin valores (CA-0.10).
- La clave `service_role` solo en scripts de seed y migración, nunca en código que llegue a Next (CA-9.1).
- Todas las tablas: `id uuid`, `despacho_id`, `created_at`, `created_by`, `updated_at`, `deleted_at` (spec §5).
- Las consultas normales excluyen `deleted_at is not null`; borrar = poner `deleted_at`.
- Funciones SQL expuestas al cliente: `security invoker` (heredan RLS). Una `security definer` necesita
  justificación escrita en la migración y un test de permisos.
- Textos de interfaz en español con vocabulario de despacho (asunto, autos, órgano, parte contraria).
- Solo datos ficticios en seed, tests y fixtures (CA-9.6).
- Antes de escribir cada adaptador de terceros: mirar la firma de la versión instalada (`.d.ts`); los dobles se
  construyen desde los tipos reales; una llamada real mínima en cuanto el adaptador existe.

## Foco de revisión

- Dos expedientes creados a la vez en el mismo despacho y año: números distintos y sin huecos. Tarea 4.
- La búsqueda global como RPC: si alguien la convierte en `security definer`, el becario vería confidenciales. Tarea 11.
- Consulta de búsqueda con caracteres especiales (`'`, `&`, `:*`, `!`): no rompe ni inyecta. Tarea 11.
- URL firmada caducada o pedida por un usuario sin permiso sobre el documento: se deniega. Tarea 10.
- Archivo con extensión `.pdf` cuyo contenido real es un ejecutable: se rechaza. Tarea 10.

## Estructura de archivos

```
supabase/
  migrations/            # una migración por tarea de esquema (2, 3, 4, 5, 11, 12)
  tests/                 # tests de RLS y SQL (pgTAP vía `supabase test db`)
  seed/                  # script de seed (TS) + documentos ficticios generados
src/
  lib/supabase/          # clientes servidor/navegador y middleware de sesión
  lib/dni.ts             # normalizar y validar DNI/NIE/CIF
  lib/esquemas/          # esquemas Zod: cliente, expediente, parte, documento
  lib/documentos/        # validación de subida, extracción de texto, conversión HEIC
  app/(auth)/login/      # pantalla de acceso
  app/(app)/clientes/    # lista, ficha, formulario
  app/(app)/expedientes/ # lista con filtros, ficha con pestañas
  components/busqueda/   # paleta Ctrl+K
  components/conflicto/  # aviso de conflicto de intereses
  components/bitacora/   # bitácora del expediente
tests/e2e/               # recorridos Playwright
.github/workflows/ci.yml # lint, tipos, vitest, supabase test db, gitleaks, e2e
```

---

### Tarea 1: andamiaje, CI y secretos

**Objetivo:** proyecto Next.js vacío que compila, con CI que ejecuta lint, tipos, Vitest y el escáner de secretos.

**Cubre:** CA-0.8 (parte sin base de datos), CA-0.10

**Archivos:** `package.json`, `tsconfig.json`, `.gitignore`, `.env.example`, `.github/workflows/ci.yml`,
`vitest.config.ts`, `playwright.config.ts`

**Tests:**
- `ci_falla_con_un_secreto`: un commit de prueba en una rama con una clave falsa con formato real hace fallar
  gitleaks (se comprueba una vez y se borra la rama).
- `vitest_ejecuta_en_ci`: un test trivial de `src/lib` corre en CI.

**Notas:** `git init` aquí; primer commit con la spec y los planes.

### Tarea 2: despachos, perfiles y RLS por despacho

**Objetivo:** un usuario solo ve filas de su despacho; el rol sale de su perfil.

**Cubre:** CA-0.1, CA-0.3

**Archivos:** `supabase/migrations/0001_despachos_perfiles.sql`, `supabase/tests/rls_despacho.test.sql`

**Interfaces:** `auth_despacho_id() returns uuid` y `auth_rol() returns text`, ambas `stable`, leen el perfil
de `auth.uid()`.

**Tests:**
- `usuario_no_lee_otro_despacho`: con dos despachos, el usuario A obtiene 0 filas del despacho B.
- `usuario_no_escribe_otro_despacho`: insertar con `despacho_id` ajeno falla.
- `anonimo_no_lee_nada`: sin sesión, 0 filas en todas las tablas.

### Tarea 3: tablas de dominio y permisos por rol

**Objetivo:** clientes, expedientes, partes, documentos y actuaciones con las políticas de la tabla de permisos.

**Cubre:** CA-0.2, CA-0.3

**Archivos:** `supabase/migrations/0002_dominio.sql`, `supabase/tests/rls_roles.test.sql`

**Tests** (una pareja permitido/denegado por celda de la tabla de la spec §4):
- `becario_no_ve_confidencial`: el becario no obtiene expedientes `confidencial = true` ni sus documentos.
- `becario_no_edita_cliente` / `becario_anota_bitacora` *(el permiso de crear tareas se prueba en la capa 3,
  cuando exista la tabla)*.
- `becario_no_borra` y `abogado_borra_logico`: el borrado es `update deleted_at`; el becario no puede.
- `abogado_no_gestiona_usuarios` / `socio_gestiona_usuarios`: solo el socio modifica `perfiles`.
- `borrado_logico_oculta_fila`: una fila con `deleted_at` no sale en los `select` normales.

### Tarea 4: numeración de expedientes y DNI

**Objetivo:** números `AAAA/NNNN` correlativos sin huecos; DNI/NIE/CIF normalizados y validados.

**Cubre:** CA-0.6, CA-0.7

**Archivos:** `supabase/migrations/0003_numeracion.sql`, `src/lib/dni.ts`, `src/lib/dni.test.ts`,
`supabase/tests/numeracion.test.sql`

**Interfaces:**
```ts
normalizarDocumentoIdentidad(valor: string): string   // "12.345.678-z" -> "12345678Z"
validarDocumentoIdentidad(valor: string): { valido: boolean; tipo: "DNI" | "NIE" | "CIF" | null }
```
SQL: `normalizar_documento_identidad(text) returns text immutable`, mismo comportamiento (se usa en índices y en la
búsqueda).

**Tests:**
- `normaliza_puntos_guiones_espacios_minusculas`.
- `valida_letra_dni` / `rechaza_letra_dni_incorrecta` / `valida_nie_xyz` / `valida_cif_con_control`.
- `sql_y_ts_normalizan_igual`: la misma tabla de casos pasa por las dos implementaciones.
- `numero_correlativo_por_anio`: el primer expediente de 2027 es `2027/0001` aunque 2026 vaya por el 0020.
- `numeracion_concurrente_sin_duplicados`: dos transacciones simultáneas obtienen números distintos y consecutivos.

**Notas:** contador por despacho y año en una tabla con `select … for update`; no usar secuencias (dejan huecos).

### Tarea 5: registro de cambios por triggers

**Objetivo:** todo cambio en las tablas de dominio queda en `registro_cambios`.

**Cubre:** CA-0.5

**Archivos:** `supabase/migrations/0004_registro_cambios.sql`, `supabase/tests/registro_cambios.test.sql`

**Tests:**
- `insert_update_delete_registrados`: cada operación deja una fila con antes/después y usuario.
- `registro_no_editable`: ningún rol puede modificar ni borrar `registro_cambios`.
- `registro_respeta_despacho`: un usuario solo lee el registro de su despacho.

### Tarea 6: acceso, despliegue y usuarios de prueba

**Objetivo:** login con email y contraseña funcionando en producción (Vercel + Supabase en la UE).

**Cubre:** CA-0.4, CA-0.9

**Archivos:** `src/lib/supabase/*`, `src/middleware.ts`, `src/app/(auth)/login/*`, `tests/e2e/login.spec.ts`

**Tests:**
- `login_correcto_entra_al_panel` (e2e): usuario de prueba → panel.
- `login_incorrecto_muestra_error` (e2e): mensaje en español, sin revelar si el email existe.
- `ruta_privada_redirige_a_login` (e2e): sin sesión, `/clientes` → `/login`.

**Notas:** el proyecto de Supabase está en Irlanda (`eu-west-1`). El límite de intentos de login es el de
Supabase Auth, configurado en su panel (CA-9.5).

### Tarea 7: datos de ejemplo

**Objetivo:** seed idempotente con el despacho, tres usuarios, ~12 clientes, ~20 expedientes y ~40 documentos.

**Cubre:** CA-0.11, CA-0.4

**Archivos:** `supabase/seed/seed.ts`, `supabase/seed/documentos/*` (generados con `pdf-lib` y `docx`),
`supabase/seed/seed.test.ts`

**Tests:**
- `seed_idempotente`: ejecutarlo dos veces deja los mismos recuentos.
- `seed_incluye_conflicto`: existe una persona que es cliente en un asunto y parte contraria en otro.
- `seed_cubre_jurisdicciones`: hay expedientes civiles, penales, laborales, contenciosos y administrativos.
- `seed_dni_validos`: todos los DNI del seed pasan `validarDocumentoIdentidad`.

**Notas:** las 2 fotos de documentos las hace Manuel a mano (imprimir un documento ficticio y fotografiarlo,
una en HEIC desde el móvil). Los documentos deben tener contenido realista: lo leerá la IA en la capa 2.

### Tarea 8: clientes

**Objetivo:** crear, editar, listar y ver la ficha de un cliente con sus expedientes y documentos.

**Cubre:** CA-1.1, CA-1.2, CA-9.3

**Archivos:** `src/lib/esquemas/cliente.ts` (+ test), `src/app/(app)/clientes/*`, `tests/e2e/clientes.spec.ts`

**Tests:**
- `esquema_cliente_rechaza_dni_invalido` / `esquema_cliente_exige_nombre` / `esquema_cliente_email_opcional_valido`.
- `server_action_revalida_con_el_mismo_esquema`: una petición que salta el formulario con datos inválidos falla.
- `crear_y_editar_cliente` (e2e): el cliente aparece en la lista y su ficha muestra los cambios.

### Tarea 9: expedientes

**Objetivo:** crear expedientes desde la ficha del cliente o la lista; ficha con pestañas; filtros.

**Cubre:** CA-1.3, CA-1.4, CA-1.5

**Archivos:** `src/lib/esquemas/expediente.ts` (+ test), `src/app/(app)/expedientes/*`,
`tests/e2e/expedientes.spec.ts`

**Tests:**
- `crear_expediente_asigna_numero` (e2e): el número aparece sin que el usuario lo escriba.
- `filtros_por_estado_materia_jurisdiccion_responsable`: cada filtro reduce la lista correctamente.
- `ficha_muestra_partes_documentos_bitacora`: las pestañas de plazos, tareas y memoria existen vacías con texto
  "Disponible próximamente" hasta sus capas *(se sustituyen en las capas 3 y 4)*.

### Tarea 10: documentos

**Objetivo:** subir, guardar en su expediente o cliente, previsualizar y descargar documentos; extraer su texto.

**Cubre:** CA-1.6, CA-1.7, CA-1.8, CA-1.16, CA-9.2

**Archivos:** `src/lib/documentos/validar.ts`, `extraer-texto.ts`, `vista-previa.ts` (+ tests),
`supabase/migrations/0005_almacenamiento.sql`, `tests/e2e/documentos.spec.ts`

**Interfaces:** `validarSubida(bytes: Uint8Array, nombre: string): { ok: true; mime: string } | { ok: false; motivo: string }`

**Tests:**
- `acepta_pdf_docx_jpg_png_heic` / `rechaza_mas_de_20_mb` / `rechaza_extension_falsa` (bytes de un ejecutable con
  nombre `.pdf`).
- `extrae_texto_pdf_digital` / `extrae_texto_docx` / `pdf_escaneado_queda_sin_texto` (fixtures ficticias).
- `bucket_privado_sin_url_publica`: pedir el objeto sin firma devuelve 4xx.
- `url_firmada_denegada_sin_permiso`: un becario no obtiene URL firmada de un documento confidencial.
- `heic_genera_copia_jpeg` / `heic_corrupto_se_guarda_sin_vista_previa`.
- `subir_y_abrir_documento` (e2e).

### Tarea 11: búsqueda global

**Objetivo:** paleta Ctrl+K que encuentra clientes, expedientes y documentos por nombre, DNI, número y contenido.

**Cubre:** CA-1.9, CA-1.10, CA-1.11, CA-1.12

**Archivos:** `supabase/migrations/0006_busqueda.sql`, `supabase/tests/busqueda.test.sql`,
`src/components/busqueda/*`

**Interfaces:**
```sql
buscar(q text, limite int default 20)
  returns table (tipo text, id uuid, titulo text, subtitulo text, relevancia real)
  language sql stable security invoker
```

**Tests:**
- `sin_tildes_ni_mayusculas`: "garcia" encuentra "García".
- `tolera_erratas_leves`: "Gonzalex" encuentra "González" (trigramas).
- `busca_en_contenido_de_documentos`: una palabra que solo está en el texto extraído encuentra el documento.
- `busca_dni_en_cualquier_formato` / `busca_numero_expediente`.
- `becario_no_ve_confidenciales_en_resultados`.
- `caracteres_especiales_no_rompen`: `'`, `&`, `:*`, `!` devuelven resultados o vacío, nunca error.
- `ctrl_k_abre_y_navega` (e2e).

**Notas:** `unaccent` + `pg_trgm` + `tsvector` con configuración `spanish`; usar `websearch_to_tsquery`, nunca
concatenar la consulta.

### Tarea 12: conflicto de intereses

**Objetivo:** al crear un cliente o añadir una parte, avisar si la persona ya figura en otro asunto.

**Cubre:** CA-1.13, CA-1.14

**Archivos:** `supabase/migrations/0007_conflictos.sql` (función `buscar_conflictos`), `src/components/conflicto/*`

**Tests:**
- `detecta_por_dni_exacto` / `detecta_por_nombre_similar` / `no_avisa_sin_coincidencia`.
- `aviso_no_bloquea_y_registra_decision`: continuar crea una actuación de tipo `sistema` en la bitácora.
- `conflicto_del_seed_aparece` (e2e): al añadir como parte a la persona del seed, sale el aviso con enlace.

### Tarea 13: bitácora

**Objetivo:** anotar en la bitácora y ver los cambios relevantes en lenguaje legible.

**Cubre:** CA-1.15

**Archivos:** `src/components/bitacora/*` (+ test del formateador)

**Tests:**
- `formatea_cambio_de_estado`: un registro de cambio de estado se muestra como "Ana cambió el estado a En trámite".
- `anotar_llamada` (e2e).

### Tarea 14: seguridad transversal y cierre de capa

**Objetivo:** cabeceras de seguridad, comprobación de que la clave de servicio no llega al navegador, recorrido
completo en verde contra producción.

**Cubre:** CA-9.1, CA-9.4, CA-9.5, CA-9.6

**Archivos:** `next.config.ts`, `tests/e2e/recorrido.spec.ts`, `src/lib/supabase/servidor.test.ts`

**Tests:**
- `cabeceras_de_seguridad_presentes`: CSP, `X-Content-Type-Options`, `Referrer-Policy` en la respuesta.
- `bundle_sin_service_role`: el build del cliente no contiene la variable de la clave de servicio.
- `recorrido_del_encargo` (e2e contra producción): login → buscar cliente → abrir su expediente → abrir un documento.

**Notas:** al terminar, `/spec-review` contra la spec (capas 0 y 1) antes de escribir el plan de la capa 2.

---

## Cobertura de la spec

| Criterio | Tarea | Test |
|---|---|---|
| CA-0.1 | 2 | `usuario_no_lee_otro_despacho`, `usuario_no_escribe_otro_despacho`, `integridad_despacho.test.sql` (arreglo tras /spec-review) |
| CA-0.2 | 3 | tests por celda (`becario_no_ve_confidencial`, `socio_gestiona_usuarios`…) |
| CA-0.3 | 2, 3 | `anonimo_no_lee_nada`, tests de la tarea 3 |
| CA-0.4 | 6, 7 | `login_correcto_entra_al_panel`, `seed_idempotente` |
| CA-0.5 | 5 | `insert_update_delete_registrados`, `registro_no_editable` |
| CA-0.6 | 4 | `numero_correlativo_por_anio`, `numeracion_concurrente_sin_duplicados`, `autoria.test.sql` (arreglo) |
| CA-0.7 | 4 | `valida_letra_dni`, `sql_y_ts_normalizan_igual`, `sql_y_ts_validan_igual`, `dni.test.sql` (arreglo) |
| CA-0.8 | 1 | `vitest_ejecuta_en_ci` (más los jobs de las tareas 2 a 14) |
| CA-0.9 | 6 | `login_correcto_entra_al_panel` contra producción |
| CA-0.10 | 1 | `ci_falla_con_un_secreto` |
| CA-0.11 | 7 | `seed_incluye_conflicto`, `seed_cubre_jurisdicciones`, `seed_dni_validos` |
| CA-1.1, CA-1.2 | 8 | `crear_y_editar_cliente`, `esquema_cliente_*`, `server_action_revalida_con_el_mismo_esquema` |
| CA-1.3 – CA-1.5 | 9 | `crear_expediente_asigna_numero`, `filtros_por_*`, `ficha_muestra_*` |
| CA-1.6 – CA-1.8 | 10 | `rechaza_extension_falsa`, `extrae_texto_*`, `subir_y_abrir_documento`, `heic_sin_tipo_del_navegador_se_sube` (arreglo) |
| CA-1.9 – CA-1.12 | 11 | `sin_tildes_ni_mayusculas`, `tolera_erratas_leves`, `becario_no_ve_confidenciales_en_resultados` |
| CA-1.13, CA-1.14 | 12 | `detecta_por_*`, `aviso_no_bloquea_y_registra_decision`, `si el alta solo coincide con un cliente, la decisión queda en la bitácora de su primer expediente` (e2e) |
| CA-1.15 | 13 | `formatea_cambio_de_estado`, `anotar_llamada` |
| CA-1.16 | 10 | `heic_genera_copia_jpeg` |
| CA-9.1 | 14 | `bundle_sin_service_role` |
| CA-9.2 | 10 | `bucket_privado_sin_url_publica`, `url_firmada_denegada_sin_permiso`, `documento_borrado_no_se_firma_ni_se_borra_el_archivo` (arreglo) |
| CA-9.3 | 8 | `server_action_revalida_con_el_mismo_esquema` |
| CA-9.4 | 14 | `cabeceras_de_seguridad_presentes` |
| CA-9.5 | 6 | límite declarado: el de Supabase Auth, configurado en su panel; sin test automático (agotarlo bloquearía los logins del CI). Rutas de IA: capa 4 |
| CA-9.6 | 7, 14 | `seed_dni_validos` (datos generados) · revisión manual |
| Cierre de capa | 14 | `recorrido_del_encargo` · `/spec-review` |
