-- Capa 2 · Tarea 1 · Registro de IA (spec §5, CA-2.10, CA-7.6) y motivo del error de lectura.
-- Cada llamada a un modelo (cada intento) deja una fila. Es un registro de auditoría: los usuarios lo leen y
-- añaden filas con su propia sesión, pero nadie, ni siquiera un socio, lo edita ni lo borra.
-- Tests: supabase/tests/registro_ia.test.sql.

create table public.registro_ia (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  usuario_id uuid not null references public.perfiles (id),
  expediente_id uuid references public.expedientes (id),
  documento_id uuid references public.documentos (id),
  funcion text not null check (funcion in ('lectura', 'asistente', 'importacion', 'mcp')),
  modelo text not null,
  tokens_entrada integer not null default 0 check (tokens_entrada >= 0),
  tokens_salida integer not null default 0 check (tokens_salida >= 0),
  coste_estimado numeric(12, 6) not null default 0 check (coste_estimado >= 0),
  herramientas jsonb not null default '[]'::jsonb,
  seudonimizado boolean not null,
  resultado text not null check (resultado in ('ok', 'error', 'rechazado')),
  detalle text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index registro_ia_despacho_idx on public.registro_ia (despacho_id, created_at desc);
create index registro_ia_documento_idx on public.registro_ia (documento_id);

create trigger registro_ia_autoria before insert on public.registro_ia
  for each row execute function public.fijar_autoria();

alter table public.registro_ia enable row level security;
revoke update, delete, truncate on public.registro_ia from anon, authenticated;

create policy registro_ia_select on public.registro_ia for select to authenticated
  using (despacho_id = public.auth_despacho_id()
         and (expediente_id is null or public.expediente_visible(expediente_id)));
create policy registro_ia_insert on public.registro_ia for insert to authenticated
  with check (despacho_id = public.auth_despacho_id() and usuario_id = auth.uid()
              and (expediente_id is null or public.expediente_visible(expediente_id)));

-- Motivo legible cuando estado_lectura = 'error' (CA-2.11: «la foto HEIC no tiene copia JPEG», etc.).
alter table public.documentos add column error_lectura text;
