-- CA-0.1: un usuario no escribe filas que apunten a otro despacho (cliente, expediente o responsable ajenos).
begin;
\ir _ayudas.psql
select plan(8);

select pruebas.crear_despacho('Despacho A (ficticio)') as a \gset
select pruebas.crear_despacho('Despacho B (ficticio)') as b \gset
select pruebas.crear_usuario('ana@a.test', :'a', 'socio') as ana \gset
select pruebas.crear_usuario('beto@b.test', :'b', 'socio') as beto \gset

insert into clientes (despacho_id, tipo, nombre) values (:'a', 'fisica', 'Cliente A Ficticio') returning id as cliente_a \gset
insert into clientes (despacho_id, tipo, nombre) values (:'b', 'fisica', 'Cliente B Ficticio') returning id as cliente_b \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion)
  values (:'a', :'cliente_a', 'Asunto A', 'Civil', 'civil') returning id as exp_a \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion)
  values (:'b', :'cliente_b', 'Asunto B', 'Civil', 'civil') returning id as exp_b \gset

select pruebas.como(:'ana');

select throws_ok(
  format($$insert into expedientes (cliente_id, titulo, materia, jurisdiccion) values (%L, 'Intruso', 'Civil', 'civil')$$, :'cliente_b'),
  '23503', null, 'expediente_con_cliente_de_otro_despacho_falla');
select throws_ok(
  format($$insert into expedientes (cliente_id, titulo, materia, jurisdiccion, responsable_id) values (%L, 'Intruso', 'Civil', 'civil', %L)$$, :'cliente_a', :'beto'),
  '23503', null, 'expediente_con_responsable_de_otro_despacho_falla');
select throws_ok(
  format($$update expedientes set cliente_id = %L where id = %L$$, :'cliente_b', :'exp_a'),
  '23503', null, 'cambiar_expediente_a_cliente_de_otro_despacho_falla');
select throws_ok(
  format($$insert into partes (expediente_id, rol, nombre) values (%L, 'contrario', 'Intruso')$$, :'exp_b'),
  '23503', null, 'parte_en_expediente_de_otro_despacho_falla');
select throws_ok(
  format($$insert into documentos (cliente_id, nombre, mime, tamano, ruta) values (%L, 'x.pdf', 'application/pdf', 1, 'x')$$, :'cliente_b'),
  '23503', null, 'documento_de_cliente_de_otro_despacho_falla');
select throws_ok(
  format($$insert into documentos (cliente_id, expediente_id, nombre, mime, tamano, ruta) values (%L, %L, 'x.pdf', 'application/pdf', 1, 'x')$$, :'cliente_a', :'exp_b'),
  '23503', null, 'documento_en_expediente_de_otro_despacho_falla');
select throws_ok(
  format($$insert into actuaciones (expediente_id, tipo, texto, autor_id) values (%L, 'nota', 'Intrusa', %L)$$, :'exp_b', :'ana'),
  '42501', null, 'anotacion_en_expediente_de_otro_despacho_falla');

-- Lo propio sigue funcionando.
select lives_ok(
  format($$insert into partes (expediente_id, rol, nombre) values (%L, 'contrario', 'Parte Ficticia')$$, :'exp_a'),
  'parte_en_expediente_propio_se_crea');

select * from finish();
rollback;
