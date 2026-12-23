-- CA-0.6 y §5: created_at y created_by los pone la base de datos. Un usuario no elige la fecha de alta
-- (que fija el año del número de expediente) ni firma como otro; tampoco los cambia después.
begin;
\ir _ayudas.psql
select plan(6);

select pruebas.crear_despacho('Despacho A (ficticio)') as a \gset
select pruebas.crear_usuario('ana@a.test', :'a', 'socio') as ana \gset
select pruebas.crear_usuario('luis@a.test', :'a', 'abogado') as luis \gset
insert into clientes (despacho_id, tipo, nombre) values (:'a', 'fisica', 'Cliente Ficticio') returning id as cliente \gset

select pruebas.como(:'ana');
insert into expedientes (cliente_id, titulo, materia, jurisdiccion, created_at, created_by)
  values (:'cliente', 'Fecha inventada', 'Civil', 'civil', '2020-01-01T09:00:00+01:00', :'luis')
  returning id as exp, numero, created_at, created_by \gset

select is(left(:'numero', 4), extract(year from now() at time zone 'Europe/Madrid')::text,
  'numero_usa_el_anio_real_no_el_enviado');
select ok(:'created_at'::timestamptz > now() - interval '1 minute', 'created_at_lo_pone_la_base_de_datos');
select is(:'created_by'::uuid, :'ana'::uuid, 'created_by_es_quien_inserta');

update clientes set created_at = '2020-01-01', created_by = :'luis' where id = :'cliente';
select pruebas.como_admin();
select isnt((select created_by from clientes where id = :'cliente'), :'luis'::uuid, 'created_by_no_se_cambia_despues');
select ok((select created_at from clientes where id = :'cliente') > now() - interval '1 minute', 'created_at_no_se_cambia_despues');

-- El seed (service_role / administrador) sí fija fechas pasadas para los datos de demostración.
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion, created_at)
  values (:'a', :'cliente', 'Asunto de 2025', 'Civil', 'civil', '2025-03-14T09:00:00+01:00') returning numero as n2025 \gset
select is(left(:'n2025', 4), '2025', 'el_seed_puede_fechar_en_el_pasado');

select * from finish();
rollback;
