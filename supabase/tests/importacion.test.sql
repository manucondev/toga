-- Capa 5 · Importación (CA-5.3, CA-5.4) y tokens MCP (CA-5.8). Datos ficticios.
begin;
\ir _ayudas.psql
select plan(26);

select pruebas.crear_despacho('Despacho A (ficticio)') as a \gset
select pruebas.crear_despacho('Despacho B (ficticio)') as b \gset
select pruebas.crear_usuario('ana@a.test', :'a', 'socio') as ana \gset
select pruebas.crear_usuario('bea@a.test', :'a', 'becario') as bea \gset
select pruebas.crear_usuario('beto@b.test', :'b', 'socio') as beto \gset
insert into clientes (despacho_id, tipo, nombre, documento_identidad) values (:'a', 'fisica', 'Rafael Jiménez Soto', '11111111H') returning id as rafael \gset

-- Filas ya normalizadas por el script de Python, con las trampas del CSV de ejemplo.
select pruebas.como(:'ana');
insert into importaciones (nombre_archivo, filas) values ('exportacion.csv', $j$[
  {"fila": 2, "errores": [], "cliente": {"codigo": "C1", "nombre": "Rocío Marín Soto", "tipo": "fisica", "documento_identidad": "12345678Z"},
   "expediente": {"titulo": "Despido", "materia": "Despido", "jurisdiccion": "social", "referencia": "A-17", "fecha_apertura": "2025-03-14"}},
  {"fila": 3, "errores": [], "cliente": {"codigo": "C1", "nombre": null, "documento_identidad": null},
   "expediente": {"titulo": "Reclamación de salarios", "materia": "Salarios", "jurisdiccion": "social"}},
  {"fila": 4, "errores": [], "cliente": {"codigo": "C2", "nombre": "Rafael Jimenez Soto", "tipo": "fisica", "documento_identidad": null},
   "expediente": {"titulo": "Desahucio", "materia": "Arrendamientos", "jurisdiccion": "civil"}},
  {"fila": 5, "errores": [], "cliente": {"codigo": "C3", "nombre": "Rocio Marin Soto", "tipo": "fisica", "documento_identidad": null},
   "expediente": {"titulo": "Herencia", "materia": "Sucesiones", "jurisdiccion": "civil"}},
  {"fila": 6, "errores": [], "cliente": {"codigo": "C9", "nombre": null, "documento_identidad": null},
   "expediente": {"titulo": "Multa", "materia": "Tráfico", "jurisdiccion": "administrativo"}},
  {"fila": 7, "errores": [{"campo": "cliente_documento", "mensaje": "letra mal"}], "cliente": {"codigo": "C4", "nombre": "Pedro Ruiz"}, "expediente": null}
]$j$) returning id as imp \gset

select is(importacion_analizar(:'imp') -> 'resumen',
  '{"filas": 6, "clientes_nuevos": 1, "duplicados": 2, "expedientes": 4, "sin_cliente": 1, "errores": 1}'::jsonb,
  'informe: 1 cliente nuevo, 2 duplicados (contra Toga y dentro del archivo), 1 expediente sin cliente, 1 error');
select is((select x ->> 'duplicado' from jsonb_array_elements(importacion_analizar(:'imp') -> 'filas') x where x ->> 'fila' = '4'),
  'ya está en Toga como «Rafael Jiménez Soto»', 'duplicado contra la base: nombre parecido sin tildes');
select is((select x ->> 'duplicado' from jsonb_array_elements(importacion_analizar(:'imp') -> 'filas') x where x ->> 'fila' = '5'),
  'es el mismo cliente que la fila 2', 'duplicado dentro del archivo');

select throws_ok(format($$select importacion_aplicar(%L)$$, :'imp'), '55000', null, 'no se aplica sin revisar');
update importaciones set estado = 'revisada' where id = :'imp';

select pruebas.como(:'bea');
select is((select count(*)::int from importaciones), 0, 'nadie ve la importación de otro');
select throws_ok(format($$select importacion_aplicar(%L)$$, :'imp'), '42501', null, 'el becario no importa');
select throws_ok($$insert into importaciones (nombre_archivo) values ('x.csv')$$, '42501', null, 'el becario no sube importaciones');

select pruebas.como(:'ana');
select is(importacion_aplicar(:'imp'), '{"clientes_creados": 1, "expedientes_creados": 4}'::jsonb, 'se aplica lo válido');
select is((select count(*)::int from clientes where nombre = 'Rocío Marín Soto'), 1, 'los duplicados del archivo se fusionan');
select is((select count(*)::int from expedientes where cliente_id = :'rafael'), 1, 'el duplicado de Toga se fusiona con el cliente existente');
select is((select memoria from expedientes where titulo = 'Despido'), 'Importado de «exportacion.csv» (referencia A-17, abierto el 14/03/2025).', 'la referencia de origen queda en la memoria');
select throws_ok(format($$select importacion_aplicar(%L)$$, :'imp'), '55000', null, 'no se importa dos veces');

