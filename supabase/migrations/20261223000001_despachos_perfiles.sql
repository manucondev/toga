-- Tarea 2 · Despachos, perfiles y RLS por despacho (CA-0.1, CA-0.3).
-- Toda tabla de dominio lleva id, despacho_id, created_at, created_by, updated_at y deleted_at (spec §5).
-- `despachos` no lleva despacho_id: su propio id es el despacho.

create table public.despachos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  ciudad text not null,
  comunidad_autonoma text not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  despacho_id uuid not null references public.despachos (id),
  nombre text not null,
  rol text not null check (rol in ('socio', 'abogado', 'becario')),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index perfiles_despacho_idx on public.perfiles (despacho_id);

-- updated_at automático, reutilizable por todas las tablas.
create function public.tocar_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger despachos_updated_at before update on public.despachos
  for each row execute function public.tocar_updated_at();
create trigger perfiles_updated_at before update on public.perfiles
  for each row execute function public.tocar_updated_at();

-- auth_despacho_id() y auth_rol(): despacho y rol del usuario de la sesión.
-- SECURITY DEFINER justificado: las políticas de `perfiles` las usan, y con security invoker leer `perfiles`
-- desde su propia política entraría en recursión. Solo devuelven datos de la fila del propio usuario
-- (id = auth.uid()), nunca de otros; search_path fijado para que no se puedan secuestrar.
-- Test de permisos: supabase/tests/rls_despacho.test.sql.
create function public.auth_despacho_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.despacho_id from public.perfiles p where p.id = auth.uid() and p.deleted_at is null;
$$;

create function public.auth_rol() returns text
language sql stable security definer set search_path = '' as $$
  select p.rol from public.perfiles p where p.id = auth.uid() and p.deleted_at is null;
$$;

revoke execute on function public.auth_despacho_id() from public, anon;
revoke execute on function public.auth_rol() from public, anon;
grant execute on function public.auth_despacho_id() to authenticated;
grant execute on function public.auth_rol() to authenticated;

alter table public.despachos enable row level security;
alter table public.perfiles enable row level security;

create policy despachos_select on public.despachos for select to authenticated
  using (id = public.auth_despacho_id() and deleted_at is null);

create policy perfiles_select on public.perfiles for select to authenticated
  using (despacho_id = public.auth_despacho_id() and deleted_at is null);
