# Capa 5 · Plan corto (modo rápido)

Criterios: CA-5.1 a CA-5.9 de `docs/spec.md`. Paquetes aprobados por Manuel el 27-12-2026:
`@modelcontextprotocol/sdk` (oficial), `openpyxl` y `pytest` (solo desarrollo). Riesgo alto en el MCP (LLM externo con
herramientas y datos personales): reutiliza los guardarraíles de la capa 4 y la RLS real del usuario.

## Importación (CA-5.1 a CA-5.6)
- **Formato que se importa**: una exportación plana de expedientes con los datos del cliente en cada fila (lo
  habitual en programas de despacho). Columnas libres: la IA propone el mapeo. Una fila puede repetir el cliente
  solo con su código; un código que no aparece con datos en ninguna fila ni en Toga es una **relación rota**.
- **Flujo**:
  1. Subir CSV o Excel (`/importar`, solo socio y abogado). Se guarda una fila en `importaciones`.
  2. **Mapeo con IA** (Haiku, `leer()` con esquema Zod): cabeceras y 5 filas de muestra seudonimizadas
     (patrones de DNI, correo y teléfono, más los clientes que ya conoce Toga). El usuario revisa y corrige.
  3. **Normalización en Python** (`api/_lib/normaliza.py`): fechas en varios formatos, DNI/NIE/CIF con su letra,
     teléfonos, mayúsculas de nombres, jurisdicción y estado. Valida cada fila y devuelve errores legibles.
     En Vercel es la función `api/normalizar.py`; en local y en CI, el mismo módulo como CLI.
  4. **Informe SQL** (`importacion_informe`): duplicados por DNI normalizado o nombre muy parecido (`pg_trgm`,
     sin tildes), contra la base y dentro del archivo; relaciones rotas; filas con errores.
     Texto: «32 filas · 3 duplicados que se fusionarán · 1 expediente sin cliente que no se importará».
  5. **Aplicar** (`importacion_aplicar`, una transacción, con la RLS del usuario): o entra todo lo válido o nada.
     Los duplicados se fusionan con el cliente que ya existe (sin pisar sus datos).
- **CSV de ejemplo** (`public/ejemplos/exportacion-otro-programa.csv`), con las trampas a propósito: fechas en
  tres formatos, DNI con guiones y minúsculas, teléfonos con prefijo, nombres en mayúsculas, un cliente que ya
  está en Toga, un cliente repetido con el nombre escrito distinto, un expediente sin cliente y una fila inválida.
- **Tests**: pytest del script (TDD en la normalización); pgTAP del informe y de aplicar (duplicados, relación
  rota, transacción, RLS); e2e del flujo con el proveedor simulado.

## Servidor MCP (CA-5.7 a CA-5.9)
- **Endpoint** `/api/mcp`: Streamable HTTP sin estado con el SDK oficial. Expone las mismas herramientas que el
  asistente (lectura y propuesta), registradas desde `HERRAMIENTAS`, con la misma validación (`ejecutarHerramienta`).
- **Autenticación**: `Authorization: Bearer <token>` (Claude lo admite como «API key» en los conectores
  personalizados). Se guarda solo el hash SHA-256 en `tokens_mcp`; se puede revocar.
- **RLS real**: con el token válido, el servidor firma un JWT de Supabase de 5 minutos para su dueño
  (`SUPABASE_JWT_SECRET`, solo en el servidor) y todas las consultas van con él. Lo que la RLS no deja ver al
  usuario tampoco lo ve el MCP (CA-4.6).
- **Datos personales (CA-4.8)**: lo que sale hacia el modelo va seudonimizado, igual que en el asistente. El mapa
  de fichas vive en Toga, uno por token (`tokens_mcp.mapa`), para que las fichas sean estables entre llamadas; los
  argumentos con fichas se restauran antes de ejecutar. En Claude el usuario ve fichas ([CLIENTE_1A2B]) y los
  enlaces a Toga; los datos reales los ve en Toga (y en las propuestas, al confirmarlas). Se explica en
  «Conecta tu IA».
- **Registro (CA-4.10)**: cada llamada a una herramienta deja una fila en `registro_ia` (`funcion = 'mcp'`, sin
  tokens ni coste: el modelo lo paga el usuario). Las propuestas se confirman en Toga, en la conversación «Propuestas desde tu IA» de cada token.
- **Página «Conecta tu IA»** (`/conecta-tu-ia`): generar (se muestra una vez), listar y revocar tokens; pasos
  para añadirlo en Claude como conector personalizado (el plan gratuito permite uno).

## Desviaciones declaradas
- **Propuestas del MCP**: en vez de una página `/asistente/propuestas`, cada token tiene su conversación
  «Propuestas desde tu IA (nombre)», enlazada desde «Conecta tu IA». Reutiliza la tarjeta de confirmar del asistente.
- **Tamaño del archivo**: hasta 900 KB (límite de 1 MB de las Server Actions). Una exportación de un despacho
  pequeño cabe de sobra; para más, se divide.
- **Función de Python**: se llama con la URL del propio despliegue (`VERCEL_PROJECT_PRODUCTION_URL` o
  `VERCEL_URL`), nunca con el Host de la petición, y con una clave derivada de `SUPABASE_JWT_SECRET`. En local y CI,
  el mismo módulo como CLI.
- **El registro del MCP no tiene tokens ni coste**: el modelo lo paga el usuario en su propio Claude.
- **El MCP no aplica el límite diario** (no gasta IA de Toga), solo el de ráfagas por minuto (CA-9.5).

- **`SUPABASE_JWT_SECRET` en el servidor.** Con ese secreto se puede firmar un JWT de cualquier rol, también
  `service_role`: es tan sensible como la clave de servicio. El código solo firma `authenticated` para el dueño del
  token, con 5 minutos de vida, y el secreto no sale del servidor. Alternativa descartada por tiempo: OAuth con
  Supabase Auth como servidor de autorización.
- **Relación rota solo dentro del archivo.** Un código de cliente sin nombre se busca entre los clientes del propio
  archivo, no en Toga: Toga no guarda el código del programa anterior. Esa fila sale como «sin cliente» con su motivo.
- **`filas` editable por su dueño.** La RLS deja que el dueño de una importación escriba `filas` sin pasar por Python.
  Solo puede meter lo que ya podría crear a mano con sus permisos; las restricciones de las tablas se aplican igual.
- **Alta del token en dos pasos** (conversación y token, sin transacción). Si fallara el segundo, quedaría una
  conversación vacía «Propuestas desde tu IA»; no da acceso a nada.
- **El `matcher` del proxy excluye `/api/mcp` y `/api/normalizar` por prefijo.** Otra ruta que empiece así no
  existe (404) y no se sirve nada sin la sesión.

## Pendiente de Manuel
- Añadir `SUPABASE_JWT_SECRET` en Vercel (pasos en el informe).
- Desplegar la migración 18 en prod (OK cada vez).
