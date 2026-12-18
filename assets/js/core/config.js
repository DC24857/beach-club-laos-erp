/* ==========================================================================
   config.js — Configuración de la conexión con la nube (Supabase)
   --------------------------------------------------------------------------
   Para que varios dispositivos compartan la misma base de datos, la app
   necesita hablar con un proyecto de Supabase. Todo lo que hay que llenar
   está en este archivo (dos valores) y en ningún otro lado de la app.

   PASOS (una sola vez, desde la computadora):
     1. Entra a https://supabase.com y crea un proyecto gratis.
     2. Abre el "SQL Editor" y ejecuta el contenido de `supabase/schema.sql`.
     3. Ve a "Project Settings → API" y copia:
          - Project URL          →  url
          - anon / public key    →  anonKey
     4. Pega los dos valores aquí abajo y pon `activo: true`.
     5. Sube el cambio a GitHub (git push) para que la app publicada use la nube.

   `modo`:
     - 'anon'  → la app entra directo, sin usuario ni contraseña (modo kiosco).
                 Cualquiera que tenga el link puede leer y escribir los datos.
     - 'auth'  → cada dispositivo inicia sesión con correo y contraseña.
                 El primer usuario que se registra queda como administrador.

   Si `activo` es false, la app funciona exactamente como antes: los datos
   se guardan sólo en el dispositivo (IndexedDB) y nada sale de tu equipo.
   ========================================================================== */
window.BC = window.BC || {};

BC.CONFIG = {
  nube: {
    activo: false,
    url: '',        // Ejemplo: https://abcdefghijklm.supabase.co
    anonKey: '',    // Clave pública "anon" del proyecto
    modo: 'anon'    // 'anon' (sin login) | 'auth' (correo y contraseña)
  }
};
