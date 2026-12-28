-- Datos de la demo (28-12-2026): dos plazos del seed seguían pendientes cuando su expediente ya había pasado esa
-- fase, y un abogado lo notaría. El seed ya los crea como cumplidos, pero solo inserta lo que falta: las filas que
-- existen en producción se corrigen aquí. Ids deterministas de idSemilla(). Sin las filas del seed no cambia nada.
--   P01 · E01 «Escrito de conclusiones»: el expediente ya tiene sentencia.
--   P02 · E05 Jiménez «Papeleta de conciliación (despido)»: la papeleta está presentada y el juicio es el 4-1.

update public.plazos set estado = 'cumplido'
 where id in ('e5970808-a27d-529f-b5b8-5092e9a603a1', 'c4383e3c-783d-5ebb-9fa4-b54d892e1fc2');

-- Comprobación: si las filas del seed existen, tienen que haber quedado cumplidas; si no, la migración falla entera.
do $$
begin
  if exists (select 1 from public.plazos where id = 'c4383e3c-783d-5ebb-9fa4-b54d892e1fc2')
     and (select count(*) from public.plazos
           where id in ('e5970808-a27d-529f-b5b8-5092e9a603a1', 'c4383e3c-783d-5ebb-9fa4-b54d892e1fc2')
             and estado = 'cumplido') <> 2 then
    raise exception 'Los dos plazos de la demo no han quedado cumplidos';
  end if;
end $$;
