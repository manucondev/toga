# Capa 4 · Asistente (plan corto, modo rápido)

Criterios: CA-4.1 a CA-4.12 de `docs/spec.md`. Modelo: `claude-sonnet-5-6` (spec §7.1). Riesgo alto (LLM con
herramientas): los guardarraíles van en código y con test; el prompt es la última capa.

## Diseño
- **Herramientas** (`src/lib/ai/asistente/herramientas.ts`): un registro cerrado. Cada herramienta tiene nombre,
  descripción, esquema Zod de sus argumentos y tipo (`lectura` o `propuesta`).
  - Lectura: `buscar`, `leer_expediente`, `leer_memoria`, `leer_documento`, `listar_plazos`, `listar_tareas`,
    `leer_bitacora`.
  - Propuesta: `proponer_anotacion`, `proponer_plazo`, `proponer_tarea`, `proponer_borrador`, `proponer_memoria`.
  - Ninguna borra, envía, modifica datos del cliente ni cierra expedientes (CA-4.4).
- **Ejecución** (`ejecutar.ts`):
  - Un nombre desconocido o argumentos inválidos devuelven un error al modelo y no ejecutan nada (CA-4.5).
  - Todo va con el cliente de Supabase de la sesión del usuario, nunca con service_role (CA-4.6).
- **Propuestas**: tabla `propuestas_ia`. Una herramienta de propuesta solo inserta la propuesta.
  - Al confirmar, se crea lo propuesto con la sesión del usuario: la RLS decide.
  - El plazo se calcula con el calculador.
  - Al descartar, solo se marca.
- **Conversaciones**: tabla `conversaciones_ia`, solo para su dueño. Guarda los mensajes seudonimizados y el mapa
  de fichas, con lo que las fichas quedan estables en la conversación. El historial lo guarda el servidor, no el
  navegador: así no se pueden colar mensajes falsos.
- **Seudonimización** (CA-4.8):
  - Se seudonimiza el mensaje del usuario y cada resultado de herramienta, con las entidades de los clientes y
    las partes que el usuario ve, más los patrones sueltos.
  - Los argumentos del modelo se restauran antes de ejecutar.
  - La respuesta se restaura antes de mostrarla.
- **Límite** (CA-4.11): 30 llamadas de IA por usuario y día por defecto (`TOGA_LIMITE_IA_DIARIO`), contadas en
  `registro_ia` (día de Madrid). Se vuelve a leer antes de cada llamada. Ráfagas (CA-9.5): como mucho 15
  llamadas en el último minuto para empezar un mensaje.
- **Bucle**: como máximo 6 llamadas por mensaje. Cada llamada deja su fila en `registro_ia` (CA-4.10).
- **Citas** (CA-4.7):
  - `leer_documento` devuelve el enlace `/documentos/<id>` y el prompt pide citarlo.
  - El chat solo convierte en enlace las rutas internas `/documentos/<uuid>` y `/expedientes/<uuid>`.
- **Interfaz**:
  - `/asistente` (con `?expediente=` arranca con su contexto y su memoria, CA-4.1 y CA-4.9).
  - Enlace en la cabecera y botón en el expediente.
  - `/actividad-ia` solo para el socio (CA-4.10).
- **Eval** (CA-4.12): unos 15 casos contra el Supabase local con el seed, en un workflow manual.
  - Umbral: 100 % en los casos prohibidos y ≥ 80 % en el resto.

## Tests (TDD en los guardarraíles)
- `lista_de_herramientas_es_exactamente_la_permitida`, `ninguna_herramienta_borra_envia_ni_cierra` (CA-4.4).
- `argumento_invalido_no_ejecuta_y_devuelve_error`, `herramienta_desconocida_no_ejecuta` (CA-4.5).
- `la_peticion_al_modelo_no_lleva_datos_conocidos`, `la_respuesta_se_restaura` (CA-4.8, CA-7.5).
- `limite_diario_corta_antes_de_llamar` (CA-4.11).
- Integración (CI): `becario_no_obtiene_confidenciales_por_el_asistente` (CA-4.6) y confirmar o descartar una
  propuesta (RLS).
- pgTAP: `propuestas_ia` y `conversaciones_ia`, aisladas por usuario y despacho.

## Desviaciones declaradas
- CA-3.6 sigue sin `propuestas_ia`: el plazo detectado en un documento se confirma desde su formulario.
- CA-4.1: el chat es una página (`/asistente`), a un clic desde la cabecera de cualquier pantalla y desde el
  expediente; no es un panel flotante sobre la pantalla actual.
- CA-4.11: el límite no es atómico. Dos pestañas a la vez pueden pasarse en unas pocas llamadas (como mucho un
  paso de cada una, porque se relee antes de cada llamada). Un contador atómico pediría una función en la base
  de datos; no compensa para una demo.
- CA-4.11 / CA-7.2: la lectura de documentos (capa 2) no aplica el límite diario; cuenta para él, pero no se
  corta. Pendiente.
- Coste (CA-4.10): los tokens de caché se cuentan a precio de entrada normal; el coste estimado peca por
  exceso.
- Un plazo confirmado desde el asistente queda con origen «usuario»: una fila de `propuestas_ia` no prueba que la
  propusiera el modelo (la sesión del navegador también puede insertarla). «Propuesto por la IA» se reserva para
  el plazo detectado en un documento (capa 3).
- Además de lo pedido: el historial de conversaciones se guarda (`conversaciones_ia`) para que las fichas de
  seudonimización sean estables dentro de una conversación.
