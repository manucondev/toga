-- Capa 3 · RLS de plazos, eventos, tareas y festivos (spec §4 y §5, CA-0.1, CA-0.2, CA-0.5).
begin;
\ir _ayudas.psql
select plan(19);

select pruebas.crear_despacho('Despacho A (ficticio)') as a \gset
select pruebas.crear_despacho('Despacho B (ficticio)') as b \gset
select pruebas.crear_usuario('ana@a.test', :'a', 'socio') as ana \gset
select pruebas.crear_usuario('bea@a.test', :'a', 'becario') as bea \gset
select pruebas.crear_usuario('abel@a.test', :'a', 'abogado') as abel \gset
select pruebas.crear_usuario('beto@b.test', :'b', 'socio') as beto \gset
insert into clientes (despacho_id, tipo, nombre) values (:'a', 'fisica', 'Cliente Ficticio') returning id as cliente \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion)
  values (:'a', :'cliente', 'Asunto', 'Civil', 'civil') returning id as exp \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion, confidencial)
  values (:'a', :'cliente', 'Asunto reservado', 'Civil', 'civil', true) returning id as reservado \gset

-- Festivos: se leen, no se escriben.
insert into festivos (fecha, ambito, descripcion, fuente) values ('2026-12-25', 'nacional', 'Natividad del Señor', 'BOJA');
select pruebas.como(:'bea');
select is((select count(*)::int from festivos), 1, 'cualquier usuario lee los festivos');
select throws_ok($$insert into festivos (fecha, ambito, descripcion, fuente) values ('2026-01-01', 'nacional', 'x', 'y')$$,
  '42501', null, 'nadie escribe festivos desde la app');

-- Plazos: socio sí, becario no.
select pruebas.como(:'ana');
insert into plazos (expediente_id, descripcion, jurisdiccion, fecha_inicio, duracion, unidad, vencimiento, explicacion)
  values (:'exp', 'Contestar a la demanda', 'civil', '2026-07-24', 20, 'dias', '2026-09-21', '{}') returning id as plazo \gset
insert into plazos (expediente_id, descripcion, jurisdiccion, fecha_inicio, duracion, unidad, vencimiento, explicacion)
  values (:'reservado', 'Recurso', 'civil', '2026-07-24', 5, 'dias', '2026-09-04', '{}');
select is((select count(*)::int from registro_cambios where tabla = 'plazos'), 2, 'los plazos quedan en registro_cambios');
select pruebas.como(:'bea');
select is((select count(*)::int from plazos), 1, 'el becario no ve los plazos de un expediente confidencial');
select throws_ok(
  format($$insert into plazos (expediente_id, descripcion, jurisdiccion, fecha_inicio, duracion, unidad, vencimiento, explicacion)
           values (%L, 'x', 'civil', '2026-01-01', 1, 'dias', '2026-01-02', '{}')$$, :'exp'),
  '42501', null, 'el becario no crea plazos');
select is_empty(format($$update plazos set estado = 'cumplido' where id = %L returning id$$, :'plazo'), 'el becario no edita plazos');
select pruebas.como(:'beto');
select is((select count(*)::int from plazos), 0, 'otro despacho no ve los plazos');
select pruebas.como_admin();
insert into clientes (despacho_id, tipo, nombre) values (:'b', 'fisica', 'Cliente B') returning id as cliente_b \gset
insert into documentos (despacho_id, cliente_id, nombre, mime, tamano, ruta)
  values (:'b', :'cliente_b', 'ajeno.pdf', 'application/pdf', 1, 'b/ajeno.pdf') returning id as doc_b \gset
select pruebas.como(:'ana');
select throws_ok(
  format($$insert into plazos (expediente_id, documento_id, descripcion, jurisdiccion, fecha_inicio, duracion, unidad, vencimiento, explicacion)
           values (%L, %L, 'x', 'civil', '2026-01-01', 1, 'dias', '2026-01-02', '{}')$$, :'exp', :'doc_b'),
  '23503', null, 'un plazo no apunta a un documento de otro despacho');

-- El abogado también crea plazos y eventos (spec §4).
select pruebas.como(:'abel');
select lives_ok(
  format($$insert into plazos (expediente_id, descripcion, jurisdiccion, fecha_inicio, duracion, unidad, vencimiento, explicacion)
           values (%L, 'Alegaciones', 'civil', '2026-01-01', 1, 'dias', '2026-01-02', '{}')$$, :'exp'),
  'el abogado crea plazos');
select lives_ok($$insert into eventos (tipo, titulo, inicio) values ('cita', 'Reunión', now())$$, 'el abogado crea eventos');

-- Eventos: socio sí, becario no.
select pruebas.como(:'ana');
insert into eventos (expediente_id, tipo, titulo, inicio) values (:'exp', 'senalamiento', 'Audiencia previa', '2026-09-15 10:00+02');
select pruebas.como(:'bea');
select is((select count(*)::int from eventos), 2, 'el becario ve la agenda');
select throws_ok($$insert into eventos (tipo, titulo, inicio) values ('cita', 'x', now())$$, '42501', null, 'el becario no crea eventos');

-- Tareas: el becario crea las suyas y cambia el estado de las que tiene asignadas.
select pruebas.como(:'bea');
insert into tareas (expediente_id, titulo, responsable_id) values (:'exp', 'Preparar copias', :'bea') returning id as tarea \gset
select isnt_empty(format($$update tareas set estado = 'hecha' where id = %L returning id$$, :'tarea'), 'el becario marca su tarea como hecha');
select pruebas.como(:'ana');
insert into tareas (expediente_id, titulo, responsable_id) values (:'exp', 'Revisar demanda', :'ana') returning id as ajena \gset
select pruebas.como(:'bea');
select is_empty(format($$update tareas set estado = 'hecha' where id = %L returning id$$, :'ajena'), 'el becario no cambia tareas de otros');
select throws_ok(format($$update tareas set titulo = 'otra cosa' where id = %L$$, :'tarea'),
  '42501', null, 'el becario responsable solo cambia el estado, no el título');
select throws_ok(format($$update tareas set deleted_at = now() where id = %L$$, :'tarea'),
  '42501', null, 'el becario responsable no borra su tarea');
select throws_ok(format($$insert into tareas (expediente_id, titulo, responsable_id) values (%L, 'x', %L)$$, :'reservado', :'bea'),
  '42501', null, 'el becario no crea tareas en un expediente que no ve');
select pruebas.como(:'beto');
select is((select count(*)::int from tareas), 0, 'otro despacho no ve las tareas');
select throws_ok(format($$insert into tareas (despacho_id, titulo, responsable_id) values (%L, 'x', %L)$$, :'a', :'beto'),
  '42501', null, 'no se crean tareas en otro despacho');

select * from finish();
rollback;
