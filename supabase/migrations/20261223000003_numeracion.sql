-- Tarea 4 · Numeración de expedientes (CA-0.6) y DNI/NIE/CIF normalizado (CA-0.7).

-- Misma regla que normalizarDocumentoIdentidad (src/lib/dni.ts): mayúsculas y solo letras y dígitos.
-- immutable: se usa en índices y en la búsqueda. Tabla de casos compartida: src/lib/dni.casos.ts.
create function public.normalizar_documento_identidad(valor text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select regexp_replace(upper(valor), '[^A-Z0-9]', '', 'g');
$$;

create function public.normalizar_documento_identidad_fila() returns trigger language plpgsql as $$
begin
  if new.documento_identidad is not null then
    new.documento_identidad := nullif(public.normalizar_documento_identidad(new.documento_identidad), '');
  end if;
  return new;
end $$;

create trigger clientes_normalizar_documento before insert or update of documento_identidad on public.clientes
  for each row execute function public.normalizar_documento_identidad_fila();
create trigger partes_normalizar_documento before insert or update of documento_identidad on public.partes
  for each row execute function public.normalizar_documento_identidad_fila();

create index clientes_documento_idx on public.clientes (despacho_id, documento_identidad);
create index partes_documento_idx on public.partes (despacho_id, documento_identidad);

-- Contador por despacho y año. Sin secuencias: dejan huecos. El upsert bloquea la fila del contador hasta
-- el final de la transacción, así que dos altas simultáneas se ordenan, y si una se deshace, su número
-- se deshace con ella.
create table public.contadores_expediente (
  despacho_id uuid not null references public.despachos (id),
  anio int not null,
  ultimo int not null,
  primary key (despacho_id, anio)
);
alter table public.contadores_expediente enable row level security;
revoke all on public.contadores_expediente from anon, authenticated;

-- SECURITY DEFINER justificado: los usuarios no tienen ningún permiso sobre contadores_expediente (nadie debe
-- poder tocar el contador a mano); el trigger solo incrementa el contador del despacho de la fila nueva, y la
-- política de insert de `expedientes` se comprueba después del trigger: si el despacho no es el del usuario,
-- la inserción falla y el incremento se deshace con ella. Tests: supabase/tests/numeracion.test.sql y
-- tests/integracion/numeracion.integracion.test.ts.
create function public.asignar_numero_expediente() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_anio int := extract(year from (coalesce(new.created_at, now()) at time zone 'Europe/Madrid'))::int;
  v_ultimo int;
begin
  insert into public.contadores_expediente as c (despacho_id, anio, ultimo)
  values (new.despacho_id, v_anio, 1)
  on conflict (despacho_id, anio) do update set ultimo = c.ultimo + 1
  returning ultimo into v_ultimo;
  new.numero := v_anio || '/' || lpad(v_ultimo::text, 4, '0');
  return new;
end $$;

create trigger expedientes_numero before insert on public.expedientes
  for each row execute function public.asignar_numero_expediente();

-- El número no se cambia después de asignado.
create function public.proteger_numero_expediente() returns trigger language plpgsql as $$
begin
  new.numero := old.numero;
  return new;
end $$;
create trigger expedientes_numero_fijo before update of numero on public.expedientes
  for each row execute function public.proteger_numero_expediente();

alter table public.expedientes alter column numero set not null;
