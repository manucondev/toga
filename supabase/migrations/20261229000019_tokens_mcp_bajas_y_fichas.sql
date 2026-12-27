-- Capa 5 · Hallazgos de la spec-review sobre los tokens del MCP (CA-5.8, CA-4.8). La migración 18 ya está en
-- producción tal cual; estos cambios van aparte. Tests: supabase/tests/importacion.test.sql.

-- Quien deja el despacho (perfil borrado) deja de poder usar sus tokens.
create or replace function public.mcp_identificar(p_hash text)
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
