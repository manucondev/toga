-- Capa 6 · CA-6.9 · Origen de cada llamada de IA.
-- Las lecturas de los documentos del seed (workflow «Desplegar base de datos» con «leer») se hacen con la sesión
-- del abogado de demo para pasar por la misma RLS que en la app, pero no deben gastar su límite diario (CA-4.11):
-- quedan con origen 'seed' y el recuento del límite solo cuenta 'app'. El código de la app nunca escribe 'seed'.
-- Las filas que ya existen son de la app, salvo las del seed anteriores, que ya no afectan al límite de hoy.
-- Test: tests/integracion/lectura.integracion.test.ts (las_lecturas_del_seed_no_gastan_el_limite_diario).

alter table public.registro_ia
  add column origen text not null default 'app' check (origen in ('app', 'seed'));
