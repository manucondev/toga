-- Tarea 12 · Conflicto de intereses (CA-1.13, CA-1.14).
-- Al crear un cliente o añadir una parte se busca a la persona por DNI exacto (normalizado) o por nombre
-- similar (trigramas, sin tildes) entre los clientes y las partes de todos los expedientes del despacho.
-- security invoker: la RLS limita la búsqueda al despacho del usuario. Avisa; no bloquea (eso lo decide la app).

create function public.buscar_conflictos(p_nombre text, p_documento text, p_expediente uuid default null)
returns table (
  origen text,            -- 'cliente' | 'parte'
  id uuid,                -- id del cliente o de la parte
  nombre text,
  documento_identidad text,
  rol text,               -- rol de la parte (null para un cliente)
  expediente_id uuid,
  expediente_numero text,
  expediente_titulo text,
  cliente_id uuid,        -- el cliente coincidente, o el cliente del expediente donde figura la parte
  coincidencia text       -- 'dni' | 'nombre'
)
language sql stable security invoker set search_path = '' as $$
  with buscado as (
    select public.sin_tildes(btrim(coalesce(p_nombre, ''))) as nombre,
           nullif(public.normalizar_documento_identidad(p_documento), '') as dni
  )
  select 'cliente', c.id, c.nombre, c.documento_identidad, null::text, null::uuid, null::text, null::text, c.id,
         case when c.documento_identidad = b.dni then 'dni' else 'nombre' end
  from public.clientes c, buscado b
  where c.deleted_at is null
    and ((b.dni is not null and c.documento_identidad = b.dni)
         or (length(b.nombre) >= 4 and extensions.similarity(public.sin_tildes(c.nombre), b.nombre) >= 0.6))

  union all
  select 'parte', p.id, p.nombre, p.documento_identidad, p.rol, e.id, e.numero, e.titulo, e.cliente_id,
         case when p.documento_identidad = b.dni then 'dni' else 'nombre' end
  from public.partes p
  join public.expedientes e on e.id = p.expediente_id and e.deleted_at is null
  cross join buscado b
  where p.deleted_at is null
    and (p_expediente is null or p.expediente_id <> p_expediente)
    and ((b.dni is not null and p.documento_identidad = b.dni)
         or (length(b.nombre) >= 4 and extensions.similarity(public.sin_tildes(p.nombre), b.nombre) >= 0.6));
$$;

revoke execute on function public.buscar_conflictos(text, text, uuid) from public, anon;
grant execute on function public.buscar_conflictos(text, text, uuid) to authenticated;
