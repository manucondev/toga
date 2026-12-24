-- CA-1.14: cuando el alta de un cliente solo coincide con otro cliente no hay asunto donde anotar la decisión
-- de continuar. Se guarda aquí y se anota en la bitácora del primer expediente que se abra para ese cliente.
alter table public.clientes add column decision_conflicto_pendiente text;
