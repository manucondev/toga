-- Tarea 10 · Almacenamiento de documentos (CA-1.6, CA-1.7, CA-9.2).
-- Bucket privado: nada se sirve sin una URL firmada de corta duración, y para firmarla hace falta poder leer
-- el objeto según estas políticas. Ruta de cada archivo: <despacho_id>/<documento_id>/<archivo>.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg', 'image/png', 'image/heic', 'image/heif'
])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ¿Puede el usuario ver el documento al que pertenece este objeto? security invoker: hereda la RLS de
-- `documentos` (despacho, borrado lógico y confidencialidad del expediente).
create function public.objeto_documento_visible(p_nombre text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.documentos d
    where d.ruta = p_nombre or d.ruta_vista_previa = p_nombre
  );
$$;

-- Leer (descargar o firmar una URL): si se ve el documento, o si es un archivo que el propio usuario acaba de
-- subir en su despacho y el servidor aún está comprobando (todavía no hay fila en documentos).
create policy documentos_objetos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'documentos'
    and (
      public.objeto_documento_visible(name)
      or (owner_id = auth.uid()::text and (storage.foldername(name))[1] = public.auth_despacho_id()::text)
    )
  );

-- Subir: socio y abogado, solo dentro de la carpeta de su despacho.
create policy documentos_objetos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documentos'
    and (storage.foldername(name))[1] = public.auth_despacho_id()::text
    and public.auth_puede_editar()
  );

-- Borrar: solo un archivo propio que aún no está registrado como documento (subida rechazada o a medias).
-- Lo registrado no se borra nunca desde la app: el borrado de documentos es lógico.
create policy documentos_objetos_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'documentos'
    and owner_id = auth.uid()::text
    and (storage.foldername(name))[1] = public.auth_despacho_id()::text
    and not exists (select 1 from public.documentos d where d.ruta = name or d.ruta_vista_previa = name)
  );
