-- Capa 4 · conversaciones_ia y propuestas_ia (CA-4.3, CA-0.1, CA-0.2).
begin;
\ir _ayudas.psql
select plan(19);

select pruebas.crear_despacho('Despacho A (ficticio)') as a \gset
select pruebas.crear_despacho('Despacho B (ficticio)') as b \gset
select pruebas.crear_usuario('ana@a.test', :'a', 'socio') as ana \gset
select pruebas.crear_usuario('bea@a.test', :'a', 'becario') as bea \gset
select pruebas.crear_usuario('beto@b.test', :'b', 'socio') as beto \gset
insert into clientes (despacho_id, tipo, nombre) values (:'a', 'fisica', 'Cliente Ficticio') returning id as cliente \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion)
  values (:'a', :'cliente', 'Asunto', 'Civil', 'civil') returning id as exp \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion, confidencial)
  values (:'a', :'cliente', 'Asunto reservado', 'Civil', 'civil', true) returning id as reservado \gset

-- Cada uno, sus conversaciones.
select pruebas.como(:'ana');
insert into conversaciones_ia (expediente_id, mapa) values (:'exp', '{"fichas": {"[CLIENTE_1A2B]": "Cliente Ficticio"}, "codigos": {}}') returning id as conv \gset
insert into propuestas_ia (conversacion_id, expediente_id, tipo, datos) values (:'conv', :'exp', 'tarea', '{"titulo": "x"}') returning id as prop \gset
select pruebas.como(:'bea');
select is((select count(*)::int from conversaciones_ia), 0, 'nadie lee la conversación de otro (lleva el mapa de fichas)');
select is((select count(*)::int from propuestas_ia), 0, 'nadie lee las propuestas de otro');
select is_empty(format($$update propuestas_ia set estado = 'confirmada' where id = %L returning id$$, :'prop'), 'nadie confirma la propuesta de otro');
select throws_ok(
  format($$insert into propuestas_ia (conversacion_id, usuario_id, tipo, datos) values (%L, %L, 'tarea', '{}')$$, :'conv', :'bea'),
  '23503', null, 'no se cuelga una propuesta de la conversación de otro');
select throws_ok(format($$insert into conversaciones_ia (expediente_id) values (%L)$$, :'reservado'),
  '42501', null, 'el becario no abre el asistente sobre un expediente confidencial');
select pruebas.como(:'beto');
select is((select count(*)::int from conversaciones_ia), 0, 'otro despacho no ve conversaciones');

-- Estados: solo de pendiente a confirmada o descartada, y sin tocar lo propuesto.
select pruebas.como(:'ana');
select throws_ok(format($$update propuestas_ia set datos = '{"titulo": "otra"}' where id = %L$$, :'prop'),
  '42501', null, 'lo propuesto no se reescribe');
select lives_ok(format($$update propuestas_ia set estado = 'confirmada', resultado = 'ok' where id = %L$$, :'prop'), 'se confirma una propuesta pendiente');
select throws_ok(format($$update propuestas_ia set estado = 'descartada' where id = %L$$, :'prop'),
  '42501', null, 'una propuesta resuelta no cambia');
select throws_ok(format($$delete from propuestas_ia where id = %L$$, :'prop'), '42501', null, 'las propuestas no se borran');
select is((select count(*)::int from registro_cambios where tabla = 'propuestas_ia'), 2, 'las propuestas quedan en registro_cambios');

-- Confirmar reclama primero: si crear lo propuesto falla, la reclamada sin resultado vuelve a pendiente.
insert into propuestas_ia (conversacion_id, expediente_id, tipo, datos) values (:'conv', :'exp', 'tarea', '{"titulo": "y"}') returning id as prop2 \gset
update propuestas_ia set estado = 'confirmada' where id = :'prop2';
select lives_ok(format($$update propuestas_ia set estado = 'pendiente' where id = %L$$, :'prop2'), 'una reclamada sin resultado vuelve a pendiente');

-- Actividad de la IA (CA-4.10): la socia ve las llamadas de todos; el becario, solo las suyas.
insert into registro_ia (usuario_id, funcion, modelo, seudonimizado, resultado) values (:'ana', 'asistente', 'm', true, 'ok');
select pruebas.como(:'bea');
insert into registro_ia (usuario_id, funcion, modelo, seudonimizado, resultado) values (:'bea', 'asistente', 'm', true, 'ok');
select is((select count(*)::int from registro_ia), 1, 'el becario solo ve sus llamadas de IA');
select pruebas.como(:'ana');
select is((select count(*)::int from registro_ia), 2, 'la socia ve las de todo el despacho');

-- «Salgo del juzgado» (CA-6.38): se puede proponer un evento; lo propuesto no se reescribe; la becaria no lo
-- confirma porque la RLS de eventos no la deja crear ni mover.
select pruebas.como(:'ana');
select lives_ok(format($$insert into propuestas_ia (conversacion_id, expediente_id, tipo, datos) values (%L, %L, 'evento', '{"accion": "crear"}')$$, :'conv', :'exp'),
  'se puede proponer un evento');
select throws_ok(format($$insert into propuestas_ia (conversacion_id, tipo, datos) values (%L, 'borrar', '{}')$$, :'conv'),
  '23514', null, 'un tipo de propuesta que no existe no entra');
select throws_ok(format($$update propuestas_ia set datos = '{"accion": "mover"}' where tipo = 'evento' and conversacion_id = %L$$, :'conv'),
  '42501', null, 'el evento propuesto no se reescribe');
insert into eventos (expediente_id, tipo, titulo, inicio) values (:'exp', 'senalamiento', 'Vista', '2027-01-20 10:00+01') returning id as ev \gset
select pruebas.como(:'bea');
select is_empty(format($$update eventos set inicio = '2027-02-15 10:00+01' where id = %L returning id$$, :'ev'), 'la becaria no mueve un señalamiento');
select throws_ok($$insert into eventos (tipo, titulo, inicio) values ('senalamiento', 'x', '2027-02-15 10:00+01')$$, '42501', null, 'la becaria no crea un señalamiento');

select * from finish();
rollback;
