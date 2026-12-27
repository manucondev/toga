-- Capa 5 · Importación desde otro programa (CA-5.1 a CA-5.5) y tokens del servidor MCP (CA-5.8).
-- Tests: supabase/tests/importacion.test.sql (importación y tokens).

-- ─── Importaciones ────────────────────────────────────────────────────────────────────────────────────────────
-- Una importación es de quien la sube (socio o abogado). `archivo` y `muestra` guardan el original mientras se
-- revisa y se vacían al importar o descartar (llevan datos personales). `filas` son las filas ya normalizadas por el script de
-- Python. Sin registro_cambios: copiaría el archivo entero; el resultado queda en `resultado`.
create table public.importaciones (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  usuario_id uuid not null default auth.uid(),
  nombre_archivo text not null check (length(nombre_archivo) between 1 and 200),
  archivo text,
  cabeceras jsonb not null default '[]',
  muestra jsonb not null default '[]',
  mapeo jsonb not null default '{}',
  filas jsonb not null default '[]',
  estado text not null default 'subida' check (estado in ('subida', 'revisada', 'importada', 'descartada')),
  resultado jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (usuario_id, despacho_id) references public.perfiles (id, despacho_id)
);
create trigger importaciones_updated_at before update on public.importaciones for each row execute function public.tocar_updated_at();

alter table public.importaciones enable row level security;
revoke delete, truncate on public.importaciones from anon, authenticated;
create policy importaciones_select on public.importaciones for select to authenticated
  using (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id());
create policy importaciones_insert on public.importaciones for insert to authenticated
  with check (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id() and public.auth_puede_editar() and estado = 'subida');
create policy importaciones_update on public.importaciones for update to authenticated
  using (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id() and public.auth_puede_editar() and estado in ('subida', 'revisada'))
  with check (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id());

-- Análisis de una importación (CA-5.3): agrupa las filas por cliente y detecta duplicados (mismo DNI normalizado
-- o nombre muy parecido, sin tildes, con trigramas) dentro del archivo y contra los clientes de Toga, y las
-- relaciones rotas (una fila que solo da un código de cliente que no aparece con datos en ninguna otra).
-- security invoker: solo compara con los clientes que el usuario puede ver (RLS).
-- Devuelve {grupos: [...], filas: [...], resumen: {...}}; cada fila: estado ok | error | sin_cliente.
create function public.importacion_analizar(p_id uuid) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_filas jsonb;
  f jsonb;
  c jsonb;
  g jsonb := '[]';
  salida jsonb := '[]';
  i int;
  encontrado int;
  v_nombre text;
  v_doc text;
  v_cod text;
  ex record;
  pasada int;
begin
  select filas into v_filas from public.importaciones where id = p_id;
  if not found then
    raise exception 'La importación no existe' using errcode = 'P0002';
  end if;

  -- Pasada 1: filas que traen datos del cliente (nombre o documento). Pasada 2: filas que solo dan su código.
  for pasada in 1..2 loop
    for f in select value from jsonb_array_elements(v_filas) order by (value ->> 'fila')::int loop
      c := f -> 'cliente';
      v_nombre := public.sin_tildes(btrim(coalesce(c ->> 'nombre', '')));
      v_doc := nullif(c ->> 'documento_identidad', '');
      v_cod := nullif(c ->> 'codigo', '');
      continue when (pasada = 1) <> (v_nombre <> '' or v_doc is not null);

      if jsonb_array_length(f -> 'errores') > 0 then
        salida := salida || jsonb_build_object('fila', f -> 'fila', 'estado', 'error', 'errores', f -> 'errores');
        continue;
      end if;

      encontrado := null;
      for i in 0 .. jsonb_array_length(g) - 1 loop
        if (v_doc is not null and g -> i ->> 'documento' = v_doc)
           or (v_cod is not null and g -> i -> 'codigos' ? v_cod)
           or (pasada = 1 and length(v_nombre) >= 4 and (v_doc is null or g -> i ->> 'documento' is null)
               and extensions.similarity(g -> i ->> 'nombre', v_nombre) >= 0.6) then
          encontrado := i;
          exit;
        end if;
      end loop;

      if encontrado is null and pasada = 2 then
        salida := salida || jsonb_build_object('fila', f -> 'fila', 'estado', 'sin_cliente', 'expediente', f -> 'expediente',
          'motivo', format('El cliente «%s» no aparece en el archivo con sus datos', coalesce(v_cod, '?')));
        continue;
      end if;

      if encontrado is null then
        select cl.id, cl.nombre into ex
        from public.clientes cl
        where cl.deleted_at is null
          and ((v_doc is not null and cl.documento_identidad = v_doc)
               or (length(v_nombre) >= 4 and (v_doc is null or cl.documento_identidad is null)
                   and extensions.similarity(public.sin_tildes(cl.nombre), v_nombre) >= 0.6))
        order by (cl.documento_identidad = v_doc) desc nulls last, extensions.similarity(public.sin_tildes(cl.nombre), v_nombre) desc
        limit 1;
        g := g || jsonb_build_object(
          'grupo', jsonb_array_length(g), 'fila', f -> 'fila', 'cliente', c, 'nombre', v_nombre, 'documento', v_doc,
          'codigos', case when v_cod is null then '[]'::jsonb else jsonb_build_array(v_cod) end,
          'existente_id', ex.id, 'existente_nombre', ex.nombre);
        salida := salida || jsonb_build_object('fila', f -> 'fila', 'estado', 'ok', 'grupo', jsonb_array_length(g) - 1,
          'expediente', f -> 'expediente',
          'duplicado', case when ex.id is not null then format('ya está en Toga como «%s»', ex.nombre) end);
      else
        if v_cod is not null and not (g -> encontrado -> 'codigos' ? v_cod) then
          g := jsonb_set(g, array[encontrado::text, 'codigos'], (g -> encontrado -> 'codigos') || to_jsonb(v_cod));
        end if;
        salida := salida || jsonb_build_object('fila', f -> 'fila', 'estado', 'ok', 'grupo', encontrado,
          'expediente', f -> 'expediente',
          'duplicado', case when pasada = 1 then format('es el mismo cliente que la fila %s', g -> encontrado ->> 'fila') end);
      end if;
    end loop;
  end loop;

  return jsonb_build_object(
    'grupos', g,
    'filas', (select coalesce(jsonb_agg(x order by (x ->> 'fila')::int), '[]') from jsonb_array_elements(salida) x),
    'resumen', jsonb_build_object(
      'filas', jsonb_array_length(v_filas),
      'clientes_nuevos', (select count(*) from jsonb_array_elements(g) x where x ->> 'existente_id' is null),
      'duplicados', (select count(*) from jsonb_array_elements(salida) x where x ->> 'duplicado' is not null),
      'expedientes', (select count(*) from jsonb_array_elements(salida) x where x ->> 'estado' = 'ok' and jsonb_typeof(x -> 'expediente') = 'object'),
      'sin_cliente', (select count(*) from jsonb_array_elements(salida) x where x ->> 'estado' = 'sin_cliente'),
      'errores', (select count(*) from jsonb_array_elements(salida) x where x ->> 'estado' = 'error')));
