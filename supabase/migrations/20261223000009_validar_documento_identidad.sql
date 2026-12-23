-- CA-0.7 · La base de datos valida la letra de control del DNI y del NIE (y el control del CIF), con la misma
-- regla que validarDocumentoIdentidad (src/lib/dni.ts). Así una fila que no pase por el formulario (seed,
-- importación, otra integración) tampoco guarda un documento imposible. Tabla de casos compartida:
-- src/lib/dni.casos.ts (`sql_y_ts_validan_igual`); test de tabla: supabase/tests/dni.test.sql.

create function public.documento_identidad_valido(valor text) returns boolean
language plpgsql immutable parallel safe set search_path = '' as $$
declare
  v text := public.normalizar_documento_identidad(coalesce(valor, ''));
  letras_dni constant text := 'TRWAGMYFPDXBNJZSQVHLCKE';
  letras_cif constant text := 'JABCDEFGHI';
  suma int := 0;
  n int;
  doble int;
  digito int;
  tipo text;
  control text;
begin
  if v ~ '^[0-9]{8}[A-Z]$' then
    return substr(letras_dni, (substr(v, 1, 8)::bigint % 23)::int + 1, 1) = substr(v, 9, 1);
  end if;
  if v ~ '^[XYZ][0-9]{7}[A-Z]$' then
    return substr(letras_dni, (((strpos('XYZ', substr(v, 1, 1)) - 1)::text || substr(v, 2, 7))::bigint % 23)::int + 1, 1)
           = substr(v, 9, 1);
  end if;
  if v ~ '^[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J]$' then
    for i in 0..6 loop
      n := substr(v, i + 2, 1)::int;
      if i % 2 = 0 then
        doble := n * 2;
        suma := suma + doble / 10 + doble % 10;
      else
        suma := suma + n;
      end if;
    end loop;
    digito := (10 - suma % 10) % 10;
    tipo := substr(v, 1, 1);
    control := substr(v, 9, 1);
    if strpos('ABEH', tipo) > 0 then return control = digito::text; end if;
    if strpos('NPQRSW', tipo) > 0 then return control = substr(letras_cif, digito + 1, 1); end if;
    return control in (digito::text, substr(letras_cif, digito + 1, 1));
  end if;
  return false;
end $$;

-- El check se evalúa después del trigger que normaliza (BEFORE), así que ve el valor ya normalizado.
alter table public.clientes add constraint clientes_documento_identidad_valido
  check (documento_identidad is null or public.documento_identidad_valido(documento_identidad));
alter table public.partes add constraint partes_documento_identidad_valido
  check (documento_identidad is null or public.documento_identidad_valido(documento_identidad));