-- Transaccional: si una fila válida la rechaza la base de datos, no entra nada.
insert into importaciones (nombre_archivo, filas) values ('roto.csv', $j$[
  {"fila": 2, "errores": [], "cliente": {"codigo": "Z1", "nombre": "Cliente Transaccional", "tipo": "fisica"},
   "expediente": {"titulo": "Uno", "materia": "Civil", "jurisdiccion": "civil"}},
  {"fila": 3, "errores": [], "cliente": {"codigo": "Z1"}, "expediente": {"titulo": "Dos", "materia": "Civil", "jurisdiccion": "marciana"}}
]$j$) returning id as roto \gset
update importaciones set estado = 'revisada' where id = :'roto';
select throws_ok(format($$select importacion_aplicar(%L)$$, :'roto'), '23514', null, 'una fila rechazada aborta la importación');
select is((select count(*)::int from clientes where nombre = 'Cliente Transaccional'), 0, 'o entra todo lo válido o nada');

-- Tokens MCP: solo el hash; anon identifica por hash; una revocación no se deshace.
insert into conversaciones_ia (titulo) values ('MCP') returning id as conv \gset
insert into tokens_mcp (nombre, hash, prefijo, conversacion_id) values ('Claude', repeat('a', 64), 'toga_aaa', :'conv') returning id as tok \gset
select pruebas.como_anonimo();
select is((select usuario_id from mcp_identificar(repeat('a', 64))), :'ana'::uuid, 'el MCP identifica al dueño por el hash');
select pruebas.como(:'ana');
update tokens_mcp set revocado_at = now() where id = :'tok';
select pruebas.como_anonimo();
select is((select count(*)::int from mcp_identificar(repeat('a', 64))), 0, 'un token revocado no sirve');
select pruebas.como(:'ana');
select throws_ok(format($$update tokens_mcp set revocado_at = null where id = %L$$, :'tok'), '42501', null, 'una revocación no se deshace');
select throws_ok(format($$update tokens_mcp set nombre = 'Otro' where id = %L$$, :'tok'), '42501', null, 'del token solo se cambia la revocación, el mapa y el último uso');

-- Los tokens son de su dueño: ni la becaria de su despacho ni otro despacho los ven.
select pruebas.como(:'bea');
select is((select count(*)::int from tokens_mcp), 0, 'nadie más ve los tokens de otro usuario');
select pruebas.como(:'beto');
select is((select count(*)::int from tokens_mcp), 0, 'otro despacho tampoco');

-- Dos llamadas MCP a la vez: cada una fusiona sus fichas, ninguna pisa las de la otra (CA-4.8).
select pruebas.como(:'ana');
insert into tokens_mcp (nombre, hash, prefijo, conversacion_id) values ('Claude 2', repeat('b', 64), 'toga_bbb', :'conv') returning id as tok2 \gset
select mcp_guardar_fichas(:'tok2', '{"fichas": {"[CLIENTE_0001]": "Rocío Marín Soto"}, "codigos": {"CLIENTE:rocio marin soto": "0001"}}');
select mcp_guardar_fichas(:'tok2', '{"fichas": {"[DNI_0002]": "12345678Z"}, "codigos": {"DNI:12345678Z": "0002"}}');
select is((select mapa->'fichas' from tokens_mcp where id = :'tok2'), '{"[CLIENTE_0001]": "Rocío Marín Soto", "[DNI_0002]": "12345678Z"}'::jsonb,
  'las fichas de dos llamadas se fusionan');

-- Los tokens caducan a los 90 días (M-4).
select is((select caduca_at from tokens_mcp where id = :'tok2'), now() + interval '90 days', 'un token nuevo caduca a los 90 días');
insert into tokens_mcp (nombre, hash, prefijo, conversacion_id, caduca_at) values ('Viejo', repeat('c', 64), 'toga_ccc', :'conv', now() - interval '1 day');
select pruebas.como_anonimo();
select is((select count(*)::int from mcp_identificar(repeat('c', 64))), 0, 'un token caducado no sirve');
select pruebas.como(:'ana');
select throws_ok($insert into tokens_mcp (nombre, hash, prefijo, conversacion_id, caduca_at) values ('Eterno', repeat('d', 64), 'toga_ddd', (select id from conversaciones_ia limit 1), now() + interval '1 year')$,
  '42501', null, 'nadie crea un token de más de 90 días');
select throws_ok(format($update tokens_mcp set caduca_at = now() + interval '1 year' where id = %L$, :'tok2'), '42501', null, 'la caducidad no se alarga');

-- Quien deja el despacho deja de poder usar sus tokens (CA-5.8).
select pruebas.como_admin();
update perfiles set deleted_at = now() where id = :'ana';
select pruebas.como_anonimo();
select is((select count(*)::int from mcp_identificar(repeat('b', 64))), 0, 'el token de un usuario dado de baja no sirve');

select * from finish();
rollback;
