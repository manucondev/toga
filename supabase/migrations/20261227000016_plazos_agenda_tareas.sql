-- Capa 3 · Festivos, plazos, eventos (agenda) y tareas (CA-3.1 a CA-3.9). Mismos patrones que el resto del
-- esquema: despacho_id con RLS, borrado lógico, autoría y updated_at por trigger, registro de cambios (CA-0.5),
-- claves foráneas compuestas para no apuntar a otro despacho (CA-0.1).
-- Permisos (spec §4): plazos y agenda los crean y editan socio y abogado; tareas, cualquier rol (el becario
-- puede crear tareas), y quien es responsable de una tarea puede cambiar su estado.
-- Tests: supabase/tests/plazos_agenda_tareas.test.sql.

-- Festivos: datos públicos (BOE y BOJA), comunes a todos los despachos; solo lectura para la app.
create table public.festivos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  ambito text not null check (ambito in ('nacional', 'autonomico', 'local')),
  comunidad text,
  municipio text,
  descripcion text not null,
  fuente text not null,
  created_at timestamptz not null default now(),
  unique nulls not distinct (fecha, ambito, comunidad, municipio)
);
alter table public.festivos enable row level security;
create policy festivos_select on public.festivos for select to authenticated using (true);
revoke insert, update, delete, truncate on public.festivos from anon, authenticated;

alter table public.documentos add constraint documentos_id_despacho_key unique (id, despacho_id);

create table public.plazos (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  expediente_id uuid not null,
  documento_id uuid,
  descripcion text not null check (length(trim(descripcion)) > 0),
  jurisdiccion text not null check (jurisdiccion in ('civil', 'penal', 'social', 'contencioso', 'administrativo')),
  variante text check (variante in ('urgente', 'instruccion', 'derechos_fundamentales', 'agosto_habil')),
  fecha_inicio date not null,
  duracion int not null check (duracion > 0 and duracion <= 3650),
  unidad text not null check (unidad in ('dias', 'meses', 'anios')),
  vencimiento date not null,
  explicacion jsonb not null,
  estado text not null default 'confirmado' check (estado in ('confirmado', 'cumplido')),
  origen text not null default 'usuario' check (origen in ('usuario', 'ia_confirmada')),
  responsable_id uuid,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (expediente_id, despacho_id) references public.expedientes (id, despacho_id),
  foreign key (documento_id, despacho_id) references public.documentos (id, despacho_id),
  foreign key (responsable_id, despacho_id) references public.perfiles (id, despacho_id)
);
create index plazos_vencimiento_idx on public.plazos (despacho_id, vencimiento) where deleted_at is null;
create index plazos_expediente_idx on public.plazos (expediente_id);

create table public.eventos (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  expediente_id uuid,
  tipo text not null check (tipo in ('senalamiento', 'cita')),
  titulo text not null check (length(trim(titulo)) > 0),
  inicio timestamptz not null,
  fin timestamptz check (fin is null or fin >= inicio),
  lugar text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (expediente_id, despacho_id) references public.expedientes (id, despacho_id)
);
create index eventos_inicio_idx on public.eventos (despacho_id, inicio) where deleted_at is null;

create table public.tareas (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  expediente_id uuid,
  titulo text not null check (length(trim(titulo)) > 0),
  responsable_id uuid not null,
  prioridad text not null default 'media' check (prioridad in ('baja', 'media', 'alta')),
  fecha_limite date,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'hecha')),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (expediente_id, despacho_id) references public.expedientes (id, despacho_id),
  foreign key (responsable_id, despacho_id) references public.perfiles (id, despacho_id)
);
create index tareas_responsable_idx on public.tareas (responsable_id, estado) where deleted_at is null;

-- updated_at, autoría y registro de cambios.
create trigger plazos_updated_at before update on public.plazos for each row execute function public.tocar_updated_at();
create trigger eventos_updated_at before update on public.eventos for each row execute function public.tocar_updated_at();
create trigger tareas_updated_at before update on public.tareas for each row execute function public.tocar_updated_at();
create trigger plazos_autoria before insert or update on public.plazos for each row execute function public.fijar_autoria();
create trigger eventos_autoria before insert or update on public.eventos for each row execute function public.fijar_autoria();
create trigger tareas_autoria before insert or update on public.tareas for each row execute function public.fijar_autoria();
create trigger plazos_registro after insert or update or delete on public.plazos for each row execute function public.registrar_cambio();
create trigger eventos_registro after insert or update or delete on public.eventos for each row execute function public.registrar_cambio();
create trigger tareas_registro after insert or update or delete on public.tareas for each row execute function public.registrar_cambio();

-- RLS.
alter table public.plazos enable row level security;
alter table public.eventos enable row level security;
alter table public.tareas enable row level security;
revoke delete, truncate on public.plazos, public.eventos, public.tareas from anon, authenticated;

create policy plazos_select on public.plazos for select to authenticated
  using (despacho_id = public.auth_despacho_id() and deleted_at is null and public.expediente_visible(expediente_id));
create policy plazos_insert on public.plazos for insert to authenticated
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar() and public.expediente_visible(expediente_id));
create policy plazos_update on public.plazos for update to authenticated
  using (despacho_id = public.auth_despacho_id() and public.auth_puede_editar() and public.expediente_visible(expediente_id))
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar() and public.expediente_visible(expediente_id));

create policy eventos_select on public.eventos for select to authenticated
  using (despacho_id = public.auth_despacho_id() and deleted_at is null
         and (expediente_id is null or public.expediente_visible(expediente_id)));
create policy eventos_insert on public.eventos for insert to authenticated
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar()
              and (expediente_id is null or public.expediente_visible(expediente_id)));
create policy eventos_update on public.eventos for update to authenticated
  using (despacho_id = public.auth_despacho_id() and public.auth_puede_editar()
         and (expediente_id is null or public.expediente_visible(expediente_id)))
  with check (despacho_id = public.auth_despacho_id() and public.auth_puede_editar()
              and (expediente_id is null or public.expediente_visible(expediente_id)));

create policy tareas_select on public.tareas for select to authenticated
  using (despacho_id = public.auth_despacho_id() and deleted_at is null
         and (expediente_id is null or public.expediente_visible(expediente_id)));
create policy tareas_insert on public.tareas for insert to authenticated
  with check (despacho_id = public.auth_despacho_id()
              and (expediente_id is null or public.expediente_visible(expediente_id)));
create policy tareas_update on public.tareas for update to authenticated
  using (despacho_id = public.auth_despacho_id() and (public.auth_puede_editar() or responsable_id = auth.uid())
         and (expediente_id is null or public.expediente_visible(expediente_id)))
  with check (despacho_id = public.auth_despacho_id() and (public.auth_puede_editar() or responsable_id = auth.uid())
              and (expediente_id is null or public.expediente_visible(expediente_id)));

-- Quien solo es responsable (el becario) cambia el estado de su tarea y nada más: ni el título, ni el
-- expediente, ni el responsable, ni la borra. Socio y abogado editan todo (spec §4).
create function public.tareas_solo_estado() returns trigger language plpgsql set search_path = '' as $$
begin
  if public.auth_puede_editar() or auth.uid() is null then
    return new;
  end if;
  if (to_jsonb(new) - 'estado' - 'updated_at' - 'updated_by') is distinct from (to_jsonb(old) - 'estado' - 'updated_at' - 'updated_by') then
    raise exception 'Solo puedes cambiar el estado de tus tareas' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger tareas_solo_estado before update on public.tareas for each row execute function public.tareas_solo_estado();