end $$;

-- Aplicar (CA-5.4): en una sola transacción, crea los clientes nuevos, fusiona los duplicados con el cliente que
-- ya existe (sin pisar sus datos) y crea los expedientes de las filas válidas. Si algo falla (RLS, un dato que
-- la base de datos rechaza), no entra nada. security invoker: la RLS del usuario decide.
create function public.importacion_aplicar(p_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  imp record;
  a jsonb;
  grp jsonb;
  f jsonb;
  e jsonb;
  ids uuid[] := '{}';
  nuevo uuid;
  n_clientes int := 0;
  n_expedientes int := 0;
begin
  if not public.auth_puede_editar() then
    raise exception 'Solo un socio o un abogado puede importar' using errcode = '42501';
  end if;
  -- Se bloquea la fila: dos peticiones a la vez no importan dos veces (la segunda ya no la ve «revisada»).
  select id, nombre_archivo into imp from public.importaciones where id = p_id and estado = 'revisada' for update;
  if not found then
    raise exception 'La importación no está lista o ya se importó' using errcode = '55000';
  end if;
  a := public.importacion_analizar(p_id);

  for grp in select value from jsonb_array_elements(a -> 'grupos') order by (value ->> 'grupo')::int loop
    if grp ->> 'existente_id' is not null then
      ids := ids || (grp ->> 'existente_id')::uuid;
    else
      insert into public.clientes (tipo, nombre, documento_identidad, email, telefono, direccion, notas)
      values (grp -> 'cliente' ->> 'tipo', grp -> 'cliente' ->> 'nombre', grp -> 'cliente' ->> 'documento_identidad',
              grp -> 'cliente' ->> 'email', grp -> 'cliente' ->> 'telefono', grp -> 'cliente' ->> 'direccion',
              format('Importado de «%s».', imp.nombre_archivo))
      returning id into nuevo;
      ids := ids || nuevo;
      n_clientes := n_clientes + 1;
    end if;
  end loop;

  for f in select value from jsonb_array_elements(a -> 'filas') loop
    e := f -> 'expediente';
    continue when f ->> 'estado' <> 'ok' or jsonb_typeof(e) <> 'object';
    insert into public.expedientes (cliente_id, titulo, materia, jurisdiccion, organo_judicial, numero_autos, estado, memoria)
    values (ids[(f ->> 'grupo')::int + 1], e ->> 'titulo', e ->> 'materia', e ->> 'jurisdiccion', e ->> 'organo', e ->> 'autos',
            coalesce(e ->> 'estado', 'abierto'),
            concat_ws(' ', format('Importado de «%s»', imp.nombre_archivo),
                      case when e ->> 'referencia' is not null then format('(referencia %s', e ->> 'referencia')
                           || case when e ->> 'fecha_apertura' is not null then format(', abierto el %s)', to_char((e ->> 'fecha_apertura')::date, 'DD/MM/YYYY')) else ')' end
                           when e ->> 'fecha_apertura' is not null then format('(abierto el %s)', to_char((e ->> 'fecha_apertura')::date, 'DD/MM/YYYY')) end)
            || '.');
    n_expedientes := n_expedientes + 1;
  end loop;

  update public.importaciones
  set estado = 'importada', archivo = null, muestra = '[]',
      resultado = jsonb_build_object('clientes_creados', n_clientes, 'expedientes_creados', n_expedientes, 'resumen', a -> 'resumen')
  where id = p_id and estado = 'revisada';
  if not found then
    raise exception 'La importación no está lista o ya se importó' using errcode = '55000';
  end if;
  return jsonb_build_object('clientes_creados', n_clientes, 'expedientes_creados', n_expedientes);
end $$;

revoke execute on function public.importacion_analizar(uuid) from public, anon;
revoke execute on function public.importacion_aplicar(uuid) from public, anon;
grant execute on function public.importacion_analizar(uuid) to authenticated;
grant execute on function public.importacion_aplicar(uuid) to authenticated;

-- ─── Tokens del servidor MCP (CA-5.8) ────────────────────────────────────────────────────────────────────────
-- Solo se guarda el hash SHA-256 del token. `mapa` son las fichas de seudonimización de ese token (CA-4.8),
-- estables entre llamadas. Las propuestas que se hagan por MCP cuelgan de la conversación `conversacion_id`.
create table public.tokens_mcp (
  id uuid primary key default gen_random_uuid(),
  despacho_id uuid not null default public.auth_despacho_id() references public.despachos (id),
  usuario_id uuid not null default auth.uid(),
  nombre text not null check (length(nombre) between 1 and 80),
  hash text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  prefijo text not null check (length(prefijo) <= 16),
  conversacion_id uuid not null,
  mapa jsonb not null default '{"fichas": {}, "codigos": {}}',
  created_at timestamptz not null default now(),
  ultimo_uso timestamptz,
  revocado_at timestamptz,
  foreign key (usuario_id, despacho_id) references public.perfiles (id, despacho_id),
  foreign key (conversacion_id, usuario_id) references public.conversaciones_ia (id, usuario_id)
);

alter table public.tokens_mcp enable row level security;
revoke delete, truncate on public.tokens_mcp from anon, authenticated;
create policy tokens_mcp_select on public.tokens_mcp for select to authenticated
  using (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id());
create policy tokens_mcp_insert on public.tokens_mcp for insert to authenticated
  with check (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id() and revocado_at is null);
create policy tokens_mcp_update on public.tokens_mcp for update to authenticated
  using (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id())
  with check (usuario_id = auth.uid() and despacho_id = public.auth_despacho_id());

-- Del token solo cambian el mapa, el último uso y la revocación, y una revocación no se deshace.
create function public.tokens_mcp_cambios() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.revocado_at is not null and new.revocado_at is distinct from old.revocado_at then
    raise exception 'Un token revocado no se puede reactivar' using errcode = '42501';
  end if;
  if (to_jsonb(new) - 'mapa' - 'ultimo_uso' - 'revocado_at') is distinct from (to_jsonb(old) - 'mapa' - 'ultimo_uso' - 'revocado_at') then
    raise exception 'Del token solo se puede revocar' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger tokens_mcp_cambios before update on public.tokens_mcp for each row execute function public.tokens_mcp_cambios();

-- El endpoint MCP llega sin sesión: identifica al dueño de un token por su hash (si no está revocado y el dueño
-- sigue en el despacho) y apunta el último uso. security definer y abierto a anon: sin el token (32 bytes aleatorios) el hash no se adivina.
create function public.mcp_identificar(p_hash text)
returns table (token_id uuid, usuario_id uuid, despacho_id uuid, conversacion_id uuid)
language sql security definer set search_path = '' as $$
  update public.tokens_mcp t
  set ultimo_uso = now()
  from public.perfiles p
  where t.hash = p_hash and t.revocado_at is null and p.id = t.usuario_id and p.deleted_at is null
  returning t.id, t.usuario_id, t.despacho_id, t.conversacion_id;
$$;
revoke execute on function public.mcp_identificar(text) from public;
grant execute on function public.mcp_identificar(text) to anon, authenticated;

-- Guarda las fichas nuevas de una llamada MCP fusionándolas con las que ya hay, en una sola sentencia: dos llamadas
-- a la vez no se pisan (leer, cambiar y reescribir el mapa entero perdería las fichas de una de ellas). Con la RLS
-- del dueño (security invoker).
create function public.mcp_guardar_fichas(p_token uuid, p_mapa jsonb)
returns void language sql security invoker set search_path = '' as $$
  update public.tokens_mcp
  set mapa = jsonb_build_object(
    'fichas', coalesce(mapa -> 'fichas', '{}') || coalesce(p_mapa -> 'fichas', '{}'),
    'codigos', coalesce(mapa -> 'codigos', '{}') || coalesce(p_mapa -> 'codigos', '{}'))
  where id = p_token;
$$;
revoke execute on function public.mcp_guardar_fichas(uuid, jsonb) from public;
grant execute on function public.mcp_guardar_fichas(uuid, jsonb) to authenticated;
