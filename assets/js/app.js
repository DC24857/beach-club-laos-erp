/* ==========================================================================
   app.js — Bootstrap, router, tema y estado global de la interfaz
   ========================================================================== */
window.BC = window.BC || {};

(function (BC) {
  'use strict';

  var UI = BC.UI;

  /* ------------------------------ Iconos de nav --------------------------- */
  var NAV_ICONS = {
    dashboard: '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5"/></svg>',
    playa:     '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M2.25 9c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M12 21.75V6.75M12 6.75L9 3.75m3 3l3-3"/></svg>',
    pos:       '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12"/></svg>',
    inventario:'<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0l-3-3m3 3l3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H3.75c-.621 0-1.125.504-1.09 1.124A17.902 17.902 0 005.685 6.375c.253.62 1.001 1.125 1.69 1.125z"/></svg>',
    personal:  '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"/></svg>',
    finanzas:  '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 003 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z"/></svg>',
    crm:       '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"/></svg>',
    configuracion: '<svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 010 .255c-.008.378.137.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 010-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>'
  };

  /* ------------------------------ Rutas (módulos) -------------------------- */
  var ROUTES = [
    { id: 'dashboard',  title: 'Dashboard Ejecutivo', subtitle: 'Resumen operativo del día', render: function () { return BC.Modules.dashboard.render(); } },
    { id: 'playa',      title: 'Mapa de Mesas',       subtitle: 'Ocupación, check-in y reservas', render: function () { return BC.Modules.playa.render(); } },
    { id: 'pos',        title: 'Punto de Venta',      subtitle: 'Comandas, cuentas y cobro', render: function () { return BC.Modules.pos.render(); } },
    { id: 'inventario', title: 'Control de Inventarios', subtitle: 'Insumos, recetas, entradas y mermas', render: function () { return BC.Modules.inventario.render(); } },
    { id: 'personal',   title: 'Personal y Turnos',   subtitle: 'Asistencia, zonas y comisiones', render: function () { return BC.Modules.personal.render(); } },
    { id: 'finanzas',   title: 'Caja y Finanzas',     subtitle: 'Cortes, arqueo, gastos y reportes', render: function () { return BC.Modules.finanzas.render(); } },
    { id: 'crm',        title: 'CRM y Clientes VIP',  subtitle: 'Frecuentes, preferencias y gasto', render: function () { return BC.Modules.crm.render(); } },
    { id: 'configuracion', title: 'Configuración y PDF', subtitle: 'Identidad del club, datos fiscales y reportes', render: function () { return BC.Modules.configuracion.render(); } }
  ];

  function routeById(id) {
    for (var i = 0; i < ROUTES.length; i++) if (ROUTES[i].id === id) return ROUTES[i];
    return null;
  }

  /* -------------------------------- Tema ---------------------------------- */
  /* El software usa fondo negro siempre: la clase `dark` no se aparta nunca.
     El botón alterna entre dos fondos oscuros: negro y azul noche.          */
  function applyTheme(theme) {
    var root = document.documentElement;
    root.classList.add('dark');
    root.classList.toggle('theme-midnight', theme === 'midnight');
    try { localStorage.setItem('bc_theme', theme); } catch (e) {}
  }
  function currentTheme() {
    try { return localStorage.getItem('bc_theme') || 'black'; } catch (e) { return 'black'; }
  }

  /* ------------------------------ Sidebar móvil --------------------------- */
  function openSidebar() {
    document.getElementById('sidebar').classList.remove('-translate-x-full');
    document.getElementById('sidebar-overlay').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeSidebar() {
    document.getElementById('sidebar').classList.add('-translate-x-full');
    document.getElementById('sidebar-overlay').classList.add('hidden');
    document.body.style.overflow = '';
  }

  /* ------------------------------- Reloj ---------------------------------- */
  function tickClock() {
    var now = new Date();
    var c = document.getElementById('clock');
    var t = document.getElementById('today-label');
    if (c) c.textContent = now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    if (t) t.textContent = now.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  /* --------------------------- Estado de caja (sidebar) ------------------- */
  function refreshCajaStatus() {
    BC.API.finanzas.cajaAbierta().then(function (cajas) {
      var dot = document.getElementById('caja-dot');
      var txt = document.getElementById('caja-text');
      if (!dot || !txt) return;
      if (cajas.length) {
        dot.className = 'w-2 h-2 rounded-full bg-emerald-500 shrink-0';
        txt.textContent = 'Caja abierta · ' + UI.money(cajas[0].fondoInicial || 0) + ' fondo';
      } else {
        dot.className = 'w-2 h-2 rounded-full bg-rose-500 shrink-0';
        txt.textContent = 'Caja cerrada';
      }
    });
  }
  BC.refreshCajaStatus = refreshCajaStatus;

  /* --------------------------- Nube y almacenamiento ----------------------- */
  /* Texto del pie de página: dice de dónde vienen los datos. */
  function infoAlmacenamiento() {
    var el = document.getElementById('backend-info');
    if (!el) return;
    if (BC.NUBE && BC.NUBE.estado && BC.NUBE.estado.activo) {
      el.textContent = BC.NUBE.estadoTexto();
    } else {
      el.textContent = BC.DB.backend === 'indexeddb' ? 'IndexedDB local' : 'LocalStorage local';
    }
  }
  BC.infoAlmacenamiento = infoAlmacenamiento;

  /* Un mesero no necesita ver la caja ni la configuración del negocio. */
  var ROLES_RUTOS = { mesero: ['configuracion', 'finanzas'] };
  function aplicarRol(rol) {
    var bloq = ROLES_RUTOS[rol] || [];
    document.querySelectorAll('.nav-link').forEach(function (a) {
      var id = a.getAttribute('data-nav');
      a.classList.toggle('hidden', bloq.indexOf(id) >= 0);
    });
  }
  BC.aplicarRol = aplicarRol;

  function rolActual() {
    return (BC.NUBE && BC.NUBE.estado && BC.NUBE.estado.activo) ? BC.NUBE.rol() : null;
  }

  /* -------------------------------- Router -------------------------------- */
  var currentRoute = null;
  var nombreClub = 'Beach Club Laos';   // nombre comercial configurable

  function navigate() {
    var hash = (location.hash || '#/dashboard').replace('#/', '');
    var id = hash.split('?')[0] || 'dashboard';
    var route = routeById(id);
    if (!route) { location.hash = '#/dashboard'; return; }

    /* Un mesero no entra a módulos restringidos. */
    var rol = rolActual();
    if (rol && (ROLES_RUTOS[rol] || []).indexOf(route.id) >= 0) {
      location.hash = '#/dashboard';
      return;
    }

    currentRoute = route.id;

    // Título
    document.getElementById('page-title').textContent = route.title;
    document.getElementById('page-subtitle').textContent = route.subtitle;
    document.title = route.title + ' · ' + nombreClub;

    // Nav activo
    document.querySelectorAll('.nav-link').forEach(function (a) {
      var active = a.getAttribute('data-nav') === route.id;
      a.classList.toggle('bg-ocean-600', active);
      a.classList.toggle('text-white', active);
      a.classList.toggle('shadow-soft', active);
      a.classList.toggle('text-slate-600', !active);
      a.classList.toggle('dark:text-slate-300', !active);
      a.classList.toggle('hover:bg-sand-200/70', !active);
      a.classList.toggle('dark:hover:bg-slate-800/60', !active);
    });

    // Render
    var view = document.getElementById('view');
    view.innerHTML = '<div class="flex items-center justify-center py-24 text-slate-400"><div class="text-center">' +
      '<div class="w-9 h-9 border-2 border-ocean-300 border-t-transparent rounded-full animate-spin mx-auto"></div>' +
      '<p class="mt-3 text-xs font-medium">Cargando módulo…</p></div></div>';

    Promise.resolve(route.render()).then(function (html) {
      view.innerHTML = html;
      var mod = BC.Modules[route.id];
      if (mod && typeof mod.mount === 'function') {
        try { mod.mount(view); } catch (e) { console.error('Error montando módulo ' + route.id, e); }
      }
      view.scrollIntoView({ block: 'start' });
      window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
      refreshCajaStatus();
    }).catch(function (err) {
      console.error(err);
      view.innerHTML = '<div class="surface rounded-2xl p-8 text-center">' +
        '<p class="text-rose-600 font-semibold">Error al cargar el módulo</p>' +
        '<p class="text-xs text-slate-500 mt-1">' + UI.escapeHtml(err.message || err) + '</p></div>';
    });
  }

  /* --------------------------- Pantalla de acceso ------------------------- */
  /* Sólo aparece cuando la nube está en modo 'auth' (correo y contraseña). */
  function pantallaLogin(mensaje) {
    var view = document.getElementById('view');
    view.innerHTML =
      '<div class="max-w-md mx-auto mt-4">' +
        '<div class="surface rounded-2xl p-6">' +
          '<h2 class="font-display text-2xl font-bold text-slate-800 dark:text-slate-100 leading-tight mb-1">Beach Club Laos</h2>' +
          '<p class="text-xs text-slate-500 dark:text-slate-400 mb-5">' +
            'Los datos del club se guardan en la nube: los ves iguales desde el celular, la tablet y la computadora.' +
          '</p>' +
          (mensaje ? '<p class="text-xs font-semibold text-rose-600 dark:text-rose-400 mb-3">' + UI.escapeHtml(mensaje) + '</p>' : '') +
          '<form id="lg-form" class="space-y-3">' +
            '<div><label class="field-label" for="lg-email">Correo</label>' +
              '<input id="lg-email" type="email" class="field" required autocomplete="username" placeholder="gerente@beachclublaos.mx"></div>' +
            '<div><label class="field-label" for="lg-pass">Contraseña</label>' +
              '<input id="lg-pass" type="password" class="field" required autocomplete="current-password" placeholder="••••••••"></div>' +
            '<button type="submit" id="lg-entrar" class="w-full px-4 py-2.5 rounded-xl bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-bold transition">Entrar</button>' +
          '</form>' +
          '<div class="mt-4 pt-4 border-t border-sand-200 dark:border-slate-700">' +
            '<button id="lg-nueva" class="text-xs font-semibold text-ocean-600 dark:text-ocean-300 hover:underline">Crear una cuenta nueva</button>' +
            '<p id="lg-msg" class="text-[11px] text-slate-500 dark:text-slate-400 mt-2 hidden"></p>' +
          '</div>' +
        '</div>' +
      '</div>';

    var msg = document.getElementById('lg-msg');
    function avisar(texto, error) {
      if (!msg) return;
      msg.textContent = texto;
      msg.classList.remove('hidden');
      msg.classList.toggle('text-rose-600', !!error);
      msg.classList.toggle('dark:text-rose-400', !!error);
      msg.classList.toggle('text-emerald-600', !error);
      msg.classList.toggle('dark:text-emerald-400', !error);
    }

    document.getElementById('lg-form').addEventListener('submit', function (e) {
      e.preventDefault();
      /* Este manejador sigue vivo cuando el formulario cambia al de "crear
         cuenta"; si no hay botón de entrada, no es un inicio de sesión. */
      var btn = document.getElementById('lg-entrar');
      if (!btn) return;
      var email = document.getElementById('lg-email').value.trim();
      var pass = document.getElementById('lg-pass').value;
      btn.disabled = true; btn.textContent = 'Entrando…';
      BC.NUBE.iniciarSesion(email, pass).then(function () {
        UI.toast('Sesión iniciada', 'success');
        iniciarApp();
      }).catch(function (err) {
        btn.disabled = false; btn.textContent = 'Entrar';
        avisar(err.message || 'No se pudo iniciar sesión', true);
      });
    });

    document.getElementById('lg-nueva').addEventListener('click', function () {
      var form = document.getElementById('lg-form');
      form.innerHTML =
        '<div><label class="field-label" for="lg-email">Correo</label>' +
          '<input id="lg-email" type="email" class="field" required placeholder="tu@correo.com"></div>' +
        '<div><label class="field-label" for="lg-pass">Contraseña (mínimo 6 caracteres)</label>' +
          '<input id="lg-pass" type="password" class="field" required minlength="6" placeholder="••••••••"></div>' +
        '<button type="submit" id="lg-crear" class="w-full px-4 py-2.5 rounded-xl bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-bold transition">Crear cuenta</button>' +
        '<button type="button" id="lg-volver" class="w-full mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400">Ya tengo cuenta: entrar</button>';
      form.addEventListener('submit', function (e2) {
        e2.preventDefault();
        var email = document.getElementById('lg-email').value.trim();
        var pass = document.getElementById('lg-pass').value;
        var btn = document.getElementById('lg-crear');
        if (!btn) return;
        btn.disabled = true; btn.textContent = 'Creando…';
        BC.NUBE.registrar(email, pass).then(function (r) {
          btn.disabled = false; btn.textContent = 'Crear cuenta';
          avisar(r.mensaje, false);
        }).catch(function (err) {
          btn.disabled = false; btn.textContent = 'Crear cuenta';
          avisar(err.message || 'No se pudo crear la cuenta', true);
        });
      });
      document.getElementById('lg-volver').addEventListener('click', function () {
        pantallaLogin();
      });
    });
  }

  /* ------------------------------- Arranque ------------------------------- */
  function iniciarApp() {
    BC.DB.ready()
      .then(function () { return BC.seedIfEmpty(); })
      .then(function () {
        if (!BC.NUBE || !BC.NUBE.estado.activo) return null;
        return BC.NUBE.iniciar().then(function (sesion) {
          if (BC.NUBE.estado.modo === 'auth' && !sesion) return 'login';
          return sesion;
        });
      })
      .then(function (r) {
        if (r === 'login') { pantallaLogin(); return 'login'; }
        aplicarRol(rolActual());
        infoAlmacenamiento();
        // Marca configurable (nombre, lema y logo)
        return BC.API.configuracion.obtener().then(function (cfg) {
          /* Migración de identidad: actualiza sólo los valores que siguen
             siendo los de la demostración anterior. Si el usuario ya los
             editó, se respetan tal cual. */
          var patch = {};
          if (!cfg.nombre || cfg.nombre === 'Laos') patch.nombre = 'Beach Club Laos';
          if (!cfg.nombreLegal || cfg.nombreLegal === 'Laos Beach Club') {
            patch.nombreLegal = 'Beach Club Laos S.A. de C.V.';
          }
          if (!cfg.lema) patch.lema = 'Resort & Beach Club';
          if (!cfg.rfc || cfg.rfc === 'LAOS250101ABC') patch.rfc = 'BCL250101ABC';
          if (!cfg.email || cfg.email === 'contacto@laosbeachclub.mx') {
            patch.email = 'contacto@beachclublaos.mx';
          }
          if (!cfg.direccion || cfg.direccion === 'Av. Costera Km 12.5, Zona Turística') {
            patch.direccion = 'Av. Costera Km 12.5, Zona Turística, Laos';
          }
          if (Object.keys(patch).length) {
            return BC.API.configuracion.guardar(patch).then(function (nuevo) { cfg = nuevo; });
          }
          return cfg;
        }).then(function (cfg) {
          nombreClub = cfg.nombre || 'Beach Club Laos';
          if (BC.aplicarMarca) BC.aplicarMarca(cfg);
        }).catch(function () {}).then(function () { return 'ok'; });
      })
      .then(function (r) {
        if (r === 'login') return;   // la pantalla de acceso manda
        navigate();
      })
      .catch(function (err) {
        console.error(err);
        document.getElementById('view').innerHTML =
          '<div class="surface rounded-2xl p-8 text-center"><p class="text-rose-600 font-semibold">No se pudo inicializar el almacenamiento</p>' +
          '<p class="text-xs text-slate-500 mt-1">' + UI.escapeHtml(err.message || err) + '</p></div>';
      });
  }

  function boot() {
    // Iconos de navegación
    document.querySelectorAll('.nav-link').forEach(function (a) {
      var key = a.getAttribute('data-nav');
      var span = a.querySelector('.nav-ico');
      if (span && NAV_ICONS[key]) span.innerHTML = NAV_ICONS[key];
    });

    // Tema: fondo negro / azul noche
    applyTheme(currentTheme());
    document.getElementById('theme-toggle').addEventListener('click', function () {
      applyTheme(currentTheme() === 'midnight' ? 'black' : 'midnight');
    });

    // Sidebar móvil
    document.getElementById('sidebar-open').addEventListener('click', openSidebar);
    document.getElementById('sidebar-close').addEventListener('click', closeSidebar);
    document.getElementById('sidebar-overlay').addEventListener('click', closeSidebar);
    document.querySelectorAll('.nav-link').forEach(function (a) {
      a.addEventListener('click', function () { if (window.innerWidth < 1024) closeSidebar(); });
    });

    // Reloj
    tickClock();
    setInterval(tickClock, 30000);

    /* Service Worker: permite instalar la app como PWA y abrirla aunque el
       club se quede sin internet. Sólo funciona servido por http(s). */
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').then(function (reg) {
          reg.addEventListener('updatefound', function () {
            var sw = reg.installing;
            if (!sw) return;
            sw.addEventListener('statechange', function () {
              if (sw.state === 'installed' && navigator.serviceWorker.controller) {
                UI.toast('Hay una versión nueva: recarga la página para aplicarla', 'info');
              }
            });
          });
        }).catch(function () { /* sin service worker la app sigue funcionando */ });
      });
    }

    // Navegación
    window.addEventListener('hashchange', navigate);

    // La marca puede cambiar en Configuración: se sincroniza el nombre.
    window.addEventListener('bc:data-changed', function () {
      BC.API.configuracion.obtener().then(function (cfg) {
        nombreClub = cfg.nombre || 'Beach Club Laos';
        if (BC.aplicarMarca) BC.aplicarMarca(cfg);
        var t = document.getElementById('page-title');
        if (t) document.title = t.textContent + ' · ' + nombreClub;
      }).catch(function () {});
    });

    // Arranque de datos + primer render
    iniciarApp();

    // El pie de página dice de dónde vienen los datos (nube o equipo).
    setInterval(function () {
      if (BC.NUBE && BC.NUBE.estado && BC.NUBE.estado.activo) infoAlmacenamiento();
    }, 30000);
  }

  BC.App = { navigate: navigate, refreshCajaStatus: refreshCajaStatus, applyTheme: applyTheme };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.BC);
