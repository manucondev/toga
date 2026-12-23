-- Tarea 3 · CA-0.2, CA-0.3: una pareja permitido/denegado por celda de la tabla de permisos (spec §4).
-- (Crear tareas como becario se prueba en la capa 3, cuando exista la tabla.)
begin;
\ir _ayudas.psql
select plan(29);

select pruebas.crear_despacho('Despacho Ruiz (ficticio)') as d \gset
select pruebas.crear_usuario('socia@d.test', :'d', 'socio') as socia \gset
select pruebas.crear_usuario('abogado@d.test', :'d', 'abogado') as abogado \gset
select pruebas.crear_usuario('becaria@d.test', :'d', 'becario') as becaria \gset

insert into clientes (despacho_id, tipo, nombre) values (:'d', 'fisica', 'Lucía Prueba Ficticia') returning id as cliente \gset
insert into expedientes (despacho_id, cliente_id, numero, titulo, materia, jurisdiccion, estado, confidencial)
  values (:'d', :'cliente', '2026/0001', 'Reclamación de cantidad', 'Civil', 'civil', 'abierto', false) returning id as normal \gset
insert into expedientes (despacho_id, cliente_id, numero, titulo, materia, jurisdiccion, estado, confidencial)
  values (:'d', :'cliente', '2026/0002', 'Asunto reservado', 'Familia', 'civil', 'abierto', true) returning id as reservado \gset
insert into partes (despacho_id, expediente_id, rol, nombre) values (:'d', :'reservado', 'contrario', 'Parte Reservada');
insert into documentos (despacho_id, cliente_id, expediente_id, nombre, mime, tamano, ruta)
  values (:'d', :'cliente', :'reservado', 'reservado.pdf', 'application/pdf', 10, 'x/reservado.pdf');
insert into documentos (despacho_id, cliente_id, expediente_id, nombre, mime, tamano, ruta)
  values (:'d', :'cliente', :'normal', 'normal.pdf', 'application/pdf', 10, 'x/normal.pdf');
insert into actuaciones (despacho_id, expediente_id, tipo, texto) values (:'d', :'reservado', 'nota', 'Nota reservada');

-- Ver no confidenciales: todos los roles
select pruebas.como(:'becaria');
select is((select count(*)::int from expedientes where id = :'normal'), 1, 'becario ve expedientes no confidenciales');
select is((select count(*)::int from documentos where expediente_id = :'normal'), 1, 'becario ve documentos no confidenciales');
select is((select count(*)::int from clientes), 1, 'becario ve clientes');

-- becario_no_ve_confidencial
select is((select count(*)::int from expedientes where id = :'reservado'), 0, 'becario_no_ve_confidencial: expediente');
select is((select count(*)::int from documentos where expediente_id = :'reservado'), 0, 'becario_no_ve_confidencial: documentos');
select is((select count(*)::int from partes where expediente_id = :'reservado'), 0, 'becario_no_ve_confidencial: partes');
select is((select count(*)::int from actuaciones where expediente_id = :'reservado'), 0, 'becario_no_ve_confidencial: bitácora');
select pruebas.como(:'abogado');
select is((select count(*)::int from expedientes where id = :'reservado'), 1, 'abogado ve confidenciales');
select is((select count(*)::int from documentos where expediente_id = :'reservado'), 1, 'abogado ve documentos confidenciales');

-- becario_no_edita_cliente / abogado edita (crear y editar clientes, expedientes, documentos)
select pruebas.como(:'becaria');
select throws_ok($$insert into clientes (tipo, nombre) values ('fisica', 'Nuevo Ficticio')$$, '42501', null,
  'becario_no_edita_cliente: no crea');
update clientes set notas = 'cambio de becaria' where id = :'cliente';
select throws_ok(format($$insert into expedientes (cliente_id, numero, titulo, materia, jurisdiccion, estado)
  values (%L, '2026/0099', 'X', 'Civil', 'civil', 'abierto')$$, :'cliente'), '42501', null, 'becario no crea expedientes');
select throws_ok(format($$insert into documentos (cliente_id, nombre, mime, tamano, ruta)
  values (%L, 'b.pdf', 'application/pdf', 1, 'x/b.pdf')$$, :'cliente'), '42501', null, 'becario no sube documentos');
select pruebas.como_admin();
select is((select notas from clientes where id = :'cliente'), null, 'becario_no_edita_cliente: no edita');

select pruebas.como(:'abogado');
select lives_ok($$insert into clientes (tipo, nombre) values ('juridica', 'Empresa Ficticia SL')$$, 'abogado crea clientes');
update clientes set notas = 'cambio del abogado' where id = :'cliente';
select lives_ok(format($$insert into expedientes (cliente_id, numero, titulo, materia, jurisdiccion, estado)
  values (%L, '2026/0003', 'Despido', 'Laboral', 'social', 'abierto')$$, :'cliente'), 'abogado crea expedientes');
select lives_ok(format($$insert into documentos (cliente_id, nombre, mime, tamano, ruta)
  values (%L, 'a.pdf', 'application/pdf', 1, 'x/a.pdf')$$, :'cliente'), 'abogado sube documentos');
select pruebas.como_admin();
select is((select notas from clientes where id = :'cliente'), 'cambio del abogado', 'abogado edita clientes');

-- becario_anota_bitacora (solo en lo que ve)
select pruebas.como(:'becaria');
select lives_ok(format($$insert into actuaciones (expediente_id, tipo, texto) values (%L, 'llamada', 'Llamó el cliente')$$, :'normal'),
  'becario_anota_bitacora');
select throws_ok(format($$insert into actuaciones (expediente_id, tipo, texto) values (%L, 'nota', 'x')$$, :'reservado'),
  '42501', null, 'becario no anota en un expediente confidencial');

-- becario_no_borra / abogado_borra_logico / borrado_logico_oculta_fila
update expedientes set deleted_at = now() where id = :'normal';
select throws_ok(format($$select borrar('expedientes', %L)$$, :'normal'), '42501', null, 'becario_no_borra: borrar() lo deniega');
select pruebas.como_admin();
select is((select deleted_at from expedientes where id = :'normal'), null, 'becario_no_borra');
select pruebas.como(:'abogado');
select is(borrar('expedientes', :'normal'), true, 'abogado borra (lógico) con borrar()');
select throws_ok($$select borrar('perfiles', gen_random_uuid())$$, '22023', null, 'borrar() solo acepta tablas de dominio');
select pruebas.como_admin();
select isnt((select deleted_at from expedientes where id = :'normal'), null, 'abogado_borra_logico: queda deleted_at');
select is((select count(*)::int from expedientes where id = :'normal'), 1, 'la fila sigue existiendo (borrado lógico)');
select pruebas.como(:'abogado');
select is((select count(*)::int from expedientes where id = :'normal'), 0, 'borrado_logico_oculta_fila');
select throws_ok(format($$delete from clientes where id = %L$$, :'cliente'), '42501', null, 'nadie borra físicamente');

-- abogado_no_gestiona_usuarios / socio_gestiona_usuarios
update perfiles set rol = 'socio' where id = :'becaria';
select pruebas.como_admin();
select is((select rol from perfiles where id = :'becaria'), 'becario', 'abogado_no_gestiona_usuarios');
select pruebas.como(:'socia');
update perfiles set rol = 'abogado' where id = :'becaria';
select pruebas.como_admin();
select is((select rol from perfiles where id = :'becaria'), 'abogado', 'socio_gestiona_usuarios');

select * from finish();
rollback;
