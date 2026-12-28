# Auditoría visual de Toga

28-12-2026 · `main` en `dc76772` · solo lectura.

**Cómo se ha mirado:** código de `src/app`, `src/components` y `src/app/globals.css`; capturas de `docs/capturas/` y del artefacto `capturas` de CI (run 52345512962, el último verde de `main`; abajo se cita como `ci:<archivo>.png`); portada en vivo en https://toga-seven.vercel.app con el navegador integrado. No he entrado con usuario, así que Importar, Conecta tu IA, Actividad de la IA, la ficha del documento con propuestas y los formularios de alta y edición los he revisado solo por código. El contraste lo he calculado con la fórmula de WCAG 2.2 a partir de los tokens de `globals.css`.

**Vara de medir:** impeccable (modo auditoría), design-taste-frontend, frontend-design, emil-design-eng, transitions-dev y apple-design. Resumen de lo que dicen y que aplica aquí: nada que parezca plantilla por defecto, un único sistema de controles, contraste AA, movimiento por debajo de 300 ms y respetando `prefers-reduced-motion`, y que el «chrome» persistente (menú) no se mueva al navegar.

**Veredicto:** la dirección «propuesta 5» está bien aplicada en Hoy, la ficha del expediente, la ficha del cliente y las listas. Lo que delata la primera versión son tres cosas: (1) los controles nativos del navegador (select, fecha, hora, archivo) que no pasan por el sistema; (2) las pantallas secundarias (Tareas, Importar, Conecta, Actividad, Documento) montadas todavía con `Card` + `CardContent pt-6` de shadcn; (3) unos cuantos fallos que se ven a simple vista: «Lunes, 28 De Diciembre» en la agenda, la portada con el menú medio transparente y el título del cliente partido palabra a palabra en el móvil.

---

## Top 10 para el vídeo de 3 minutos

Ordenado por lo que vería alguien de Derecho Virtual en el vídeo.

