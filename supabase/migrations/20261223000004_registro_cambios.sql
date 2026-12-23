-- Tarea 5 · Registro de cambios por triggers (CA-0.5).
-- Solo se añade: nadie (ningún rol de la API) puede crear, modificar ni borrar filas a mano.
-- Lleva las columnas comunes por convención (spec §5); updated_at y deleted_at nunca cambian.

create table public.registro_cambios (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null references public.despachos (id),
  tabla text not null,
  fila_id uuid not null,
  expediente_id uuid,
  operacion text not null check (operacion in ('INSERT', 'UPDATE', 'DELETE')),
  antes jsonb,
  despues jsonb,
  usuario_id uuid,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index registro_cambios_fila_idx on public.registro_cambios (tabla, fila_id, created_at);
create index registro_cambios_expediente_idx on public.registro_cambios (expediente_id, created_at desc);

alter table public.registro_cambios enable row level security;
revoke insert, update, delete, truncate on public.registro_cambios from anon, authenticated;

-- Se ve el registro del propio despacho; lo de un expediente, solo si se ve el expediente (confidenciales).
create policy registro_cambios_select on public.registro_cambios for select to authenticated
  using (despacho_id = public.auth_despacho_id()
         and (expediente_id is null or public.expediente_visible(expediente_id)));

-- SECURITY DEFINER justificado: los usuarios no tienen permiso de escritura sobre registro_cambios (así nadie
-- puede falsearlo), y el trigger tiene que escribir en él. Solo copia la fila que se está cambiando, con su
-- propio despacho_id, y se ejecuta después de que la RLS de la tabla de origen haya aceptado el cambio.
-- Tests: supabase/tests/registro_cambios.test.sql.
create function public.registrar_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_antes jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) - 'texto_extraido' - 'updated_at' end;
  v_despues jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) - 'texto_extraido' - 'updated_at' end;
  v_fila jsonb := coalesce(v_despues, v_antes);
  v_expediente uuid;
begin
  if tg_op = 'UPDATE' and v_antes = v_despues then
    return null; -- solo cambió el texto extraído o updated_at
  end if;
  v_expediente := case when tg_table_name = 'expedientes' then (v_fila->>'id')::uuid
                       else (v_fila->>'expediente_id')::uuid end;
  insert into public.registro_cambios (despacho_id, tabla, fila_id, expediente_id, operacion, antes, despues, usuario_id, created_by)
  values ((v_fila->>'despacho_id')::uuid, tg_table_name, (v_fila->>'id')::uuid, v_expediente, tg_op,
          v_antes, v_despues, auth.uid(), auth.uid());
  return null;
end $$;

create trigger clientes_registro after insert or update or delete on public.clientes
  for each row execute function public.registrar_cambio();
create trigger expedientes_registro after insert or update or delete on public.expedientes
  for each row execute function public.registrar_cambio();
create trigger partes_registro after insert or update or delete on public.partes
  for each row execute function public.registrar_cambio();
create trigger documentos_registro after insert or update or delete on public.documentos
  for each row execute function public.registrar_cambio();
