-- Capa 2 · Revisión de la propuesta de la IA, atómica (CA-2.5, CA-2.8, CA-2.9, CA-9.3). Sustituye a la
-- función de la migración 14, que solo marcaba el dato: aplicar a la ficha y anotar en la bitácora quedaban
-- fuera de la transacción, y la lista de datos pendientes la daba quien llamaba.
--
-- Ahora, en una sola transacción: marca el dato como aceptado o descartado; si se acepta, lo aplica a su ficha
-- (documento, expediente, cliente o parte nueva) y anota la actuación con origen `ia_confirmada` (y, si la hubo,
-- la decisión ante un posible conflicto de intereses). Si algo falla, no queda nada. Los datos pendientes los
-- calcula la base de datos a partir de la propuesta guardada (pendientes_ia), con las mismas reglas que
-- datosPendientes() en src/lib/ai/extraccion/revision.ts.
--
-- El valor (p_valor) y los textos llegan ya validados con Zod desde resolverDatoCon(); la base de datos impone
-- el resto: los checks de cada tabla y la RLS, porque es SECURITY INVOKER (el becario no puede actualizar
-- documentos: la función no encuentra la fila y devuelve null).
-- Tests: tests/integracion/revision.integracion.test.ts.

drop function public.resolver_dato_ia(uuid, text, text, text[]);

create function public.pendientes_ia(p_datos jsonb, p_con_expediente boolean)
returns text[] language sql immutable set search_path = '' as $$
  select array['tipo_documental']
    || case when p_con_expediente and coalesce(p_datos ->> 'organo', '') <> '' then array['organo'] else '{}'::text[] end
    || case when p_con_expediente and coalesce(p_datos ->> 'numero_autos', '') <> '' then array['numero_autos'] else '{}'::text[] end
    || case when exists (
              select 1 from jsonb_each(coalesce(p_datos -> 'cliente_detectado', '{}'::jsonb)) e
               where jsonb_typeof(e.value) <> 'null')
            then array['cliente_detectado'] else '{}'::text[] end
    || case when p_con_expediente then coalesce(
              (select array_agg('partes.' || (i - 1) order by i)
                 from generate_series(1, jsonb_array_length(coalesce(p_datos -> 'partes', '[]'::jsonb))) i),
              '{}'::text[])
            else '{}'::text[] end
$$;

create function public.resolver_dato_ia(
  p_documento uuid,
  p_clave text,
  p_decision text,
  p_valor jsonb default null,
  p_actuacion text default null,
  p_conflicto text default null
) returns text language plpgsql security invoker set search_path = '' as $$
declare
  v_estado text;
  v_expediente uuid;
  v_cliente uuid;
begin
  if p_decision is null or p_decision not in ('aceptado', 'descartado') then
    raise exception 'Decisión no válida: %', p_decision using errcode = '22023';
  end if;

  -- Marcar: solo un dato pendiente, aún sin resolver, de un documento leído y sin borrar.
  update public.documentos d
     set extraccion = jsonb_set(d.extraccion, '{revision}',
           coalesce(d.extraccion -> 'revision', '{}'::jsonb) || jsonb_build_object(p_clave, p_decision)),
         estado_lectura = case
           when (select bool_and(c = p_clave or coalesce(d.extraccion -> 'revision', '{}'::jsonb) ? c)
                   from unnest(public.pendientes_ia(d.extraccion -> 'datos', d.expediente_id is not null)) c)
             then 'revisado' else 'leido' end
   where d.id = p_documento and d.deleted_at is null
     and d.estado_lectura = 'leido'
     and p_clave = any (public.pendientes_ia(d.extraccion -> 'datos', d.expediente_id is not null))
     and not (coalesce(d.extraccion -> 'revision', '{}'::jsonb) ? p_clave)
  returning d.estado_lectura, d.expediente_id, d.cliente_id into v_estado, v_expediente, v_cliente;

  if v_estado is null or p_decision = 'descartado' then
    return v_estado;
  end if;

  -- Aplicar a la ficha.
  if p_clave = 'tipo_documental' then
    update public.documentos set tipo_documental = p_valor #>> '{}' where id = p_documento;
  elsif p_clave in ('organo', 'numero_autos') then
    update public.expedientes
       set organo_judicial = case when p_clave = 'organo' then p_valor #>> '{}' else organo_judicial end,
           numero_autos = case when p_clave = 'numero_autos' then p_valor #>> '{}' else numero_autos end
     where id = v_expediente and deleted_at is null;
    if not found then
      raise exception 'No se ha podido actualizar el expediente' using errcode = '42501';
    end if;
  elsif p_clave = 'cliente_detectado' then
    update public.clientes
       set nombre = coalesce(p_valor ->> 'nombre', nombre),
           documento_identidad = coalesce(p_valor ->> 'documento', documento_identidad),
           email = coalesce(p_valor ->> 'email', email),
           telefono = coalesce(p_valor ->> 'telefono', telefono),
           direccion = coalesce(p_valor ->> 'direccion', direccion)
     where id = v_cliente and deleted_at is null;
    if not found then
      raise exception 'No se ha podido actualizar el cliente' using errcode = '42501';
    end if;
  else
    insert into public.partes (expediente_id, rol, nombre, documento_identidad)
    values (v_expediente, p_valor ->> 'rol', p_valor ->> 'nombre', p_valor ->> 'documento');
    if p_conflicto is not null then
      insert into public.actuaciones (expediente_id, tipo, texto) values (v_expediente, 'sistema', p_conflicto);
    end if;
  end if;

  -- Bitácora del expediente (sin expediente no hay bitácora). Texto obligatorio: si falta, no queda nada.
  if v_expediente is not null then
    insert into public.actuaciones (expediente_id, tipo, origen, texto)
    values (v_expediente, 'sistema', 'ia_confirmada', p_actuacion);
  end if;

  return v_estado;
end $$;

revoke execute on function public.pendientes_ia(jsonb, boolean) from public, anon;
grant execute on function public.pendientes_ia(jsonb, boolean) to authenticated;
revoke execute on function public.resolver_dato_ia(uuid, text, text, jsonb, text, text) from public, anon;
grant execute on function public.resolver_dato_ia(uuid, text, text, jsonb, text, text) to authenticated;
