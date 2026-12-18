-- ==========================================================================
-- Beach Club Laos ERP · Base de datos en la nube — MODO KIOSCO (sin usuarios)
-- ==========================================================================
-- ¿Cuándo usar este archivo?
--   Sólo si quieres que la app entre directo, sin correo ni contraseña.
--   Ideal para una tablet fija en la barra. Cualquiera que tenga el link
--   podrá leer y escribir los datos: úsalo con cuidado.
--
--   Si vas a usar usuarios (lo recomendado), usa en cambio `schema.sql`.
--   Ejecuta UNO de los dos, no los dos.
--
-- Cómo usarlo (una sola vez, unos 10 minutos):
--   1. Entra a https://supabase.com y crea un proyecto gratis.
--   2. Abre el menú de la izquierda → "SQL Editor" → "New query".
--   3. Copia TODO este archivo y dale "Run".
--      (También funciona en DBeaver: conéctate por la connection string de
--       Project Settings → Database, con el puerto 5432, y ejecuta el script.)
--   4. Ve a "Project Settings → API" y copia:
--        - Project URL        → el "Project URL" de la app
--        - anon / public key  → la "Clave anon" de la app
--   5. En la app: Configuración → Nube y datos compartidos → pega los dos
--      valores, elige el modo "Kiosco" y dale "Guardar y conectar".
-- ==========================================================================


-- ---------------------------------------------------------------------------
-- 1) Tabla de datos del ERP
-- ---------------------------------------------------------------------------
-- Cada colección de la app (productos, comandas, mesas, clientes…) se guarda
-- como un conjunto de filas de esta tabla:
--   collection -> 'products', 'orders', 'spaces'…
--   id         -> identificador del registro
--   data       -> el registro completo en formato json
create table if not exists public.bc_rows (
  collection  text        not null,
  id          text        not null,
  data        jsonb       not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (collection, id)
);

create index if not exists bc_rows_collection_idx on public.bc_rows (collection);


-- ---------------------------------------------------------------------------
-- 2) Tabla de usuarios y roles
-- ---------------------------------------------------------------------------
-- En modo kiosco nadie inicia sesión, pero la tabla se crea igual para que
-- el sistema sea idéntico en los dos modos (y se pueda cambiar después).
create table if not exists public.bc_perfiles (
  user_id     uuid        primary key references auth.users (id) on delete cascade,
  email       text,
  nombre      text,
  rol         text        not null default 'mesero',
  creado_en   timestamptz not null default now()
);

alter table public.bc_perfiles enable row level security;


-- ---------------------------------------------------------------------------
-- 3) Seguridad (RLS) — MODO KIOSCO
-- ---------------------------------------------------------------------------
-- Sin usuarios: cualquiera con el link y la clave anon puede leer y escribir.
alter table public.bc_rows enable row level security;

drop policy if exists "bc_rows_select" on public.bc_rows;
drop policy if exists "bc_rows_insert" on public.bc_rows;
drop policy if exists "bc_rows_update" on public.bc_rows;
drop policy if exists "bc_rows_delete" on public.bc_rows;

create policy "bc_rows_select" on public.bc_rows for select to anon using (true);
create policy "bc_rows_insert" on public.bc_rows for insert to anon with check (true);
create policy "bc_rows_update" on public.bc_rows for update to anon using (true) with check (true);
create policy "bc_rows_delete" on public.bc_rows for delete to anon using (true);

drop policy if exists "bc_perfiles_select" on public.bc_perfiles;
drop policy if exists "bc_perfiles_insert" on public.bc_perfiles;
drop policy if exists "bc_perfiles_update" on public.bc_perfiles;

create policy "bc_perfiles_select" on public.bc_perfiles for select to anon using (true);
create policy "bc_perfiles_insert" on public.bc_perfiles for insert to anon with check (true);
create policy "bc_perfiles_update" on public.bc_perfiles for update to anon using (true) with check (true);

-- Con esto, en la app elige el modo "Kiosco (sin contraseña)".
