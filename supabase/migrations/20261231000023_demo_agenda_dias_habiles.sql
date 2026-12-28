-- Datos de la demo (28-12-2026): la agenda que el seed creó en producción el 27-12-2026 tenía señalamientos en
-- fin de semana o en Navidad, y dos colgaban de un expediente que no era el suyo. El seed ya los genera bien
-- (fallos-demo, primerDiaHabil), pero solo inserta lo que falta: las filas que ya existen hay que corregirlas aquí.
-- Ids deterministas de idSemilla(). En una base sin el seed (CI, local nuevo) no hay filas y no cambia nada.

-- V02 · Jiménez, despido: del sábado 2-1 en el Social nº 2 al lunes 4-1 en el Social nº 1 (su juzgado).
update public.eventos set lugar = 'Juzgado de lo Social nº 1 de Sevilla', inicio = '2027-01-04T11:30:00+01:00'
 where id = '9546ae31-0151-5b8a-b16f-ab4f9edbc1b6';

-- V01 · Audiencia previa: estaba en E01 (ya con sentencia) el martes 29-12 (Navidad, inhábil en civil).
-- Pasa a E09 (ordinario, Primera Instancia nº 18) el jueves 7-1.
update public.eventos set expediente_id = '819948f0-32e6-5960-98d4-535a23f9994e',
       lugar = 'Juzgado de Primera Instancia nº 18 de Sevilla, sala 3', inicio = '2027-01-07T10:00:00+01:00'
 where id = '8246c48a-b992-5c23-a8c3-8a0d1b299a4d';

-- V04 · «Juicio rápido» en E18 (cerrado) en el Penal nº 4, martes 5-1. Pasa a E14 (Social nº 6) el jueves 7-1.
update public.eventos set expediente_id = '59548288-0cce-5839-9610-f54f0e4dcfc7',
       titulo = 'Acto de conciliación y juicio',
       lugar = 'Juzgado de lo Social nº 6 de Sevilla', inicio = '2027-01-07T09:30:00+01:00'
 where id = 'b6b08581-79ac-5a66-8ec6-4ad6de226fd4';

-- T01 · La tarea de la audiencia previa sigue a su señalamiento (E01 → E09).
update public.tareas set expediente_id = '819948f0-32e6-5960-98d4-535a23f9994e',
       titulo = 'Preparar la proposición de prueba de la audiencia previa'
 where id = '3bc9afbe-86b3-5cbc-b8a9-7477a266f523';

-- T05 · Escanear escrituras: del domingo 3-1 al lunes 4-1.
update public.tareas set fecha_limite = '2027-01-04' where id = '0b0b26db-c9ff-5715-918b-ab46215a6d07';

-- Comprobación: si las filas del seed existen, tienen que haber quedado así; si no, la migración falla entera.
do $$
begin
  if exists (select 1 from public.eventos where id = '9546ae31-0151-5b8a-b16f-ab4f9edbc1b6') then
    if (select count(*) from public.eventos
         where (id = '9546ae31-0151-5b8a-b16f-ab4f9edbc1b6' and inicio = '2027-01-04T11:30:00+01:00'
                and lugar = 'Juzgado de lo Social nº 1 de Sevilla')
            or (id = '8246c48a-b992-5c23-a8c3-8a0d1b299a4d' and inicio = '2027-01-07T10:00:00+01:00'
                and expediente_id = '819948f0-32e6-5960-98d4-535a23f9994e')
            or (id = 'b6b08581-79ac-5a66-8ec6-4ad6de226fd4' and inicio = '2027-01-07T09:30:00+01:00'
                and expediente_id = '59548288-0cce-5839-9610-f54f0e4dcfc7')) <> 3
       or (select count(*) from public.tareas
         where (id = '3bc9afbe-86b3-5cbc-b8a9-7477a266f523' and expediente_id = '819948f0-32e6-5960-98d4-535a23f9994e')
            or (id = '0b0b26db-c9ff-5715-918b-ab46215a6d07' and fecha_limite = '2027-01-04')) <> 2 then
      raise exception 'La agenda de la demo no ha quedado como se esperaba';
    end if;
    raise notice 'Agenda de la demo corregida: 3 señalamientos y 2 tareas';
  end if;
end $$;
