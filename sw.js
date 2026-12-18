/* ==========================================================================
   sw.js — Service Worker de Beach Club Laos ERP
   --------------------------------------------------------------------------
   - Precarga la "app shell" (HTML, CSS, JS e iconos) para que el sistema
     arranque aunque el club se quede sin internet.
   - Las librerías del CDN (Tailwind, Chart.js, jsPDF, tipografías) se cachean
     en modo "stale-while-revalidate": se sirve la copia guardada y se
     actualiza en segundo plano para la próxima apertura.
   ========================================================================== */
var CACHE = 'bc-erp-v3';
var CDN_CACHE = 'bc-erp-cdn-v1';

var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/app.css',
  './assets/js/core/config.js',
  './assets/js/core/nube.js',
  './assets/js/core/db.js',
  './assets/js/core/seed.js',
  './assets/js/core/api.js',
  './assets/js/core/ui.js',
  './assets/js/core/reportes.js',
  './assets/js/modules/dashboard.js',
  './assets/js/modules/playa.js',
  './assets/js/modules/pos.js',
  './assets/js/modules/inventario.js',
  './assets/js/modules/personal.js',
  './assets/js/modules/finanzas.js',
  './assets/js/modules/crm.js',
  './assets/js/modules/configuracion.js',
  './assets/js/app.js',
  './assets/pwa/icon.svg',
  './assets/pwa/icon-180.png',
  './assets/pwa/icon-192.png',
  './assets/pwa/icon-512.png',
  './assets/pwa/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      // addAll falla completo si un recurso falla; se toleran los errores.
      return Promise.all(CORE.map(function (url) {
        return cache.add(new Request(url, { cache: 'reload' })).catch(function () { return null; });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE && k !== CDN_CACHE) return caches.delete(k);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function esCDN(url) {
  return url.origin !== self.location.origin;
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  /* Navegaciones: red primero y, si no hay conexión, el index cacheado. */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) {
          return r || caches.match('./');
        });
      })
    );
    return;
  }

  /* Librerías externas: caché primero y actualización silenciosa. */
  if (esCDN(url)) {
    event.respondWith(
      caches.open(CDN_CACHE).then(function (cache) {
        return cache.match(req).then(function (guardada) {
          var red = fetch(req).then(function (res) {
            if (res && (res.status === 200 || res.type === 'opaque')) cache.put(req, res.clone());
            return res;
          }).catch(function () { return guardada; });
          return guardada || red;
        });
      })
    );
    return;
  }

  /* Recursos del propio proyecto: caché primero y revalidación en segundo plano. */
  event.respondWith(
    caches.match(req).then(function (guardada) {
      var red = fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return guardada; });
      return guardada || red;
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
