-- ==========================================================================
-- Beach Club Laos ERP · Base de datos en la nube (Supabase)
--                MODO CON USUARIOS (recomendado)
-- ==========================================================================
-- Qué hace este archivo:
--   Crea la tabla donde viven los datos del ERP (bc_rows) y la tabla de
--   usuarios con su rol (bc_perfiles), y activa las reglas de seguridad.
--
-- Ejecuta UNO de los dos archivos, no los dos:
--   · schema.sql       → MODO CON USUARIOS (este). Cada persona entra con su
--                         correo y contraseña. El primero queda como
--                         administrador y los demás como meseros.
--   · schema-anon.sql  → MODO KIOSCO. La app entra directo, sin contraseña.
--                         Úsalo sólo si hay una tablet fija en la barra.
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
--      valores, deja el modo "Con usuarios" y dale "Guardar y conectar".
--      (Los datos quedan guardados en ese equipo; no hay que subir nada.)
--
-- Si en el paso 4 no aparece la "anon key", usa la "publishable key".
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
-- El primer usuario que se registre queda como 'admin'; los demás, como
-- 'mesero' (no ven Caja y Finanzas ni Configuración).
create table if not exists public.bc_perfiles (
  user_id     uuid        primary key references auth.users (id) on delete cascade,
  email       text,
  nombre      text,
  rol         text        not null default 'mesero',
  creado_en   timestamptz not null default now()
);

alter table public.bc_perfiles enable row level security;


-- ---------------------------------------------------------------------------
-- 3) Seguridad (RLS)
-- ---------------------------------------------------------------------------
-- Elige UNO de los dos modos y descomenta el que vas a usar.
-- ---------------------------------------------------------------------------
alter table public.bc_rows enable row level security;

-- MODO A · Con usuarios (recomendado para un club con varios empleados).
-- Cada dispositivo inicia sesión con correo y contraseña; sólo quien tiene
-- sesión puede leer o escribir.
drop policy if exists "bc_rows_select" on public.bc_rows;
drop policy if exists "bc_rows_insert" on public.bc_rows;
drop policy if exists "bc_rows_update" on public.bc_rows;
drop policy if exists "bc_rows_delete" on public.bc_rows;

create policy "bc_rows_select" on public.bc_rows for select to authenticated using (true);
create policy "bc_rows_insert" on public.bc_rows for insert to authenticated with check (true);
create policy "bc_rows_update" on public.bc_rows for update to authenticated using (true) with check (true);
create policy "bc_rows_delete" on public.bc_rows for delete to authenticated using (true);

drop policy if exists "bc_perfiles_select" on public.bc_perfiles;
drop policy if exists "bc_perfiles_insert" on public.bc_perfiles;
drop policy if exists "bc_perfiles_update" on public.bc_perfiles;

create policy "bc_perfiles_select" on public.bc_perfiles for select to authenticated using (true);
create policy "bc_perfiles_insert" on public.bc_perfiles for insert to authenticated with check (true);
create policy "bc_perfiles_update" on public.bc_perfiles for update to authenticated using (true) with check (true);

-- Con esto, en la app elige el modo "Con usuarios (correo y contraseña)".

-- ---------------------------------------------------------------------------
-- ¿Prefieres el modo kiosco (sin usuarios)?
--   No comentes estas líneas: ejecuta el archivo `supabase/schema-anon.sql`
--   en su lugar (sobre un proyecto nuevo o después de quitar estas políticas).
--   Trae las mismas tablas con las políticas para el rol `anon`.
-- ---------------------------------------------------------------------------


-- ---------------------------------------------------------------------------
-- 4) Crear el primer usuario (administrador)
-- ---------------------------------------------------------------------------
-- Opción 1 (la más fácil): en la app, en la pantalla de acceso, usa
-- "Crear una cuenta nueva" con tu correo. El primer usuario queda como admin.
--
-- Opción 2: desde Supabase → Authentication → Users → "Add user", crea el
-- usuario y marca "Auto Confirm User". Después entra a la app con ese correo.
--
-- Opción 3 (desde SQL): crea al usuario y confirma su correo de una vez.
-- Reemplaza el correo y la contraseña, y usa una contraseña larga:
--
--   insert into auth.users (email, encrypted_password, email_confirmed_at, aud, role)
--   values (
--     'tu@correo.com',
--     crypt('TU_CONTRASENA_LARGA', gen_salt('bf')),
--     now(), 'authenticated', 'authenticated'
--   );
--
-- Para cambiar el rol de un usuario después:
--   update public.bc_perfiles set rol = 'mesero' where email = 'mesero@correo.com';
