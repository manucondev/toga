-- Tarea 11 · CA-1.10, CA-1.11, CA-1.12: búsqueda global sobre clientes, expedientes y documentos.
begin;
\ir _ayudas.psql
select plan(12);

select pruebas.crear_despacho('Despacho Búsqueda (ficticio)') as d1 \gset
select pruebas.crear_despacho('Despacho Ajeno (ficticio)') as d2 \gset
select pruebas.crear_usuario('abogada@busqueda.test', :'d1', 'abogado') as abogada \gset
select pruebas.crear_usuario('becario@busqueda.test', :'d1', 'becario') as becario \gset

insert into clientes (despacho_id, tipo, nombre, documento_identidad)
  values (:'d1', 'fisica', 'María García Pérez', '12345678Z') returning id as garcia \gset
insert into clientes (despacho_id, tipo, nombre) values (:'d1', 'fisica', 'Antonio González Ruiz') returning id as gonzalez \gset
insert into clientes (despacho_id, tipo, nombre) values (:'d2', 'fisica', 'Carmen García Ajena') returning id as ajena \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion, created_at)
  values (:'d1', :'garcia', 'Reclamación de rentas', 'Arrendamientos', 'civil', '2026-03-01 10:00+01') returning id, numero as num \gset
insert into expedientes (despacho_id, cliente_id, titulo, materia, jurisdiccion, confidencial)
  values (:'d1', :'gonzalez', 'Divorcio reservado', 'Familia', 'civil', true) returning id as conf \gset
insert into documentos (despacho_id, cliente_id, expediente_id, nombre, mime, tamano, ruta, texto_extraido)
  values (:'d1', :'garcia', :'id', 'burofax.pdf', 'application/pdf', 100, :'d1' || '/x/burofax.pdf',
          'Por medio del presente le requerimos el pago de las mensualidades adeudadas del arrendamiento.')
  returning id as doc \gset
insert into documentos (despacho_id, cliente_id, expediente_id, nombre, mime, tamano, ruta, texto_extraido)
  values (:'d1', :'gonzalez', :'conf', 'convenio-reservado.pdf', 'application/pdf', 100, :'d1' || '/y/convenio.pdf',
          'Convenio regulador con cláusula de custodia compartida.');

select pruebas.como(:'abogada');

select ok(exists(select 1 from buscar('garcia') where tipo = 'cliente' and id = :'garcia'),
  'sin_tildes_ni_mayusculas: "garcia" encuentra "García"');
select ok(exists(select 1 from buscar('MARIA GARCIA') where id = :'garcia'), 'mayúsculas y varias palabras');
select ok(exists(select 1 from buscar('Gonzalex') where tipo = 'cliente' and id = :'gonzalez'),
  'tolera_erratas_leves: "Gonzalex" encuentra "González"');
select ok(exists(select 1 from buscar('mensualidades') where tipo = 'documento' and id = :'doc'),
  'busca_en_contenido_de_documentos: una palabra solo del texto extraído encuentra el documento');
select ok(exists(select 1 from buscar('12.345.678-z') where tipo = 'cliente' and id = :'garcia'),
  'busca_dni_en_cualquier_formato: "12.345.678-z" encuentra 12345678Z');
select ok(exists(select 1 from buscar(:'num') where tipo = 'expediente' and id = :'id'),
  'busca_numero_expediente');
select ok(not exists(select 1 from buscar('garcia') where id = :'ajena'), 'nunca devuelve datos de otro despacho');
select ok(exists(select 1 from buscar('custodia') where tipo = 'documento'), 'la abogada sí ve el confidencial');

select pruebas.como(:'becario');
select ok(not exists(select 1 from buscar('Divorcio reservado') where id = :'conf')
      and not exists(select 1 from buscar('custodia')),
  'becario_no_ve_confidenciales_en_resultados: ni el expediente ni su documento');

select pruebas.como(:'abogada');
select lives_ok($$ select * from buscar(''''); select * from buscar('&'); select * from buscar(':*');
                   select * from buscar('!'); select * from buscar('a & b | !c:*'); select * from buscar('(') $$,
  'caracteres_especiales_no_rompen');
select is((select count(*)::int from buscar('   ')), 0, 'una consulta vacía no devuelve nada');
select ok((select count(*) from buscar('a', 3)) <= 3, 'respeta el límite');

select * from finish();
rollback;
