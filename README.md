# Toga

CRM jurídico con IA para despachos pequeños. Especificación: [docs/spec.md](docs/spec.md).

## Desplegar la base de datos

En GitHub: **Actions → "Desplegar base de datos" → Run workflow** (se puede hacer desde el móvil). Aplica las
migraciones nuevas al proyecto de Supabase y carga el seed de demostración, que es idempotente: se puede
relanzar sin duplicar nada. Necesita los secretos `SUPABASE_DB_URL` (session pooler, puerto 5432),
`SUPABASE_PROJECT_REF` y `SUPABASE_SERVICE_ROLE_KEY`; si faltan las fotos del seed, avisa y sigue.
