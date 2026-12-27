-- Capa 2 · Tarea 1 · registro_ia (spec §5, CA-2.10, CA-7.6, CA-0.1, CA-0.2).
-- Cada llamada a un modelo deja una fila. Es un registro de auditoría: se lee y se añade, nunca se edita ni se borra.
begin;
\ir _ayudas.psql
select plan(9);

select pruebas.crear_despacho('Despacho A (ficticio)') as a \gset
select pruebas.crear_despacho('Despacho B (ficticio)') as b \gset
select pruebas.crear_usuario('ana@a.test', :'a', 'socio') as ana \gset
select pruebas.crear_usuario('bea@a.test', :'a', 'becario') as bea \gset
select pruebas.crear_usuario('beto@b.test', :'b', 'socio') as beto \gset
insert into clientes (despacho_id, tipo, nombre) values (:'a', 'fisica', 'Cliente Ficticio') returning id as cliente \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion, confidencial)
  values (:'a', :'cliente', 'Asunto reservado', 'Civil', 'civil', true) returning id as reservado \gset

-- registro_ia_seudonimizado_obligatorio
select col_not_null('public', 'registro_ia', 'seudonimizado', 'registro_ia_seudonimizado_obligatorio');

-- Ana (socia de A) registra una llamada.
select pruebas.como(:'ana');
insert into registro_ia (usuario_id, funcion, modelo, tokens_entrada, tokens_salida, coste_estimado, seudonimizado, resultado)
  values (:'ana', 'lectura', 'claude-haiku-5-5', 1000, 100, 0.00015, true, 'ok') returning id as fila \gset
select is((select count(*)::int from registro_ia), 1, 'la usuaria ve el registro de su despacho');

-- registro_ia_aislado_por_despacho
select pruebas.como(:'beto');
select is((select count(*)::int from registro_ia), 0, 'registro_ia_aislado_por_despacho: no lee filas ajenas');
select throws_ok(
  format($$insert into registro_ia (despacho_id, usuario_id, funcion, modelo, seudonimizado, resultado)
           values (%L, %L, 'lectura', 'm', true, 'ok')$$, :'a', :'beto'),
  '42501', null, 'registro_ia_aislado_por_despacho: no inserta en otro despacho');
select throws_ok(
  format($$insert into registro_ia (usuario_id, funcion, modelo, seudonimizado, resultado)
           values (%L, 'lectura', 'm', true, 'ok')$$, :'ana'),
  '42501', null, 'nadie registra a nombre de otro usuario');

-- registro_ia_no_se_edita_ni_borra (también la socia)
select pruebas.como(:'ana');
select throws_ok(format($$update registro_ia set resultado = 'error' where id = %L$$, :'fila'),
  '42501', null, 'registro_ia_no_se_edita_ni_borra: update denegado a la socia');
select throws_ok(format($$delete from registro_ia where id = %L$$, :'fila'),
  '42501', null, 'registro_ia_no_se_edita_ni_borra: delete denegado a la socia');

-- Lo de un expediente confidencial no lo ve el becario.
insert into registro_ia (usuario_id, expediente_id, funcion, modelo, seudonimizado, resultado)
  values (:'ana', :'reservado', 'lectura', 'claude-haiku-5-5', false, 'ok');
select pruebas.como(:'bea');
select is((select count(*)::int from registro_ia), 0, 'el becario solo ve sus propias llamadas (CA-4.10), ni la de un confidencial');

-- documentos.error_lectura: el motivo legible del error.
select pruebas.como_admin();
select has_column('public', 'documentos', 'error_lectura', 'documentos_tiene_error_lectura');

select * from finish();
rollback;
