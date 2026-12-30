-- Datos de la demo (30-12-2026): el plazo P05 «Alegaciones a la propuesta de sanción» colgaba de E03 (2025/0003),
-- un expediente cerrado con la sanción anulada, y era lo primero que enseñaba la tarjeta de Hoy. Pasa a E17
-- (2026/0014, alegaciones ante la Inspección de Trabajo, mismo cliente, en trámite). El seed ya lo crea así, pero solo
-- inserta lo que falta: la fila que existe en producción se corrige aquí. Ids deterministas de idSemilla().
-- Sin las filas del seed no cambia nada.

update public.plazos
   set expediente_id = '035be5d0-08b9-55a8-8bb9-c35a07b66a40'  -- expediente:E17
 where id = '37fd0f04-c01a-547e-bbae-09b3f7d5e448'               -- plazo:P05
   and expediente_id = '6c6b84d1-eab5-5f39-9a7f-a50aef369eb7';   -- expediente:E03

-- Comprobación: si el plazo del seed existe, tiene que haber quedado en E17; si no, la migración falla entera.
do $$
begin
  if exists (select 1 from public.plazos where id = '37fd0f04-c01a-547e-bbae-09b3f7d5e448')
     and not exists (select 1 from public.plazos
                      where id = '37fd0f04-c01a-547e-bbae-09b3f7d5e448'
                        and expediente_id = '035be5d0-08b9-55a8-8bb9-c35a07b66a40') then
    raise exception 'El plazo P05 de la demo no ha quedado en el expediente E17';
  end if;
end $$;
