-- Capa 4 · Asistente: conversaciones y propuestas (CA-4.1, CA-4.3, CA-4.8, CA-4.9).
-- Una conversación es de quien la abrió: nadie más la lee (lleva el mapa de fichas, con datos reales).
-- Una propuesta la crea una herramienta del asistente con la sesión del usuario; solo cambia de estado una vez
-- (pendiente → confirmada o descartada) y lo propuesto se crea aparte, con la sesión del usuario (RLS).
-- Tests: supabase/tests/asistente.test.sql.

create table public.conversaciones_ia (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  usuario_id uuid not null default auth.uid(),
  expediente_id uuid,
  titulo text not null default 'Conversación' check (length(titulo) <= 200),
  mensajes jsonb not null default '[]',
  mapa jsonb not null default '{"fichas": {}, "codigos": {}}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (usuario_id, despacho_id) references public.perfiles (id, despacho_id),
  foreign key (expediente_id, despacho_id) references public.expedientes (id, despacho_id)
);
create index conversaciones_ia_usuario_idx on public.conversaciones_ia (usuario_id, updated_at desc);
create unique index conversaciones_ia_id_usuario_key on public.conversaciones_ia (id, usuario_id);
create trigger conversaciones_ia_updated_at before update on public.conversaciones_ia for each row execute function public.tocar_updated_at();

alter table public.conversaciones_ia enable row level security;
revoke delete, truncate on public.conversaciones_ia from anon, authenticated;
create policy conversaciones_ia_select on public.conversaciones_ia for select to authenticated
  using (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id());
create policy conversaciones_ia_insert on public.conversaciones_ia for insert to authenticated
  with check (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id()
              and (expediente_id is null or public.expediente_visible(expediente_id)));
create policy conversaciones_ia_update on public.conversaciones_ia for update to authenticated
  using (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id())
  with check (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id()
              and (expediente_id is null or public.expediente_visible(expediente_id)));

create table public.propuestas_ia (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  conversacion_id uuid not null,
  usuario_id uuid not null default auth.uid(),
  expediente_id uuid,
  tipo text not null check (tipo in ('anotacion', 'plazo', 'tarea', 'borrador', 'memoria')),
  datos jsonb not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'confirmada', 'descartada')),
  resultado text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (conversacion_id, usuario_id) references public.conversaciones_ia (id, usuario_id),
  foreign key (expediente_id, despacho_id) references public.expedientes (id, despacho_id)
);
create index propuestas_ia_conversacion_idx on public.propuestas_ia (conversacion_id, created_at);
create trigger propuestas_ia_updated_at before update on public.propuestas_ia for each row execute function public.tocar_updated_at();
create trigger propuestas_ia_registro after insert or update on public.propuestas_ia for each row execute function public.registrar_cambio();

alter table public.propuestas_ia enable row level security;
revoke delete, truncate on public.propuestas_ia from anon, authenticated;
create policy propuestas_ia_select on public.propuestas_ia for select to authenticated
  using (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id());
create policy propuestas_ia_insert on public.propuestas_ia for insert to authenticated
  with check (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id() and estado = 'pendiente'
              and (expediente_id is null or public.expediente_visible(expediente_id)));
create policy propuestas_ia_update on public.propuestas_ia for update to authenticated
  using (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id())
  with check (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id());

-- Una propuesta solo cambia de estado (y su resultado), y solo desde «pendiente». Lo propuesto no se reescribe
-- después de que el modelo lo propusiera: lo que confirma el usuario es lo que vio. Confirmar es reclamar
-- (pendiente → confirmada sin resultado), crear lo propuesto y apuntar el resultado; si crear falla, la
-- reclamada sin resultado vuelve a pendiente.
create function public.propuestas_ia_solo_estado() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.estado <> 'pendiente'
     and not (old.estado = 'confirmada' and old.resultado is null and new.estado in ('pendiente', 'confirmada')) then
    raise exception 'La propuesta ya está resuelta' using errcode = '42501';
  end if;
  if (to_jsonb(new) - 'estado' - 'resultado' - 'updated_at') is distinct from (to_jsonb(old) - 'estado' - 'resultado' - 'updated_at') then
    raise exception 'Solo se puede confirmar o descartar una propuesta' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger propuestas_ia_solo_estado before update on public.propuestas_ia for each row execute function public.propuestas_ia_solo_estado();

-- «Actividad de la IA» es del socio (CA-4.10, CA-0.3: en la base de datos, no solo en la pantalla): el socio ve
-- todas las llamadas del despacho; los demás, solo las suyas (las necesitan para el límite diario, CA-4.11).
drop policy registro_ia_select on public.registro_ia;
create policy registro_ia_select on public.registro_ia for select to authenticated
  using (despacho_id = public.auth_despacho_id()
         and (usuario_id = auth.uid()
              or (public.auth_rol() = 'socio' and (expediente_id is null or public.expediente_visible(expediente_id)))));
