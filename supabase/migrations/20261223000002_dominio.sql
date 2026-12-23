-- Tarea 3 · Tablas de dominio y permisos por rol (CA-0.2, CA-0.3; tabla de permisos de la spec §4).
-- Reglas comunes:
--   · ver: cualquier rol de su despacho, salvo lo confidencial, que el becario no ve;
--   · crear y editar: socio y abogado (el becario solo anota en la bitácora de lo que ve);
--   · borrar: solo lógico (update de deleted_at); el DELETE físico está revocado para los clientes de la API;
--   · las filas con deleted_at no salen en los select normales.

create function public.auth_puede_editar() returns boolean
language sql stable security invoker set search_path = '' as $$
  select coalesce(public.auth_rol() in ('socio', 'abogado'), false);
$$;

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  tipo text not null check (tipo in ('fisica', 'juridica')),
  nombre text not null check (length(trim(nombre)) > 0),
  documento_identidad text,
  email text,
  telefono text,
  direccion text,
  notas text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index clientes_despacho_idx on public.clientes (despacho_id);

create table public.expedientes (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  numero text,
  cliente_id uuid not null references public.clientes (id),
  titulo text not null check (length(trim(titulo)) > 0),
  materia text not null,
  jurisdiccion text not null check (jurisdiccion in ('civil', 'penal', 'social', 'contencioso', 'administrativo')),
  organo_judicial text,
  numero_autos text,
  estado text not null default 'abierto' check (estado in ('abierto', 'en_tramite', 'suspendido', 'cerrado')),
  responsable_id uuid references public.perfiles (id),
  confidencial boolean not null default false,
  memoria text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (despacho_id, numero)
);
create index expedientes_cliente_idx on public.expedientes (cliente_id);

create table public.partes (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  expediente_id uuid not null references public.expedientes (id),
  rol text not null check (rol in ('contrario', 'procurador_contrario', 'perito', 'testigo', 'otro')),
  nombre text not null check (length(trim(nombre)) > 0),
  documento_identidad text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index partes_expediente_idx on public.partes (expediente_id);

-- Un documento pertenece siempre a un cliente y, opcionalmente, a uno de sus expedientes.
create table public.documentos (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  cliente_id uuid not null references public.clientes (id),
  expediente_id uuid references public.expedientes (id),
  nombre text not null,
  mime text not null,
  tamano bigint not null check (tamano >= 0),
  ruta text not null,
  ruta_vista_previa text,
  texto_extraido text,
  tipo_documental text,
  estado_lectura text not null default 'pendiente'
    check (estado_lectura in ('pendiente', 'leyendo', 'leido', 'error', 'revisado')),
  extraccion jsonb,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index documentos_cliente_idx on public.documentos (cliente_id);
create index documentos_expediente_idx on public.documentos (expediente_id);

create table public.actuaciones (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  expediente_id uuid not null references public.expedientes (id),
  fecha timestamptz not null default now(),
  tipo text not null check (tipo in ('nota', 'llamada', 'reunion', 'escrito', 'sistema')),
  texto text not null check (length(trim(texto)) > 0),
  autor_id uuid default auth.uid() references public.perfiles (id),
  origen text not null default 'usuario' check (origen in ('usuario', 'ia_confirmada')),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index actuaciones_expediente_idx on public.actuaciones (expediente_id, fecha desc);

create trigger clientes_updated_at before update on public.clientes for each row execute function public.tocar_updated_at();
create trigger expedientes_updated_at before update on public.expedientes for each row execute function public.tocar_updated_at();
create trigger partes_updated_at before update on public.partes for each row execute function public.tocar_updated_at();
create trigger documentos_updated_at before update on public.documentos for each row execute function public.tocar_updated_at();
create trigger actuaciones_updated_at before update on public.actuaciones for each row execute function public.tocar_updated_at();

-- ¿Puede el usuario ver este expediente? security invoker: hereda la RLS de `expedientes`
-- (despacho, borrado lógico y confidencialidad), así las tablas hijas no repiten la regla.
create function public.expediente_visible(p_expediente uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.expedientes e where e.id = p_expediente);
$$;

alter table public.clientes enable row level security;
alter table public.expedientes enable row level security;
alter table public.partes enable row level security;
alter table public.documentos enable row level security;
alter table public.actuaciones enable row level security;

revoke delete on public.despachos, public.perfiles, public.clientes, public.expedientes, public.partes,
  public.documentos, public.actuaciones from anon, authenticated;

-- clientes
create policy clientes_select on public.clientes for select to authenticated
  using (despacho_id = public.auth_despacho_id() and deleted_at is null);
create policy clientes_insert on public.clientes for insert to authenticated
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar());
create policy clientes_update on public.clientes for update to authenticated
  using (despacho_id = public.auth_despacho_id() and public.auth_puede_editar())
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar());

-- expedientes
create policy expedientes_select on public.expedientes for select to authenticated
  using (despacho_id = public.auth_despacho_id() and deleted_at is null
         and (not confidencial or public.auth_rol() in ('socio', 'abogado')));
create policy expedientes_insert on public.expedientes for insert to authenticated
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar());
create policy expedientes_update on public.expedientes for update to authenticated
  using (despacho_id = public.auth_despacho_id() and public.auth_puede_editar())
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar());

