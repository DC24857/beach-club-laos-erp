/* ==========================================================================
   config.js — Configuración de la conexión con la nube (Supabase)
   --------------------------------------------------------------------------
   Para que varios dispositivos compartan la misma base de datos, la app
   necesita hablar con un proyecto de Supabase. Todo lo que hay que llenar
   está en este archivo (dos valores) y en ningún otro lado de la app.

   PASOS (una sola vez, desde la computadora):
     1. Entra a https://supabase.com y crea un proyecto gratis.
     2. Abre el "SQL Editor" y ejecuta el contenido de `supabase/schema.sql`
        (con usuarios) o de `supabase/schema-anon.sql` (kiosco).
     3. Ve a "Project Settings → API" y copia:
          - Project URL          →  url
          - anon / public key    →  anonKey
     4. Pega los dos valores aquí abajo y pon `activo: true`.

   O, más fácil: deja este archivo como está y pega los dos valores desde la
   propia app, en *Configuración → Nube y datos compartidos*. Lo que se
   escriba ahí se guarda en ese equipo y tiene prioridad sobre este archivo,
   así que no hay que subir nada a Internet.

   `modo`:
     - 'auth'  → cada dispositivo inicia sesión con correo y contraseña.
                 El primer usuario que se registra queda como administrador.
     - 'anon'  → la app entra directo, sin usuario ni contraseña (modo kiosco).
                 Cualquiera que tenga el link puede leer y escribir los datos.

   Si `activo` es false, la app funciona exactamente como antes: los datos
   se guardan sólo en el dispositivo (IndexedDB) y nada sale de tu equipo.
   ========================================================================== */
window.BC = window.BC || {};

BC.CONFIG = {
  nube: {
    activo: false,
    url: '',        // Ejemplo: https://abcdefghijklm.supabase.co
    anonKey: '',    // Clave pública "anon" del proyecto
    modo: 'auth'    // 'auth' (correo y contraseña) | 'anon' (sin login)
  }
};
