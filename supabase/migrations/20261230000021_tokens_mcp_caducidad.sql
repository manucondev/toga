-- Auditoría de seguridad M-4 (28-12-2026): los tokens del MCP caducan a los 90 días. Aditiva: los tokens que ya
-- existen caducan a los 90 días de aplicar esta migración, y el código de la app funciona con o sin la columna.
-- Tests: supabase/tests/importacion.test.sql.

alter table public.tokens_mcp add column caduca_at timestamptz not null default now() + interval '90 days';

-- Nadie crea un token que dure más de 90 días. La caducidad no se cambia después: el disparador
-- tokens_mcp_cambios solo deja tocar el mapa, el último uso y la revocación.
drop policy tokens_mcp_insert on public.tokens_mcp;
create policy tokens_mcp_insert on public.tokens_mcp for insert to authenticated
  with check (
    usuario_id = auth.uid() and despacho_id = public.auth_despacho_id() and revocado_at is null
    and caduca_at <= now() + interval '90 days'
  );

-- Un token caducado no identifica a nadie.
create or replace function public.mcp_identificar(p_hash text)
returns table (token_id uuid, usuario_id uuid, despacho_id uuid, conversacion_id uuid)
language sql security definer set search_path = '' as $$
  update public.tokens_mcp t
  set ultimo_uso = now()
  from public.perfiles p
  where t.hash = p_hash and t.revocado_at is null and t.caduca_at > now()
    and p.id = t.usuario_id and p.deleted_at is null
  returning t.id, t.usuario_id, t.despacho_id, t.conversacion_id;
$$;
revoke execute on function public.mcp_identificar(text) from public;
grant execute on function public.mcp_identificar(text) to anon, authenticated;
