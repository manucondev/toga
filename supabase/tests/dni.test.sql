-- CA-0.7: la base de datos rechaza un DNI, NIE o CIF con la letra o el dígito de control mal,
-- aunque la fila no llegue por el formulario (Zod).
begin;
\ir _ayudas.psql
select plan(4);

select pruebas.crear_despacho('Despacho A (ficticio)') as a \gset
select pruebas.crear_usuario('ana@a.test', :'a', 'socio') as ana \gset
insert into clientes (despacho_id, tipo, nombre) values (:'a', 'fisica', 'Cliente Ficticio') returning id as cliente \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion)
  values (:'a', :'cliente', 'Asunto', 'Civil', 'civil') returning id as exp \gset

select pruebas.como(:'ana');
select throws_ok(
  $$insert into clientes (tipo, nombre, documento_identidad) values ('fisica', 'Letra Mal', '12345678A')$$,
  '23514', null, 'cliente_con_dni_invalido_falla');
select throws_ok(
  format($$insert into partes (expediente_id, rol, nombre, documento_identidad) values (%L, 'contrario', 'Letra Mal', 'X1234567T')$$, :'exp'),
  '23514', null, 'parte_con_nie_invalido_falla');
select lives_ok(
  $$insert into clientes (tipo, nombre, documento_identidad) values ('fisica', 'Letra Bien', '12.345.678-z')$$,
  'cliente_con_dni_valido_se_guarda_normalizado');
select is((select documento_identidad from clientes where nombre = 'Letra Bien'), '12345678Z', 'se guarda normalizado');

select * from finish();
rollback;