| # | Pantalla | Qué falla | Sev. | Esfuerzo |
|---|---|---|---|---|
| 1 | Portada | La captura de «Hoy», en el primer pantallazo de la portada, tiene el menú lateral medio transparente: se hizo en mitad de la transición de página (V-1) | alta | S |
| 2 | Agenda | `capitalize` en español: «Semana Del 28 Dic Al 3 Ene», «Lunes, 28 De Diciembre», «Viernes, 1 De Enero» (V-2) | alta | S |
| 3 | Todas | Al navegar, el menú lateral también se funde (la transición de la raíz no está desactivada): parpadea en cada clic del vídeo (V-3) | alta | S |
| 4 | Mis tareas, Agenda, Plazos (iPhone) | Los campos de fecha y hora se salen por la derecha de la tarjeta, y vacíos son más altos y en blanco, sin pista de formato (V-21) | alta | S |
| 4b | Ficha del cliente (móvil) | El título «Aceitunas del Aljarafe, S.A.» se parte en 5 líneas, una palabra por línea, porque comparte fila con los botones (V-4) | alta | S |
| 5 | Ficha del cliente, Documentos del expediente | Control de archivo nativo sin estilo («Choose File / No file chosen» en CI) dentro de la caja de soltar (V-5) | alta | S |
| 6 | Expedientes, Tareas, Agenda, formularios | Desplegables, fecha y hora nativos: flecha del sistema, `mm/dd/yyyy`, la hora cortada («10:00 A!») (V-6) | media | M |
| 7 | Todas | El gris `--tercera` (#8f9399) no llega a AA: 3,09:1 sobre blanco y 2,60:1 sobre el marco; se usa en el menú, números de expediente, pie del asistente (V-7) | media | S |
| 8 | Mis tareas | La primera fila rompe: el selector de estado baja a otra línea y la otra no; la tarjeta tiene 44 px arriba y 20 abajo (V-8) | media | S |
| 9 | Expedientes | Todos los estados (Abierto, En trámite, Cerrado) en el mismo gris; no se distinguen de un vistazo (V-9) | media | S |
| 10 | Error y 404 | No hay `not-found.tsx` ni `error.tsx`: un expediente que no existe, o la becaria en Importar, ven la 404 por defecto de Next, en inglés y fuera del diseño (V-10) | media | S |

---

## Hallazgos

### V-1 · Portada: la captura del producto sale con el menú desvaído
- **Qué:** `src/app/(auth)/login/captura-hoy.png` (la imagen grande bajo el formulario) tiene la columna del menú y el árbol al ~50 % de opacidad: «Despacho Ruiz & Asociados», «Recientes», «Ana Ruiz» se leen gris claro. Pasa igual en `ci:ana-panel.png`, `ci:ana-clientes.png`, `ci:ana-agenda.png` y `ci:ana-expedientes.png`, y no en `ci:ana-asistente.png` ni `ci:ana-tareas.png`: la captura se tomó a mitad de la transición (ver V-3).
- **Por qué importa:** es lo primero que se ve de la app, arriba del todo de la portada, y parece un fallo de renderizado.
- **Arreglo:** en el test e2e que genera las capturas, esperar a que acabe la transición (`await page.waitForFunction(() => !document.documentElement.matches(':active-view-transition'))`, o esperar a que `document.getAnimations()` esté vacío) o capturar con `reducedMotion: 'reduce'`. Volver a copiar `captura-hoy.png` y `captura-movil.png`.
- **Severidad:** alta · **Esfuerzo:** S

### V-2 · Agenda: mayúsculas inglesas en las fechas
- **Qué:** `capitalize` en `src/app/(app)/agenda/page.tsx:53` y `:63` (y en `agenda/loading.tsx:21`) pone en mayúscula cada palabra: «Semana Del 28 Dic Al 3 Ene», «Martes, 29 De Diciembre» (`ci:ana-agenda.png`).
- **Por qué importa:** en castellano es una falta visible, y está en el título de la pantalla. Un despacho de abogados lo nota.
- **Arreglo:** quitar `capitalize` y poner en mayúscula solo la primera letra en el formateador (`s.charAt(0).toUpperCase() + s.slice(1)`), o CSS `::first-letter { text-transform: uppercase }`.
- **Severidad:** alta · **Esfuerzo:** S

### V-3 · Navegación: el menú lateral se funde en cada cambio de página
- **Qué:** `src/app/(app)/template.tsx` usa `<ViewTransition>`; el navegador hace además el fundido por defecto de `::view-transition-old/new(root)`, que es toda la página, menú incluido. Las capturas de CI (V-1) lo confirman: el menú está a media opacidad tras navegar. En `globals.css` no hay `:root { view-transition-name: none }` ni nombre propio para el menú.
- **Por qué importa:** emil-design-eng y apple-design coinciden: lo que no cambia no se mueve. Un menú que parpadea en cada clic hace que la app se sienta más lenta, y en un vídeo grabado con muchos clics se nota mucho.
- **Arreglo:** `:root { view-transition-name: none; }` y dejar que solo anime el `ViewTransition` de la plantilla; o darle al menú `view-transition-name: menu` con `::view-transition-group(menu) { animation: none }`. Comprobarlo con el `transiciones.webm` de CI.
- **Severidad:** alta · **Esfuerzo:** S

### V-4 · Ficha del cliente en móvil: título partido palabra a palabra
- **Qué:** `ci:movil-cliente.png`: «Aceitunas / del / Aljarafe, / S.A.» en cuatro líneas de 30 px, más «Empresa o / entidad» en dos, porque la cabecera es una fila con «Editar» y «Nuevo expediente» al lado (`src/app/(app)/clientes/[id]/page.tsx`, alrededor de la línea 33).
- **Por qué importa:** la portada presume de «También en el móvil». Si se enseña el móvil en el vídeo, esto parece roto.
- **Arreglo:** en `< sm` apilar: título a todo el ancho y los botones debajo (`flex-col sm:flex-row`), como ya hace la ficha del expediente. Comprobar también nombres largos de verdad («Construcciones Guadalquivir, S.L.»).
- **Severidad:** alta · **Esfuerzo:** S

### V-5 · Subir documento: control de archivo nativo
- **Qué:** `src/components/subir-documento.tsx:32-39`: `<input type="file" className="text-sm">` sin estilo. En CI se ve «Choose File No file chosen» (`ci:ana-cliente.png`, `ci:movil-cliente.png`); en un Chrome en español saldría «Seleccionar archivo», pero con el mismo botón gris del sistema. Además hay dos botones: el nativo y «Subir». Lo mismo pasa en Importar (`src/components/importacion/formularios.tsx:18`), aunque allí va dentro de `Input` y hereda algo de estilo.
- **Por qué importa:** es el punto de entrada de la función estrella (la IA lee el documento). Un botón del sistema dentro de una caja de puntos bonita es lo más «plantilla» de toda la app.
- **Arreglo:** esconder el input (`sr-only`) y usar el `<label>` como botón «Elegir archivo» con `Button variant="outline"`; mostrar el nombre del archivo elegido; texto de la caja «Suelta aquí un PDF, Word o imagen, o elige uno». Si se puede, subir al elegir y quitar «Subir».
- **Severidad:** alta · **Esfuerzo:** S

### V-6 · Desplegables, fecha y hora nativos, fuera del sistema
- **Qué:** `<select>` sin estilo propio en 10 archivos (los filtros de `expedientes/page.tsx`, `tareas.tsx`, `formulario-evento.tsx`, `formulario-parte.tsx`, `formulario-plazo.tsx`, `panel-revision.tsx`, los formularios de cliente y expediente…), con la clase `SELECT` copiada en varios (`formulario-evento.tsx:11`, `importacion/formularios.tsx:10`, `formulario-plazo.tsx:15`). Se ven la flecha y el padding del sistema (`ci:ana-expedientes.png`, `ci:ana-tareas.png`, `docs/capturas/ficha.png`). `type="date"` y `type="time"` (`formulario-evento.tsx:31,34`, `tareas.tsx:50`, `formulario-plazo.tsx:67`): en CI sale `mm/dd/yyyy` y la hora no cabe («10:00 A!» en `ci:ana-agenda.png`, el campo tiene el ancho justo para «10:00»).
- **Por qué importa:** en Expedientes los cuatro filtros nativos son lo primero que se ve bajo el título. Al lado de los botones redondeados, delatan el sistema a medias.
- **Arreglo:** un componente `Desplegable` único (el `select.tsx` de `components/ui` ya existe: usarlo, o al menos un `<select>` con `appearance-none`, la flecha `ChevronDown` propia, `rounded-lg`, el mismo foco que `Input`). Fecha y hora: dejar el nativo, pero ancho mínimo (`min-w-32`) y grabar el vídeo con el navegador en español. Los filtros de Expedientes podrían aplicarse al cambiar y quitar «Filtrar».
- **Severidad:** media · **Esfuerzo:** M

### V-7 · Contraste: el gris terciario y el gris del menú no llegan a AA
Medido con los tokens de `globals.css`:

| Texto / fondo | Ratio | AA texto normal (4,5) |
|---|---|---|
| `--tercera` #8f9399 / blanco | 3,09 | no |
| `--tercera` / `--bloque` #f6f3ef | 2,79 | no |
| `--tercera` / `--marco` #efebe6 (menú) | 2,60 | no |
| `--segunda` #686c73 / blanco | 5,27 | sí |
| `--segunda` / `--marco` (enlaces del árbol) | 4,44 | no, por poco |
| `--naranja` #c4500a / blanco | 4,67 | sí |
| `--naranja` / `--naranja-suave` (etiqueta «Leído, pendiente de revisar») | 3,99 | no |
| blanco / `--naranja` (botón primario) | 4,67 | sí |
| `--rojo` / `--rojo-suave` («Prioridad alta») | 4,59 | sí |
| borde de campo `--input` #d8d2ca / blanco | 1,50 | no llega al 3:1 de componentes (1.4.11) |

- **Dónde:** `--tercera` en 16 sitios: títulos de grupo y «Recientes» del menú (`barra-lateral.tsx:151,169,177`), los números de expediente (`numero-expediente.tsx:10`, la parte del año), el pie legal del asistente (`asistente/page.tsx:131`, 12 px), el subtítulo de la ficha (`expedientes/[id]/page.tsx:81`), el placeholder del chat. Las etiquetas del árbol usan `text-muted-foreground` sobre el marco (`barra-lateral.tsx:142`).
- **Por qué importa:** Derecho Virtual vende herramientas para abogados, muchos no jóvenes; texto de 12-13 px a 2,6:1 se lee mal en un portátil y en un vídeo comprimido se pierde.
- **Arreglo:** `--tercera` a #767a80 (4,5:1 sobre blanco; sobre el marco usar `--segunda`). `--segunda` sobre el marco: oscurecer a #62666d. Etiqueta naranja suave: texto #a8440a. Borde de campos: #b9b1a7 o más oscuro (≥ 3:1), o mantenerlo y engordar el foco.
- **Severidad:** media · **Esfuerzo:** S

### V-8 · Mis tareas: filas desiguales y relleno doble
- **Qué:** `ci:ana-tareas.png`. La fila es `flex flex-wrap` (`tareas.tsx:80`): con una tarea larga + «Prioridad alta» + número + persona + fecha, el `<select>` cae a una segunda línea a la izquierda; la siguiente tarea lo tiene en línea a la derecha. La tarjeta (`tareas/page.tsx:15-16`) suma `CardContent pt-6` al `py-5` de `Card`: 44 px arriba y 20 abajo, se ve un hueco vacío encima de la primera tarea. La fecha sale larga («martes 29 de diciembre de 2026») cuando en Hoy y en la ficha es «29 dic».
- **Por qué importa:** es la pantalla más «formulario de shadcn» de la app; si sale en el vídeo, se nota.
- **Arreglo:** rejilla de columnas fijas (título flexible | expediente | responsable | fecha | estado), sin `flex-wrap` en escritorio; quitar `pt-6` (el mismo patrón está en `importar/page.tsx:34`, `actividad-ia/page.tsx:32` y en las `Card` de `conecta-tu-ia`); fecha corta con el mismo formateador que Hoy.
- **Severidad:** media · **Esfuerzo:** S

### V-9 · Estados del expediente sin color
- **Qué:** `expedientes/page.tsx:75` pinta todos los estados con `Badge variant="secondary"`: Abierto, En trámite, Suspendido y Cerrado en el mismo gris (`ci:ana-expedientes.png`, `ci:ana-cliente.png`). «Confidencial» es `outline` en la lista (`:63`) y `destructive` en la ficha (`expedientes/[id]/page.tsx:62`).
- **Por qué importa:** la columna Estado no se puede leer de un vistazo; en una lista de 20 filas todo pesa igual.
- **Arreglo:** pocos tonos y apagados, sin convertirlo en un arcoíris: Abierto y En trámite en tinta sobre `bloque-hondo`, Suspendido en `ambar` sobre `ambar-suave`, Cerrado solo texto `--segunda` sin fondo. «Confidencial» igual en las dos pantallas.
- **Severidad:** media · **Esfuerzo:** S

### V-10 · Sin páginas de error ni 404 propias
- **Qué:** no existe ningún `not-found.tsx`, `error.tsx` ni `global-error.tsx` en `src/app`. Sí se llama a `notFound()`: expediente, cliente o documento que no existe (`src/lib/datos/*.ts`) y la becaria en Importar y Actividad de la IA (`importar/page.tsx`, `actividad-ia/page.tsx`). Resultado: la página por defecto de Next, «404 | This page could not be found.», en inglés, sin menú y fuera del diseño. Un error de servidor da la pantalla en blanco de Next.
- **Por qué importa:** si en el vídeo se enseñan los permisos de Lucía, el corte a una página en inglés y en blanco y negro destroza el momento.
- **Arreglo:** `src/app/(app)/not-found.tsx` dentro del layout (con menú): «No encontramos este expediente» + volver a Hoy; `src/app/(app)/error.tsx` con «Algo ha fallado» + Reintentar; `src/app/not-found.tsx` raíz para rutas sin sesión.
- **Severidad:** media (alta si se enseña a la becaria) · **Esfuerzo:** S

### V-11 · Móvil, Hoy: recuentos y títulos truncados
- **Qué:** `ci:movil-panel.png`. Las tres tarjetas pequeñas truncan la etiqueta («Plazos esta…», «Señalamien…») y pierden el subtítulo («Ninguno en 7 días»). En la lista, los títulos se cortan a 20 caracteres («Reunión con la clienta: co…», «Alegaciones a la propues…») porque la hora y el número de expediente se quedan su columna.
- **Arreglo:** en `< sm`, recuentos en una fila desplazable o en 2 columnas con etiquetas cortas («Plazos», «Juicios», «Tareas»); en la lista, título a todo el ancho en 2 líneas (`line-clamp-2`) y la hora y el número debajo, en la línea del tipo.
- **Severidad:** media · **Esfuerzo:** S

### V-12 · Ficha del expediente: pestañas cortadas en móvil y anchos que no cuadran
- **Qué:** en `ci:movil-ficha.png` la cuarta pestaña sale como «Bitác» cortada a ras del borde, sin degradado ni nada que diga que hay más (`tabs.tsx:33`, `[scrollbar-width:none]`). En escritorio (`ci:ana-ficha.png`), «Partes» y «Añadir una parte» terminan en 1076 px (`max-w-3xl`, `expedientes/[id]/page.tsx:171`) mientras la línea de pestañas y «Memoria» llegan a 1221: el borde derecho no cuadra. En móvil los botones van encima del título («Generar escrito», «Editar», «Preguntar al asistente» en dos filas y luego el título).
- **Arreglo:** máscara de degradado a la derecha de la lista de pestañas cuando desborda (`mask-image: linear-gradient(to right, #000 85%, transparent)`) o etiquetas cortas en móvil («Docs», «Plazos»); «Partes» a todo el ancho, o el formulario de partes en un diálogo; en móvil, título primero y acciones debajo.
- **Severidad:** media · **Esfuerzo:** S

### V-13 · Ficha del expediente: información repetida y tarjeta vacía
- **Qué:** el cliente sale tres veces arriba (subtítulo gris bajo el título, campo «Cliente» y, en la mayoría de expedientes, el título lo implica). «Próximo plazo: Ninguno pendiente» ocupa una tarjeta de 220 px de alto casi vacía, y debajo, en Resumen, «Plazos pendientes: No hay plazos en este expediente» lo repite. Las cinco «Últimas actuaciones» del expediente de demo son «El sistema subió… · Cambio», todas a la misma hora (16:53 o 18:18 según el run): parece seed, no un despacho.
- **Arreglo:** quitar el subtítulo con el cliente (ya está en la tarjeta, enlazado); con cero plazos, la tarjeta pequeña con un botón «Calcular un plazo» en vez de texto; quitar «Plazos pendientes» de Resumen cuando está vacío. Para el vídeo, grabar sobre un expediente con plazo y bitácora humana (el de Rafael Jiménez, despido, que usa el recorrido).
- **Severidad:** media · **Esfuerzo:** S

### V-14 · Menú plegado: el panel blanco tapa el carril desplegado
- **Qué:** `ci:ana-menu-plegado.png`. Con el árbol oculto, al desplegar el carril la franja de arriba (de y=12 a y=76, la barra de búsqueda) queda por encima del fondo del carril: se ve un rectángulo blanco entre el logo y «Hoy», y el buscador encima del menú. El resto del carril sí tapa la página.
- **Arreglo:** subir el `z-index` del carril sobre la cabecera fija del panel (o bajar la cabecera); revisar con `carril:hover` y el árbol plegado.
- **Severidad:** baja (alta si se graba con el árbol plegado) · **Esfuerzo:** S

### V-15 · Pantallas secundarias con aspecto de shadcn por defecto
- **Qué (por código):** Importar, Conecta tu IA, Actividad de la IA y la ficha del documento siguen con `Card` + `CardHeader` + `CardTitle className="text-base"` y `Alert` sin icono. Actividad de la IA es una `<table>` sin el componente `Table`: filas con `py-1` (4 px, muy apretadas frente a los 16 px de Expedientes), cabecera sin estilo, el expediente como texto plano en vez de `NumeroExpediente`, y el coste con punto decimal («0.0012 $», `actividad-ia/page.tsx:49`; en español, «0,0012 $»). Conecta tu IA numera los pasos dentro del título de la tarjeta («1. Genera un token personal»).
- **Por qué importa:** Conecta tu IA y Actividad de la IA son justo lo que más interesa a una empresa de IA legal; si salen en el vídeo, se ven de otra app.
- **Arreglo:** reutilizar las piezas de Hoy y de la ficha: encabezados de sección `h2` de 17 px sin tarjeta, `Table` con la misma densidad que Expedientes, `NumeroExpediente`, `Intl.NumberFormat('es-ES', { style: 'currency', currency: 'USD', minimumFractionDigits: 4 })`. Conecta tu IA: pasos con número grande en `cifra-grande`, como en la portada.
- **Severidad:** media · **Esfuerzo:** M

### V-16 · Agenda: siete tarjetas iguales, también las vacías
- **Qué:** `ci:ana-agenda.png`. Cada día es una tarjeta beige de ~110 px aunque ponga «Nada previsto.»; hoy se marca con un borde naranja que parece un foco de teclado. Tarea, Cita y Señalamiento llevan la misma etiqueta gris; la hora va pegada al título en vez de en columna como en Hoy. Agenda no tiene la barra de búsqueda que sí tienen Hoy, Expedientes y Clientes (tampoco Tareas ni Asistente).
- **Arreglo:** el mismo patrón de filas que «Próximas dos semanas» de Hoy (día a la izquierda, hora en columna, separadores finos), días vacíos en una línea; hoy marcado con un punto o el día en naranja, no con un borde. Señalamiento con algo de peso (es lo único con juzgado). Barra de búsqueda en todas las pantallas o en ninguna.
- **Severidad:** media · **Esfuerzo:** M

### V-17 · Asistente: columna de conversaciones vacía y pie ilegible
- **Qué:** `ci:ana-asistente.png`. Sin conversaciones, la columna izquierda es un hueco de 210 × 500 px con solo «Conversaciones» en gris claro. El aviso legal bajo el campo son tres líneas de 12 px en `--tercera` (3,09:1, ver V-7). El `h1` mide 22 px cuando en el resto de pantallas mide 30. El botón de enviar desactivado es un círculo gris que casi no se ve.
- **Arreglo:** con cero conversaciones, ocultar la columna o poner «Aún no hay conversaciones»; aviso en una línea («Toga cambia nombres, DNI y teléfonos por fichas antes de llamar al modelo · Más») en `--segunda`; botón de enviar en naranja al 40 % cuando está desactivado.
- **Severidad:** baja · **Esfuerzo:** S

### V-18 · Fechas en cinco formatos distintos
- **Qué:** «29 dic» (Hoy), «28 dic 2026, 16:53» (bitácora), «04/03/2026» (ficha, «Abierto el»), «martes 29 de diciembre de 2026» (Tareas), «Miércoles 13 de enero de 2027» (ficha del cliente, con mayúscula), «22/06/2026» (última actividad), y la fecha corta de `toLocaleString` en Actividad.
- **Arreglo:** dos formatos en un solo módulo: corto («29 dic», con año si no es el actual) en listas y largo («miércoles, 13 de enero de 2027») en cabeceras y plazos.
- **Severidad:** baja · **Esfuerzo:** S

### V-19 · Movimiento: la entrada de página pasa de 300 ms y el diálogo no respeta «reducir movimiento»
- **Qué:** `--duration-pagina: 380ms` + 60 ms de retardo (`globals.css`, `::view-transition-new(.pagina-entra)`): 440 ms hasta que la página está quieta. transitions-dev y emil-design-eng piden ≤ 300 ms para la navegación en una herramienta de uso diario. El carril espera 120 ms + 280 ms. El `Dialog` (`ui/dialog.tsx:64`, buscador Ctrl K) usa `zoom-in-95` de tw-animate, que no está en el bloque `prefers-reduced-motion` de `globals.css`. El resto está bien: solo `transform` y opacidad, `@starting-style`, esqueleto con retardo de 120 ms, reducción de movimiento cubierta para todo lo propio.
- **Arreglo:** `--duration-pagina: 240ms` y sin retardo; añadir `[data-slot=dialog-content] { animation: none !important }` al bloque de reducir movimiento.
- **Severidad:** baja · **Esfuerzo:** S

### V-20 · Detalles de menos peso
- **Truncados en el menú:** los «Recientes» del árbol se cortan a ~18 caracteres («Delito leve de hurto (def…», «Desahucio por falta de …»), el pie «Lucía Or…» (`ci:lucia-panel.png`) y la cabecera del cajón móvil «Despacho Ruiz & As…» (`ci:movil-menu.png`). Los Recientes ya tienen `title` (`barra-lateral.tsx:186`); el pie y el cajón no. Darle al árbol 16-24 px más, o mostrar el número del expediente encima del asunto. **Baja · S.**
- **Filas de tabla:** en Expedientes y Clientes, al pasar el ratón se pinta toda la fila (`table.tsx:59`) pero solo el texto es enlace. Hacer clicable la fila entera (enlace con `after:absolute after:inset-0`) o no pintar la fila. **Baja · S.**
- **Portada:** en la tarjeta «Ningún plazo se te pasa», «Vence el jueves» queda sangrado y no alineado con «3 sep». La portada usa Source Serif 4 en los títulos y la app ninguna serifa: el salto de portada a producto es brusco; o una serifa en los `h1` de la app (solo en el nombre de la pantalla) o la portada sin serifa. **Baja · S.**
- **Capturas del README:** `docs/capturas/hoy.png` y `ficha.png` llevan todavía el logo antiguo (la «T» en cuadrado) y no el signo nuevo. Volver a copiarlas desde CI cuando se arregle V-1. **Baja · S.**
- **Hoy:** la tarjeta «Plazos esta semana · 0 · Ninguno en 7 días» junto a la negra «Próximo plazo, en 11 días»: el 0 enorme con «semana» y «7 días» se lee raro. «Plazos en 7 días» o quitar la tarjeta cuando es 0. **Baja · S.**

---

## Hallazgos en iPhone (Safari, producción)

Capturas de Manuel desde su iPhone, 28-12-2026 a las 18:28-18:29: Mis tareas, el formulario de la Agenda y el Asistente. La causa sale del código; no tengo un iPhone para comprobar el arreglo, así que hay que verificarlo en Safari de iOS.

### V-21 · Campos de fecha y hora: se salen de la tarjeta, más altos y en blanco
- **Qué:** en Mis tareas («Fecha límite») y en la Agenda («Día», «Hora»), el campo pasa ~16 px del borde derecho de la tarjeta beige, mientras «Tarea», «Responsable» y «Título» encajan. Vacío mide ~52 px de alto frente a los ~40 de los demás y sale en blanco: ni fecha ni pista de formato. «Hora» trae valor («10:00») y se sale igual, así que no es por estar vacío.
- **Todos los campos afectados** (son los únicos `date`/`time` de la app, no hay `datetime-local` ni `month`):
  - `src/components/tareas/tareas.tsx:50`, `tarea-fecha` (Mis tareas y la pestaña «Plazos y tareas» de la ficha, que usa el mismo formulario);
  - `src/components/agenda/formulario-evento.tsx:31`, `evento-dia`;
  - `src/components/agenda/formulario-evento.tsx:34`, `evento-hora`;
  - `src/components/plazos/formulario-plazo.tsx:67`, `plazo-inicio` («Fecha de notificación», pestaña «Plazos y tareas»; no aparece en las capturas, pero tiene el mismo marcado y falla igual).
- **Causa:** los cuatro usan `Input` (`src/components/ui/input.tsx:10`) tal cual: `h-9 w-full min-w-0 px-3 py-1`, sin tocar la apariencia. En iOS Safari, `input[type=date|time]` con `-webkit-appearance` nativa se pinta como un control propio: (1) su caja interna `::-webkit-date-and-time-value` tiene un ancho mínimo intrínseco y va centrada, y el control no respeta `width: 100%` con el padding, por eso se sale de la columna (en el móvil, la rejilla del formulario es de una sola columna, `grid gap-3` sin `grid-cols`); (2) la altura nativa del control manda sobre `h-9`, por eso es más alto; (3) iOS no pinta `placeholder` en campos de fecha y, sin valor, deja la caja vacía. En escritorio (Chrome) no pasa: allí sale `dd/mm/aaaa`.
- **Arreglo, uno para los cuatro:** una regla en `globals.css` (o una variante en `Input` para `type` fecha y hora):
  ```css
  input[type="date"], input[type="time"] {
    -webkit-appearance: none;
    appearance: none;
    min-width: 0;
    max-width: 100%;
    display: block;
    min-height: 2.25rem; /* = h-9 */
  }
  input[type="date"]::-webkit-date-and-time-value,
  input[type="time"]::-webkit-date-and-time-value {
    text-align: left;
    min-height: 1.5em; /* que vacío no se aplaste ni crezca */
  }
  ```
  Para el campo vacío: como iOS no muestra placeholder, poner la pista en la ayuda de `Campo` («Opcional · toca para elegir el día») o un icono `CalendarDays` a la derecha del campo, para que se vea que es un campo de fecha. En la Agenda, `evento-dia` puede venir con hoy por defecto, igual que la hora trae «10:00». Comprobarlo en un iPhone real (Safari 17/18) después del cambio.
- **Severidad:** alta (se ve roto en el móvil y la portada vende «También en el móvil») · **Esfuerzo:** S

### V-22 · Agenda en iPhone: «Domingo, 3 De Enero»
- Es V-2 (el `capitalize` de `agenda/page.tsx:63`), que en el iPhone se ve también en los encabezados de cada día. El mismo arreglo vale para todo: quitar `capitalize` y poner en mayúscula solo la primera letra en el formateador. **Alta · S.**

### V-23 · El número de expediente mezcla dos letras y dos pesos
- **Qué:** en la fila de la tarea, «2025/**0001**» sale con el año en gris normal y el correlativo en negrita, en monoespaciada, en medio de un texto proporcional («Prioridad alta», «Ana Ruiz»).
- **¿Es intencionado?** Sí: `src/components/numero-expediente.tsx` lo define a propósito a dos tonos («el correlativo en tinta, que es lo que se lee de un vistazo»), en `font-mono` y a `0.9em`. Se usa igual en Hoy, Expedientes, la ficha y Tareas, así que el criterio es coherente.
- **Lo que no cuadra:**
  1. En el iPhone el texto va en SF Pro (`--font-sans` empieza por `-apple-system`, `globals.css`, `@theme`), pero el número va en Geist Mono: dos familias de dos fabricantes en la misma línea. En Windows y en el vídeo todo es Geist, y el salto se nota menos.
  2. Hay sitios que pintan el número a mano, en texto plano, sin el componente: la ficha del cliente, en la lista de documentos (`clientes/[id]/page.tsx:127`, «2025/0001 · 05/10/2026»), la Agenda (`agenda/page.tsx:28`, dentro del texto del plazo), el Asistente (`asistente/page.tsx:91`), la ficha del documento (`documentos/[id]/page.tsx:53`), el aviso de conflicto (`aviso-conflicto.tsx:44`), Actividad de la IA (`actividad-ia/page.tsx:46`) y el título de «Editar expediente» (`expedientes/[id]/editar/page.tsx:9`).
  3. La parte del año va en `--tercera`, que no llega a AA (V-7).
- **Arreglo:** dejar el diseño a dos tonos, pero en las cifras tabulares de la letra del texto (`font-variant-numeric: tabular-nums`, la clase `.cifras` que ya existe) en vez de `font-mono`, para que no cambie de familia; o quitar `-apple-system` de `--font-sans` y usar Geist en todas partes, que es lo que se diseñó. Usar `NumeroExpediente` en los siete sitios de arriba. El año en `--segunda`.
- **Severidad:** baja · **Esfuerzo:** S

### V-24 · Asistente en móvil: el aviso de privacidad ocupa cinco líneas
- **Qué:** bajo el campo, «Antes de enviar nada al modelo, Toga sustituye por fichas los nombres, DNI, correos, teléfonos y direcciones que conoce; los nombres que no están en Toga no se detectan y las imágenes se envían sin seudonimizar. Límite: 30 llamadas de IA por persona y día.» En el iPhone son 5 líneas centradas de 12 px en `--tercera` (3,09:1, no llega a AA), justo encima de la barra de Safari. Es el texto de `asistente/page.tsx:131`. (En CI el límite sale «1000»: la cifra viene de la configuración.)
- **Por qué importa:** es el bloque de texto más largo de la pantalla y suena a cláusula legal. Además, al ser la promesa de privacidad, conviene que se lea bien.
- **Arreglo:** una línea corta, en `--segunda`, con el detalle detrás de un enlace o un desplegable: «Toga cambia nombres, DNI y teléfonos por fichas antes de llamar a la IA. · Detalles». En el detalle va lo que no se cubre (nombres que no están en Toga, imágenes) y el límite diario. En el móvil, alineado a la izquierda, como el campo.
- **Severidad:** media · **Esfuerzo:** S

### Otros formularios a 375 px
Revisados por código, en busca del mismo desbordamiento:
- **El mismo fallo (V-21):** el formulario de plazos (`formulario-plazo.tsx:67`) y el de tareas dentro de la ficha del expediente. No hay más campos `date` ni `time`.
- **Sin riesgo de salirse:** nuevo y editar cliente, nuevo y editar expediente, añadir parte, anotación de bitácora, importación, tokens MCP, acceso y chat. Usan `Input` (`w-full min-w-0`) o `<select>` en rejillas que en el móvil son de una columna (`sm:grid-cols-*`). La única rejilla fija en el móvil es «Duración | Unidad» del plazo (`formulario-plazo.tsx`, `grid-cols-[1fr_9rem]`): a 375 px quedan ~180 px para «Duración», suficiente. Y `importacion/formularios.tsx:38` (`grid-cols-[1fr_1fr]`, columna original y campo de Toga): cabe, pero los nombres de columna largos se partirán.
- **Lo que también se ve en las capturas del iPhone:** el hueco doble encima de la lista de tareas (V-8, más visible aún en el móvil); el placeholder de «Lugar» se corta («…n.º 5 de Sevi»), cosa aceptable en un placeholder, aunque «Juzgado n.º 5 de Sevilla» cabría; los campos de texto usan `text-base` en el móvil (16 px), así que iOS no hace zoom al tocar, bien.

---

## Lo que está bien (para no tocarlo)

- La paleta y su uso: el naranja solo en la acción principal y los enlaces, el rojo solo para urgencia, la tarjeta negra para lo más importante. Se mantiene en todas las pantallas principales.
- La tipografía de datos: `tabular-nums` en horas y números, el número de expediente con año en gris y número en negrita, recuentos en Barlow Condensed.
- Hoy y la ficha del expediente a 1280 px: jerarquía clara, densidad buena, ritmo de 8 px.
- Esqueletos a medida de cada pantalla y transiciones solo con `transform` y opacidad, con `prefers-reduced-motion` cubierto para todo lo propio.
- Foco visible en botones, campos y el carril (`ring-3 ring-ring/50`, `focus-visible:outline-ring`).
- A 1440 px el contenido se queda en `max-w-6xl` dentro del panel: no se estira.

## No comprobado

- Logueado en vivo: no he entrado con usuario (no se escriben contraseñas). Importar, Conecta tu IA, Actividad de la IA, la ficha del documento con propuestas de la IA y los formularios de alta y edición los he revisado solo por código, sin verlos.
- El vídeo `transiciones.webm` de CI no lo he reproducido; V-3 se deduce de las capturas y de `template.tsx`.
- Nombres muy largos de verdad (más de 60 caracteres) en la ficha y en las listas: no hay datos así en la demo.
