-- CA-9.2 · El archivo de un documento borrado (borrado lógico) no se firma ni se borra, tampoco por quien lo
-- subió. Las cláusulas de "subida a medias" de las políticas de storage miraban `documentos` con la RLS del
-- usuario, que oculta las filas borradas: un documento borrado parecía no registrado, y su autor podía seguir
-- firmando URLs del archivo o borrarlo físicamente. Tests: tests/integracion/almacenamiento.integracion.test.ts.

-- ¿Hay alguna fila de documentos, borrada o no, para este objeto?
-- SECURITY DEFINER justificado: tiene que ver también las filas borradas, que la RLS oculta. Solo devuelve un
-- booleano para una ruta que el usuario ya conoce, y las políticas que lo usan exigen además que el objeto
-- esté en la carpeta de su despacho y sea suyo.
create function public.objeto_registrado(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.documentos d
    where d.ruta = p_nombre or d.ruta_vista_previa = p_nombre
  );
$$;
revoke execute on function public.objeto_registrado(text) from public, anon;
grant execute on function public.objeto_registrado(text) to authenticated;

drop policy documentos_objetos_select on storage.objects;
create policy documentos_objetos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'documentos'
    and (
      public.objeto_documento_visible(name)
      or (owner_id = auth.uid()::text
          and (storage.foldername(name))[1] = public.auth_despacho_id()::text
          and not public.objeto_registrado(name))
    )
  );

drop policy documentos_objetos_delete on storage.objects;
create policy documentos_objetos_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'documentos'
    and owner_id = auth.uid()::text
    and (storage.foldername(name))[1] = public.auth_despacho_id()::text
    and not public.objeto_registrado(name)
  );
