-- Tarea 5 · CA-0.5: todo cambio en clientes, expedientes, documentos y partes queda en registro_cambios.
-- (plazos y tareas se añaden en la capa 3, cuando existan las tablas.)
begin;
\ir _ayudas.psql
select plan(14);

select pruebas.crear_despacho('Despacho A (ficticio)') as a \gset
select pruebas.crear_despacho('Despacho B (ficticio)') as b \gset
select pruebas.crear_usuario('abogada@a.test', :'a', 'abogado') as abogada \gset
select pruebas.crear_usuario('socio@b.test', :'b', 'socio') as socio_b \gset

-- insert_update_delete_registrados
select pruebas.como(:'abogada');
insert into clientes (tipo, nombre) values ('fisica', 'María Ficticia') returning id as cliente \gset
update clientes set telefono = '600000000' where id = :'cliente';
select borrar('clientes', :'cliente');
insert into expedientes (cliente_id, titulo, materia, jurisdiccion) values (:'cliente', 'Desahucio', 'Civil', 'civil')
  returning id as exp \gset
update expedientes set estado = 'en_tramite' where id = :'exp';
insert into partes (expediente_id, rol, nombre) values (:'exp', 'contrario', 'Contrario Ficticio');
insert into documentos (cliente_id, expediente_id, nombre, mime, tamano, ruta, texto_extraido)
  values (:'cliente', :'exp', 'demanda.pdf', 'application/pdf', 1, 'x/demanda.pdf', 'texto muy largo');
select pruebas.como_admin();

select is((select count(*)::int from registro_cambios where fila_id = :'cliente'), 3, 'cliente: alta, cambio y borrado registrados');
select ok(exists(select 1 from registro_cambios where fila_id = :'cliente' and operacion = 'INSERT'
  and antes is null and despues->>'nombre' = 'María Ficticia' and usuario_id = :'abogada'), 'alta con valores después y usuario');
select ok(exists(select 1 from registro_cambios where fila_id = :'cliente' and operacion = 'UPDATE'
  and antes->>'telefono' is null and despues->>'telefono' = '600000000'), 'cambio con antes y después');
select ok(exists(select 1 from registro_cambios where fila_id = :'cliente' and operacion = 'UPDATE'
  and antes->>'deleted_at' is null and despues->>'deleted_at' is not null), 'borrado lógico registrado');
select ok(exists(select 1 from registro_cambios where fila_id = :'exp' and despues->>'estado' = 'en_tramite'
  and expediente_id = :'exp'), 'expedientes registrados con su expediente');
select is((select count(*)::int from registro_cambios where tabla = 'partes' and expediente_id = :'exp'), 1, 'partes registradas');
select is((select count(*)::int from registro_cambios where tabla = 'documentos' and expediente_id = :'exp'), 1, 'documentos registrados');
select ok(not exists(select 1 from registro_cambios where tabla = 'documentos' and despues ? 'texto_extraido'),
  'el texto extraído no se copia al registro');
delete from partes where expediente_id = :'exp';
select ok(exists(select 1 from registro_cambios where tabla = 'partes' and operacion = 'DELETE' and antes->>'nombre' = 'Contrario Ficticio'),
  'borrado físico (solo administración) registrado');

-- registro_no_editable
select pruebas.como(:'abogada');
select throws_ok($$update registro_cambios set operacion = 'X'$$, '42501', null, 'registro_no_editable: update');
select throws_ok($$delete from registro_cambios$$, '42501', null, 'registro_no_editable: delete');
select throws_ok($$insert into registro_cambios (despacho_id, tabla, fila_id, operacion) values (auth_despacho_id(), 'clientes', gen_random_uuid(), 'INSERT')$$,
  '42501', null, 'registro_no_editable: insert');

-- registro_respeta_despacho
select ok((select count(*) from registro_cambios) > 0, 'la abogada ve el registro de su despacho');
select pruebas.como(:'socio_b');
select is((select count(*)::int from registro_cambios), 0, 'registro_respeta_despacho');

select * from finish();
rollback;
