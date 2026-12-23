-- CA-0.1 · Integridad entre despachos: una fila solo puede apuntar a clientes, expedientes y perfiles de su
-- mismo despacho. Las políticas comprueban `despacho_id` de la fila, pero no el de lo que referencia; con
-- claves foráneas compuestas (id, despacho_id) la base de datos lo impone para cualquier rol, incluido el
-- servidor con service_role. Cada clave compuesta sustituye a la simple y conserva su nombre, para que
-- PostgREST siga teniendo una sola relación entre cada par de tablas (y los `!pista` del código sigan valiendo).
-- Tests: supabase/tests/integridad_despacho.test.sql.

alter table public.perfiles add constraint perfiles_id_despacho_key unique (id, despacho_id);
alter table public.clientes add constraint clientes_id_despacho_key unique (id, despacho_id);
alter table public.expedientes add constraint expedientes_id_despacho_key unique (id, despacho_id);

alter table public.expedientes
  drop constraint expedientes_cliente_id_fkey,
  add constraint expedientes_cliente_id_fkey
    foreign key (cliente_id, despacho_id) references public.clientes (id, despacho_id),
  drop constraint expedientes_responsable_id_fkey,
  add constraint expedientes_responsable_id_fkey
    foreign key (responsable_id, despacho_id) references public.perfiles (id, despacho_id);

alter table public.partes
  drop constraint partes_expediente_id_fkey,
  add constraint partes_expediente_id_fkey
    foreign key (expediente_id, despacho_id) references public.expedientes (id, despacho_id);

alter table public.documentos
  drop constraint documentos_cliente_id_fkey,
  add constraint documentos_cliente_id_fkey
    foreign key (cliente_id, despacho_id) references public.clientes (id, despacho_id),
  drop constraint documentos_expediente_id_fkey,
  add constraint documentos_expediente_id_fkey
    foreign key (expediente_id, despacho_id) references public.expedientes (id, despacho_id);

alter table public.actuaciones
  drop constraint actuaciones_expediente_id_fkey,
  add constraint actuaciones_expediente_id_fkey
    foreign key (expediente_id, despacho_id) references public.expedientes (id, despacho_id),
  drop constraint actuaciones_autor_id_fkey,
  add constraint actuaciones_autor_id_fkey
    foreign key (autor_id, despacho_id) references public.perfiles (id, despacho_id);
