-- Tarea 2 · CA-0.1, CA-0.3: aislamiento por despacho.
begin;
\ir _ayudas.psql
select plan(6);

select pruebas.crear_despacho('Despacho A (ficticio)') as a \gset
select pruebas.crear_despacho('Despacho B (ficticio)') as b \gset
select pruebas.crear_usuario('ana@a.test', :'a', 'socio') as ana \gset
select pruebas.crear_usuario('beto@b.test', :'b', 'socio') as beto \gset

-- usuario_no_lee_otro_despacho
select pruebas.como(:'ana');
select is((select count(*)::int from despachos where id = :'b'), 0, 'usuario_no_lee_otro_despacho: despachos');
select is((select count(*)::int from perfiles where despacho_id = :'b'), 0, 'usuario_no_lee_otro_despacho: perfiles');
select is((select count(*)::int from perfiles), 1, 'el usuario ve los perfiles de su despacho');

-- usuario_no_escribe_otro_despacho
select throws_ok(
  format($$insert into perfiles (id, despacho_id, nombre, rol) values (gen_random_uuid(), %L, 'Intruso', 'socio')$$, :'b'),
  '42501', null, 'usuario_no_escribe_otro_despacho: insertar perfil en otro despacho falla');
update perfiles set nombre = 'Cambiado' where id = :'beto';
select pruebas.como_admin();
select is((select nombre from perfiles where id = :'beto'), 'beto@b.test', 'usuario_no_escribe_otro_despacho: no modifica perfiles ajenos');

-- anonimo_no_lee_nada
select pruebas.como_anonimo();
select is((select count(*)::int from despachos) + (select count(*)::int from perfiles), 0, 'anonimo_no_lee_nada');

select * from finish();
rollback;
