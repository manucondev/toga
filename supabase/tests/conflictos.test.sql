-- Tarea 12 · CA-1.13: conflicto de intereses por DNI exacto o nombre similar entre clientes y partes del despacho.
begin;
\ir _ayudas.psql
select plan(8);

select pruebas.crear_despacho('Despacho Conflictos (ficticio)') as d1 \gset
select pruebas.crear_despacho('Despacho Ajeno (ficticio)') as d2 \gset
select pruebas.crear_usuario('abogado@conflictos.test', :'d1', 'abogado') as abogado \gset

insert into clientes (despacho_id, tipo, nombre, documento_identidad)
  values (:'d1', 'fisica', 'Rafael Jiménez Soto', '11111111H') returning id as rafael \gset
insert into clientes (despacho_id, tipo, nombre) values (:'d1', 'juridica', 'Vecinos Unidos') returning id as vecinos \gset
insert into clientes (despacho_id, tipo, nombre, documento_identidad)
  values (:'d2', 'fisica', 'Lucía Ajena Ruiz', '22222222J') returning id as ajena \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion)
  values (:'d1', :'vecinos', 'Obras sin licencia', 'Urbanismo', 'civil') returning id as e1, numero as n1 \gset
insert into partes (despacho_id, expediente_id, rol, nombre, documento_identidad)
  values (:'d1', :'e1', 'contrario', 'Promociones Altozano, S.L.', 'B99009091');

select pruebas.como(:'abogado');

select ok(exists(select 1 from buscar_conflictos('Otro nombre cualquiera', '11.111.111-h')
                 where origen = 'cliente' and id = :'rafael' and coincidencia = 'dni'),
  'detecta_por_dni_exacto: el DNI en cualquier formato encuentra al cliente');
select ok(exists(select 1 from buscar_conflictos('rafael jimenez soto', null)
                 where origen = 'cliente' and id = :'rafael' and coincidencia = 'nombre'),
  'detecta_por_nombre_similar: sin tildes ni mayúsculas');
select ok(exists(select 1 from buscar_conflictos('Rafael Jiménez', null) where id = :'rafael'),
  'detecta_por_nombre_similar: nombre incompleto');
select is((select expediente_numero from buscar_conflictos('Promociones Altozano SL', null) where origen = 'parte'),
  :'n1', 'una parte contraria se devuelve con el número de su expediente');
select is((select count(*)::int from buscar_conflictos('Lucía Martín Pardo', '33333333P')), 0,
  'no_avisa_sin_coincidencia');
select is((select count(*)::int from buscar_conflictos('Lucía Ajena Ruiz', '22222222J')), 0,
  'nunca mira otro despacho');
select is((select count(*)::int from buscar_conflictos('Promociones Altozano, S.L.', null, :'e1')), 0,
  'al añadir una parte, no se avisa de las partes de su propio expediente');
select lives_ok($$ select * from buscar_conflictos('', ''); select * from buscar_conflictos(null, null) $$,
  'datos vacíos no fallan');

select * from finish();
rollback;
