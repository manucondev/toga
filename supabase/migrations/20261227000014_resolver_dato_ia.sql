-- Capa 2 · Tarea 6 · Revisión de la propuesta de la IA (CA-2.5, CA-2.8).
-- Marca un dato de documentos.extraccion como aceptado o descartado (o lo desmarca, con p_decision null, si
-- al aplicarlo a su ficha algo falla). Es atómico: dos clics a la vez en datos distintos no se pisan la
-- revisión, y el mismo dato no se resuelve dos veces. Con todos los datos pendientes resueltos, el documento
-- pasa a `revisado`; si se desmarca, vuelve a `leido`.
--
-- SECURITY INVOKER: la RLS de `documentos` decide. El becario no puede actualizar documentos, así que la función
-- no encuentra la fila y devuelve null (CA-0.3: el permiso lo impone la base de datos, no el botón).
-- Tests: tests/integracion/revision.integracion.test.ts.
create function public.resolver_dato_ia(p_documento uuid, p_clave text, p_decision text, p_pendientes text[])
returns text language plpgsql security invoker set search_path = '' as $$
declare
  v_estado text;
begin
  if p_decision is not null and p_decision not in ('aceptado', 'descartado') then
    raise exception 'Decisión no válida: %', p_decision using errcode = '22023';
  end if;
  if not (p_clave = any (p_pendientes)) then
    raise exception 'El dato % no está pendiente de revisión', p_clave using errcode = '22023';
  end if;

  if p_decision is null then
    update public.documentos d
       set extraccion = d.extraccion #- array['revision', p_clave],
           estado_lectura = 'leido'
     where d.id = p_documento and d.deleted_at is null
       and d.estado_lectura in ('leido', 'revisado')
       and d.extraccion -> 'revision' ? p_clave
    returning d.estado_lectura into v_estado;
    return v_estado;
  end if;

  update public.documentos d
     set extraccion = jsonb_set(d.extraccion, array['revision', p_clave], to_jsonb(p_decision)),
         estado_lectura = case
           when (select bool_and(c = p_clave or d.extraccion -> 'revision' ? c) from unnest(p_pendientes) c)
             then 'revisado' else 'leido' end
   where d.id = p_documento and d.deleted_at is null
     and d.estado_lectura = 'leido'
     and not (coalesce(d.extraccion -> 'revision', '{}'::jsonb) ? p_clave)
  returning d.estado_lectura into v_estado;
  return v_estado;
end $$;

revoke execute on function public.resolver_dato_ia(uuid, text, text, text[]) from public, anon;
grant execute on function public.resolver_dato_ia(uuid, text, text, text[]) to authenticated;
