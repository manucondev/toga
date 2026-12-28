-- «Salgo del juzgado» (CA-6.36 a CA-6.41): el asistente puede proponer crear o mover un señalamiento o una cita
-- (herramienta proponer_evento). Solo amplía los tipos de propuesta; lo propuesto se crea al confirmar con la
-- sesión del usuario y la RLS de eventos decide (socio y abogado sí; becario no).
-- Aditiva: el código anterior sigue funcionando con ella, y el nuevo funciona sin ella (proponer un evento
-- devuelve un error al modelo hasta que se aplique).
-- Tests: supabase/tests/asistente.test.sql.

alter table public.propuestas_ia drop constraint propuestas_ia_tipo_check;
alter table public.propuestas_ia add constraint propuestas_ia_tipo_check
  check (tipo in ('anotacion', 'plazo', 'tarea', 'borrador', 'memoria', 'evento'));