-- partes
create policy partes_select on public.partes for select to authenticated
  using (despacho_id = public.auth_despacho_id() and deleted_at is null and public.expediente_visible(expediente_id));
create policy partes_insert on public.partes for insert to authenticated
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar());
create policy partes_update on public.partes for update to authenticated
  using (despacho_id = public.auth_despacho_id() and public.auth_puede_editar())
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar());

-- documentos
create policy documentos_select on public.documentos for select to authenticated
  using (despacho_id = public.auth_despacho_id() and deleted_at is null
         and (expediente_id is null or public.expediente_visible(expediente_id)));
create policy documentos_insert on public.documentos for insert to authenticated
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar());
create policy documentos_update on public.documentos for update to authenticated
  using (despacho_id = public.auth_despacho_id() and public.auth_puede_editar())
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar());

-- actuaciones (bitácora): cualquier rol anota en los expedientes que ve; editar, solo socio y abogado.
create policy actuaciones_select on public.actuaciones for select to authenticated
  using (despacho_id = public.auth_despacho_id() and deleted_at is null and public.expediente_visible(expediente_id));
create policy actuaciones_insert on public.actuaciones for insert to authenticated
  with check (despacho_id = public.auth_despacho_id() and public.expediente_visible(expediente_id)
              and autor_id = auth.uid());
create policy actuaciones_update on public.actuaciones for update to authenticated
  using (despacho_id = public.auth_despacho_id() and public.auth_puede_editar())
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar());

-- perfiles: solo el socio gestiona los usuarios de su despacho.
create policy perfiles_insert on public.perfiles for insert to authenticated
  with check (despacho_id = public.auth_despacho_id() and public.auth_rol() = 'socio');
create policy perfiles_update on public.perfiles for update to authenticated
  using (despacho_id = public.auth_despacho_id() and public.auth_rol() = 'socio')
  with check (despacho_id = public.auth_despacho_id() and public.auth_rol() = 'socio');

-- borrar(tabla, id): borrado lógico (pone deleted_at).
-- SECURITY DEFINER justificado: Postgres exige que la fila actualizada siga visible según la política SELECT,
-- y esa política oculta las filas con deleted_at, así que un UPDATE normal nunca podría borrar. La función
-- reproduce a mano las mismas comprobaciones que las políticas de update: solo tablas de la lista blanca,
-- solo socio o abogado, solo filas de su despacho y no borradas. Tests: supabase/tests/rls_roles.test.sql.
create function public.borrar(p_tabla text, p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_filas int;
begin
  if p_tabla not in ('clientes', 'expedientes', 'partes', 'documentos', 'actuaciones') then
    raise exception 'No se puede borrar en la tabla %', p_tabla using errcode = '22023';
  end if;
  if not public.auth_puede_editar() then
    raise exception 'No tienes permiso para borrar' using errcode = '42501';
  end if;
  execute format('update public.%I set deleted_at = now() where id = $1 and despacho_id = $2 and deleted_at is null', p_tabla)
    using p_id, public.auth_despacho_id();
  get diagnostics v_filas = row_count;
  return v_filas = 1;
end $$;
revoke execute on function public.borrar(text, uuid) from public, anon;
grant execute on function public.borrar(text, uuid) to authenticated;
