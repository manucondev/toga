# Product

<!-- impeccable:product-schema 1 -->

Inferido de `docs/spec.md` y del plan de rediseño aprobado por Manuel (28-12-2026). La spec manda.

## Platform

web

## Users
Despachos pequeños (de 2 a 10 personas). Tres roles: socio (ve todo, supervisa la carga y la actividad de la IA),
abogado (lleva expedientes día a día) y becario (consulta, anota en la bitácora y crea tareas; no edita ni ve lo
confidencial). Se usa en el despacho, en un portátil o monitor, a lo largo de toda la jornada, y en el móvil en
el juzgado o de camino (375 px).

## Product Purpose
Una sola aplicación donde clientes, expedientes y documentos están relacionados y se encuentran al momento, y
donde la IA hace trabajo concreto (leer documentos, proponer plazos, responder sobre un asunto) sin actuar nunca
sin la confirmación del abogado. Éxito: cuando llama un cliente, cualquiera del despacho encuentra su asunto y
en qué punto está en dos clics; ningún plazo vence sin que se vea venir.

## Positioning
Los plazos se calculan con las reglas procesales reales (agosto, festivos de Sevilla, días hábiles) y cada
cálculo se explica paso a paso. La IA propone y el abogado decide: todo lo que propone se acepta o se descarta.

## Operating Context
Expedientes con número de autos y órgano judicial, notificaciones de LexNET en PDF, señalamientos, bitácora de
actuaciones, escritos en Word. Vocabulario de despacho en español de España.

## Capabilities and Constraints
Clientes, expedientes, documentos con lectura por IA, plazos con calculador, agenda (.ics), tareas, asistente con
propuestas confirmables, importación CSV con mapeo por IA, servidor MCP, plantillas Word, búsqueda global (Ctrl K).
Next.js 16 + Tailwind 4 + shadcn/ui; ningún paquete npm nuevo sin el OK de Manuel. Los permisos los impone la RLS.

## Evidence on Hand
Seed de demo ficticio: «Despacho Ruiz & Asociados» (Sevilla), Ana Ruiz (socia), Javier Morales (abogado),
Lucía Ortega (becaria), con expedientes, plazos y documentos de ejemplo. No hay clientes reales ni testimonios.

## Product Principles
1. La urgencia se ve antes que nada: lo que vence primero, arriba y en color.
2. La IA propone, el abogado decide; nunca una acción sin confirmar.
3. Lo que un rol no puede hacer, no aparece.
4. Cada clic responde al momento.

## Accessibility & Inclusion
WCAG AA de contraste; teclado completo; `prefers-reduced-motion` respetado; usable a 375 px.
