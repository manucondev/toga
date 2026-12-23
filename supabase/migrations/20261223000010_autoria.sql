-- CA-0.6 y §5 · created_at y created_by los pone la base de datos. Antes eran solo valores por defecto: un
-- usuario podía enviar su propia fecha de alta (y con ella elegir el año del número de expediente, que sale
-- de created_at) o firmar la fila como otro compañero. Tests: supabase/tests/autoria.test.sql.
--
-- Al insertar, para el rol `authenticated` (la app), se fijan a now() y auth.uid(). El servidor con
-- service_role (el seed) puede seguir fechando en el pasado los datos de demostración.
-- Al actualizar, no cambian nunca, sea cual sea el rol.

create function public.fijar_autoria() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if current_user = 'authenticated' then
      new.created_at := now();
      new.created_by := auth.uid();
    end if;
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
  end if;
  return new;
end $$;

-- Los triggers BEFORE se ejecutan por orden alfabético: `*_autoria` va antes que `expedientes_numero`,
-- así el número de expediente se calcula con la fecha ya fijada.
create trigger clientes_autoria before insert or update on public.clientes
  for each row execute function public.fijar_autoria();
create trigger expedientes_autoria before insert or update on public.expedientes
  for each row execute function public.fijar_autoria();
create trigger partes_autoria before insert or update on public.partes
  for each row execute function public.fijar_autoria();
create trigger documentos_autoria before insert or update on public.documentos
  for each row execute function public.fijar_autoria();
create trigger actuaciones_autoria before insert or update on public.actuaciones
  for each row execute function public.fijar_autoria();
