-- Tarea 11 · Búsqueda global (CA-1.9 a CA-1.12).
-- Sin tildes ni mayúsculas (unaccent), con erratas leves (pg_trgm), dentro del texto de los documentos
-- (tsvector 'spanish'), por DNI en cualquier formato y por número de expediente.
-- buscar() es security invoker: cada consulta pasa por la RLS de su tabla, así que nunca devuelve datos de otro
-- despacho ni expedientes confidenciales a un becario (ni sus documentos).
-- Sin columnas tsvector: irían a registro_cambios con el texto de los documentos dentro. Se usan índices de
-- expresión sobre funciones inmutables, y la consulta repite exactamente esas expresiones.

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create function public.sin_tildes(t text) returns text
language sql immutable strict parallel safe set search_path = '' as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, t));
$$;

-- Los vectores se limitan en tamaño: un tsvector no admite más de 1 MB.
create function public.vector_cliente(nombre text, documento text, email text) returns tsvector
language sql immutable parallel safe set search_path = '' as $$
  select to_tsvector('pg_catalog.spanish', public.sin_tildes(concat_ws(' ', nombre, documento, email)));
$$;

create function public.vector_expediente(numero text, titulo text, materia text, numero_autos text, organo text) returns tsvector
language sql immutable parallel safe set search_path = '' as $$
  select to_tsvector('pg_catalog.spanish', public.sin_tildes(concat_ws(' ', numero, titulo, materia, numero_autos, organo)));
$$;

create function public.vector_documento(nombre text, texto text) returns tsvector
language sql immutable parallel safe set search_path = '' as $$
  select to_tsvector('pg_catalog.spanish', public.sin_tildes(concat_ws(' ', nombre, left(texto, 200000))));
$$;

create index clientes_busqueda on public.clientes
  using gin (public.vector_cliente(nombre, documento_identidad, email));
create index expedientes_busqueda on public.expedientes
  using gin (public.vector_expediente(numero, titulo, materia, numero_autos, organo_judicial));
create index documentos_busqueda on public.documentos
  using gin (public.vector_documento(nombre, texto_extraido));

create function public.buscar(q text, limite int default 20)
returns table (tipo text, id uuid, titulo text, subtitulo text, relevancia real)
language sql stable security invoker set search_path = '' as $$
  with consulta as (
    select
      public.sin_tildes(btrim(q)) as texto,
      -- websearch_to_tsquery nunca falla por la sintaxis: comillas, &, :*, ! o paréntesis se tratan como texto.
      websearch_to_tsquery('pg_catalog.spanish', public.sin_tildes(coalesce(q, ''))) as tsq,
      public.normalizar_documento_identidad(q) as dni
    where length(btrim(coalesce(q, ''))) > 0
  ),
  resultados as (
    select 'cliente'::text as tipo, c.id, c.nombre as titulo,
           coalesce(c.documento_identidad, c.email, '') as subtitulo,
           greatest(
             ts_rank(public.vector_cliente(c.nombre, c.documento_identidad, c.email), k.tsq),
             extensions.word_similarity(k.texto, public.sin_tildes(c.nombre)),
             case when c.documento_identidad = k.dni then 1 else 0 end
           )::real as relevancia
    from public.clientes c, consulta k
    where c.deleted_at is null
      and (public.vector_cliente(c.nombre, c.documento_identidad, c.email) @@ k.tsq
           or extensions.word_similarity(k.texto, public.sin_tildes(c.nombre)) >= 0.5
           or (length(k.dni) >= 5 and c.documento_identidad = k.dni))

    union all
    select 'expediente', e.id, e.numero || ' · ' || e.titulo,
           coalesce(cl.nombre, '') || coalesce(' · ' || e.numero_autos, ''),
           greatest(
             ts_rank(public.vector_expediente(e.numero, e.titulo, e.materia, e.numero_autos, e.organo_judicial), k.tsq),
             extensions.word_similarity(k.texto, public.sin_tildes(e.titulo)),
             case when e.numero = btrim(q) then 1 else 0 end
           )::real
    from public.expedientes e
    join public.clientes cl on cl.id = e.cliente_id
    cross join consulta k
    where e.deleted_at is null
      and (public.vector_expediente(e.numero, e.titulo, e.materia, e.numero_autos, e.organo_judicial) @@ k.tsq
           or extensions.word_similarity(k.texto, public.sin_tildes(e.titulo)) >= 0.5
           or e.numero = btrim(q))

    union all
    select 'documento', d.id, d.nombre,
           coalesce(ex.numero || ' · ' || ex.titulo, cl.nombre, ''),
           greatest(
             ts_rank(public.vector_documento(d.nombre, d.texto_extraido), k.tsq),
             extensions.word_similarity(k.texto, public.sin_tildes(d.nombre))
           )::real
    from public.documentos d
    join public.clientes cl on cl.id = d.cliente_id
    left join public.expedientes ex on ex.id = d.expediente_id
    cross join consulta k
    where d.deleted_at is null
      -- Un documento de un expediente que el usuario no ve (p. ej. confidencial) no aparece.
      and (d.expediente_id is null or ex.id is not null)
      and (public.vector_documento(d.nombre, d.texto_extraido) @@ k.tsq
           or extensions.word_similarity(k.texto, public.sin_tildes(d.nombre)) >= 0.5)
  )
  select * from resultados
  order by relevancia desc, titulo
  limit least(greatest(coalesce(limite, 20), 1), 50);
$$;

revoke execute on function public.buscar(text, int) from public, anon;
grant execute on function public.buscar(text, int) to authenticated;
