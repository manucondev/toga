-- Tarea 4 · CA-0.6, CA-0.7: numeración AAAA/NNNN por despacho y año; DNI/NIE/CIF normalizado al guardar.
-- (La concurrencia se prueba en tests/integracion/numeracion.integracion.test.ts: pgTAP no abre dos sesiones.)
begin;
\ir _ayudas.psql
select plan(6);

select pruebas.crear_despacho('Despacho Uno (ficticio)') as d1 \gset
select pruebas.crear_despacho('Despacho Dos (ficticio)') as d2 \gset
insert into clientes (despacho_id, tipo, nombre, documento_identidad)
  values (:'d1', 'fisica', 'Cliente Ficticio', '12.345.678-z') returning id as c1 \gset
insert into clientes (despacho_id, tipo, nombre) values (:'d2', 'fisica', 'Otro Ficticio') returning id as c2 \gset

-- 20 expedientes de 2026 en el despacho 1
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion, created_at)
  select :'d1', :'c1', 'Asunto ' || g, 'Civil', 'civil', '2026-05-01 10:00+02' from generate_series(1, 20) g;

select is((select numero from expedientes where despacho_id = :'d1' and titulo = 'Asunto 1'), '2026/0001',
  'el primer expediente del año es AAAA/0001');
select is((select max(numero) from expedientes where despacho_id = :'d1'), '2026/0020', 'correlativo sin huecos');

-- numero_correlativo_por_anio
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion, created_at)
  values (:'d1', :'c1', 'Primero de 2027', 'Civil', 'civil', '2027-01-10 10:00+01');
select is((select numero from expedientes where titulo = 'Primero de 2027'), '2027/0001',
  'numero_correlativo_por_anio: 2027 empieza en 0001 aunque 2026 vaya por el 0020');

-- cada despacho lleva su propia numeración
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion, created_at)
  values (:'d2', :'c2', 'Primero del despacho 2', 'Civil', 'civil', '2026-05-01 10:00+02');
select is((select numero from expedientes where titulo = 'Primero del despacho 2'), '2026/0001', 'numeración por despacho');

-- DNI normalizado al guardar (clientes y partes)
select is((select documento_identidad from clientes where id = :'c1'), '12345678Z', 'cliente: DNI normalizado al guardar');
insert into partes (despacho_id, expediente_id, rol, nombre, documento_identidad)
  select :'d1', id, 'contrario', 'Contrario Ficticio', 'x-1234567-l' from expedientes where titulo = 'Asunto 1';
select is((select documento_identidad from partes where nombre = 'Contrario Ficticio'), 'X1234567L', 'parte: DNI normalizado al guardar');

select * from finish();
rollback;
