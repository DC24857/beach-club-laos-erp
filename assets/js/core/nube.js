/* ==========================================================================
   nube.js — Capa de nube (Supabase / PostgREST)
   --------------------------------------------------------------------------
   Permite que varios dispositivos compartan la misma base de datos.

   - La interfaz no cambia: todo sigue pasando por BC.DB (api.js intacto).
   - 'bc_rows' es una tabla genérica: cada colección de la app es un conjunto
     de filas {collection, id, data(jsonb)}.
   - Modo 'anon': la app entra directo con la clave pública (kiosco).
   - Modo 'auth': cada dispositivo inicia sesión (correo + contraseña) y se
     guarda un perfil con su rol (admin / mesero).
   - Si se pierde la señal, los cambios se acumulan en una cola local y se
     suben solos al volver la conexión.
   ========================================================================== */
window.BC = window.BC || {};

(function (BC) {
  'use strict';

  var CFG = (BC.CONFIG && BC.CONFIG.nube) || {};
  var COLA_KEY = 'bc_nube_cola';
  var SESION_KEY = 'bc_nube_sesion';
  var CFG_KEY = 'bc_nube_cfg';

  /* ------------------------------ Configuración --------------------------- */
  /* La nube se puede configurar de dos maneras:
       1. En assets/js/core/config.js (archivo del proyecto).
       2. Desde la propia app, en Configuración · Nube y datos compartidos.
          Lo que se escribe ahí se guarda en este dispositivo y tiene
          prioridad sobre el archivo, para que no haya que editar código
          ni subir nada a Internet. */
  function configGuardada() {
    try {
      var v = localStorage.getItem(CFG_KEY);
      return v ? JSON.parse(v) : {};
    } catch (e) { return {}; }
  }

  function configEfectiva() {
    var local = configGuardada();
    var url = String(local.url || CFG.url || '').trim().replace(/\/+$/, '');
    var anonKey = String(local.anonKey || CFG.anonKey || '').trim();
    var activo = local.activo !== undefined ? !!local.activo : !!CFG.activo;
    var modo = local.modo || CFG.modo || 'anon';
    return {
      activo: !!(activo && url && anonKey),
      url: url,
      anonKey: anonKey,
      modo: modo === 'auth' ? 'auth' : 'anon'
    };
  }

  /* Guarda la configuración en este dispositivo. Con {borrar: true} la quita. */
  function configurar(datos) {
    datos = datos || {};
    if (datos.borrar) {
      try { localStorage.removeItem(CFG_KEY); } catch (e) {}
      return configEfectiva();
    }
    var actual = configGuardada();
    if (datos.url !== undefined) actual.url = String(datos.url || '').trim().replace(/\/+$/, '');
    if (datos.anonKey !== undefined) actual.anonKey = String(datos.anonKey || '').trim();
    if (datos.modo !== undefined) actual.modo = datos.modo === 'auth' ? 'auth' : 'anon';
    actual.activo = !!(actual.url && actual.anonKey);
    try { localStorage.setItem(CFG_KEY, JSON.stringify(actual)); } catch (e) {}
    return configEfectiva();
  }

  var CFG_ACTUAL = configEfectiva();

  var estado = {
    activo: CFG_ACTUAL.activo,
    modo: CFG_ACTUAL.modo,
    url: CFG_ACTUAL.url,
    anonKey: CFG_ACTUAL.anonKey,
    conectado: false,
    sesion: null,
    ultimoError: null,
    sinPermisos: false,
    ultimaSync: null,
    sincronizando: false
  };

  /* ------------------------------ Utilidades ----------------------------- */
  function ahora() { return new Date().toISOString(); }

  function leerJSON(clave, alterno) {
    try { var v = localStorage.getItem(clave); return v ? JSON.parse(v) : alterno; }
    catch (e) { return alterno; }
  }
  function escribirJSON(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) {}
  }

  function esErrorRed(err) { return !!(err && err.red); }

  /* ------------------------------- Sesión -------------------------------- */
  function guardarSesion(s) {
    escribirJSON(SESION_KEY, s);
    estado.sesion = s;
    if (s && s.perfil) estado.sesion.perfil = s.perfil;
  }

  /** Restaura la sesión guardada en este dispositivo (sin tocar la red). */
  function restaurar() {
    var s = leerJSON(SESION_KEY, null);
    estado.sesion = s || null;
    return estado.sesion;
  }

  /** Renueva el token de acceso cuando ya venció. */
  function refrescar() {
    var s = estado.sesion || leerJSON(SESION_KEY, null);
    if (!s || !s.refresh_token) return Promise.resolve(false);
    return fetch(estado.url + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: estado.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }).then(function (res) {
      if (!res.ok) { estado.sesion = null; escribirJSON(SESION_KEY, null); return false; }
      return res.json().then(function (j) {
        var nueva = {
          access_token: j.access_token,
          refresh_token: j.refresh_token || s.refresh_token,
          expires_at: Date.now() + ((j.expires_in || 3600) - 60) * 1000,
          email: s.email || (j.user && j.user.email) || null,
          user_id: (j.user && j.user.id) || s.user_id || null,
          perfil: s.perfil || null
        };
        guardarSesion(nueva);
        return true;
      });
    }).catch(function () { return false; });
  }

  /* ---------------------------- Peticiones HTTP --------------------------- */
  function cabeceras(extra) {
    var h = { apikey: estado.anonKey, 'Content-Type': 'application/json' };
    var s = estado.sesion;
    if (s && s.access_token) h.Authorization = 'Bearer ' + s.access_token;
    return extra ? Object.assign(h, extra) : h;
  }

  /* Traduce los errores de Supabase a un mensaje que sí se puede resolver.
     El caso más común: se ejecutó el SQL equivocado en la base (modo kiosco
     en vez de modo con usuarios) y todas las escrituras rebotan con 403. */
  function explicarError(res, texto) {
    var j = null;
    try { j = JSON.parse(texto); } catch (e) {}
    var original = (j && (j.message || j.msg || j.error_description)) || texto || '';
    var base = String(original).slice(0, 200);

    if (res.status === 401) {
      if (estado.modo === 'auth') return 'La sesión expiró o el correo/contraseña no coinciden';
      return 'La llave pública (anon key) no es válida para esta nube';
    }
    if (res.status === 403 || res.status === 42501 || /row-level security/i.test(base)) {
      if (estado.modo === 'auth') {
        return 'La nube no permite este acceso: las reglas de seguridad están en modo kiosco. ' +
          'Ejecuta supabase/schema.sql en el editor SQL de Supabase para usar el modo con usuarios.';
      }
      return 'La nube no permite este acceso: las reglas de seguridad están en modo con usuarios. ' +
        'Ejecuta supabase/schema-anon.sql en el editor SQL de Supabase para usar el modo kiosco.';
    }
    if (res.status === 404) {
      return 'La nube no encontró lo pedido. Revisa la dirección y la llave en Configuración → Nube y datos compartidos';
    }
    if (res.status === 401 && /apikey/i.test(base)) {
      return 'La llave pública (anon key) no es válida para esta nube';
    }
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      return 'La nube está caída o tardó demasiado. Se guardó el cambio y se subirá al reconectar';
    }
    return 'La nube respondió ' + res.status + ': ' + base;
  }

  function pedir(metodo, ruta, cuerpo, cabecerasExtra, reintentar) {
    return fetch(estado.url + ruta, {
      method: metodo,
      headers: cabeceras(cabecerasExtra),
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
    }).then(function (res) {
      if (res.status === 401 && estado.modo === 'auth' && reintentar !== false) {
        return refrescar().then(function (ok) {
          if (!ok) throw new Error('La sesión expiró: inicia sesión de nuevo');
          return pedir(metodo, ruta, cuerpo, cabecerasExtra, false);
        });
      }
      if (!res.ok) {
        return res.text().then(function (t) {
          var e = new Error(explicarError(res, t));
          e.status = res.status;
          throw e;
        });
      }
      estado.conectado = true;
      estado.ultimoError = null;
      if (res.status === 204) return null;
      return res.text().then(function (t) { return t ? JSON.parse(t) : null; });
    }, function (err) {
      var e = new Error('Sin conexión con la nube');
      e.red = true;
      e.orig = err;
      estado.conectado = false;
      estado.ultimoError = (err && err.message) ? err.message : e.message;
      throw e;
    });
  }

  function urlColeccion(c) {
    return '/rest/v1/bc_rows?collection=eq.' + encodeURIComponent(c);
  }

  /* Comprueba que las reglas de seguridad de la base dejan pasar al modo con
     el que está configurada la app. Si el SQL ejecutado en Supabase no
     corresponde (kiosco con usuarios, o usuarios con kiosco), todo rebota
     con 403 y es muy difícil de entender sin esta comprobación. */
  function verificarPermisos() {
    if (!estado.activo) return Promise.resolve({ ok: true, mensaje: null });
    return pedir('GET', '/rest/v1/bc_rows?collection=eq.settings&select=id&limit=1')
      .then(function () {
        estado.sinPermisos = false;
        return { ok: true, mensaje: null };
      })
      .catch(function (err) {
        if (err && err.red) return { ok: true, mensaje: null }; // sin red no es cosa de permisos
        var esPermiso = !!(err && (err.status === 403 || err.status === 42501));
        estado.sinPermisos = esPermiso;
        estado.ultimoError = err.message;
        return { ok: !esPermiso, mensaje: err.message };
      });
  }

  /* ------------------------------ Operaciones ----------------------------- */
  function todosRemoto(c) {
    return pedir('GET', urlColeccion(c) + '&select=data').then(function (filas) {
      return (filas || []).map(function (f) { return f.data; }).filter(Boolean);
    });
  }

  function obtenerRemoto(c, id) {
    return pedir('GET', urlColeccion(c) + '&id=eq.' + encodeURIComponent(id) + '&select=data')
      .then(function (filas) {
        return (filas && filas[0] && filas[0].data) || null;
      });
  }

  function guardarRemoto(c, obj) {
    return pedir('POST', '/rest/v1/bc_rows', {
      collection: c, id: obj.id, data: obj, updated_at: ahora()
    }, { Prefer: 'resolution=merge-duplicates,return=minimal' }).then(function () { return obj; });
  }

  function eliminarRemoto(c, id) {
    return pedir('DELETE', urlColeccion(c) + '&id=eq.' + encodeURIComponent(id));
  }

  /** Reemplaza por completo una colección (sube todo y borra lo que sobra). */
  function reemplazarRemoto(c, arr) {
    if (!arr || !arr.length) return pedir('DELETE', urlColeccion(c)).then(function () { return arr || []; });
    return pedir('GET', urlColeccion(c) + '&select=id').then(function (filas) {
      var ids = (filas || []).map(function (f) { return f.id; });
      var nuevos = arr.map(function (o) { return o.id; });
      var sobrantes = ids.filter(function (id) { return nuevos.indexOf(id) < 0; });
      var lote = arr.map(function (o) {
        return { collection: c, id: o.id, data: o, updated_at: ahora() };
      });
      var tareas = [pedir('POST', '/rest/v1/bc_rows', lote,
        { Prefer: 'resolution=merge-duplicates,return=minimal' })];
      if (sobrantes.length) {
        tareas.push(pedir('DELETE', urlColeccion(c) + '&id=in.(' +
          sobrantes.map(function (id) { return encodeURIComponent(id); }).join(',') + ')'));
      }
      return Promise.all(tareas).then(function () { return arr; });
    });
  }

  /* --------------------------- Cola sin conexión -------------------------- */
  function cola() { return leerJSON(COLA_KEY, []); }
  function guardarCola(c) { escribirJSON(COLA_KEY, c); }

  /** Cuántas operaciones siguen pendientes (de una colección o de todas). */
  function pendientes(c) {
    var q = cola();
    if (!c) return q.length;
    return q.filter(function (op) { return op.coleccion === c; }).length;
  }

  function encolar(op) {
    op.qid = 'q_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    var q = cola();
    q.push(op);
    guardarCola(q);
    return op;
  }

  /** Envía las operaciones pendientes, en orden, una por una. */
  function vaciarCola() {
    if (!estado.activo) return Promise.resolve(0);
    if (estado.modo === 'auth' && !estado.sesion) return Promise.resolve(0);
    var q = cola();
    if (!q.length) return Promise.resolve(0);
    var hechas = 0;

    function quitar(qid) {
      guardarCola(cola().filter(function (op) { return op.qid !== qid; }));
    }

    function procesar(i) {
      if (i >= q.length) return Promise.resolve(hechas);
      var op = q[i];
      var p;
      if (op.op === 'guardar') p = guardarRemoto(op.coleccion, op.obj);
      else if (op.op === 'eliminar') p = eliminarRemoto(op.coleccion, op.id);
      else p = reemplazarRemoto(op.coleccion, op.arr);

      return p.then(function () {
        quitar(op.qid);
        hechas++;
        return procesar(i + 1);
      }).catch(function (err) {
        if (esErrorRed(err)) { estado.conectado = false; return hechas; }
        // Error de la nube (permisos, tabla inexistente…): se descarta la
        // operación para no bloquear el resto de la cola.
        console.warn('nube: operación descartada', op, err);
        quitar(op.qid);
        return procesar(i + 1);
      });
    }
    return procesar(0);
  }

  /* ------------------------------ Sincronizar ----------------------------- */
  function cacheLocal() { return (BC.DB && BC.DB._local) ? BC.DB._local : null; }

  /**
   * Descarga de la nube y subida de lo que falte.
   * `forzarSubida` manda los datos de este equipo a la nube (útil la primera
   * vez, o para dejar la base del club como la buena).
   */
  function sincronizar(opts) {
    opts = opts || {};
    if (!estado.activo) return Promise.resolve({ ok: false, motivo: 'La nube está desactivada' });
    if (estado.modo === 'auth' && !estado.sesion) {
      return Promise.resolve({ ok: false, motivo: 'No hay sesión iniciada' });
    }
    if (estado.sincronizando) return Promise.resolve({ ok: false, motivo: 'Ya hay una sincronización en curso' });

    var local = cacheLocal();
    if (!local) return Promise.resolve({ ok: false, motivo: 'La caché local no está disponible' });

    estado.sincronizando = true;
    var resumen = { subidas: 0, bajadas: 0, colecciones: 0 };
    var cadena = Promise.resolve();

    (BC.COLLECTIONS || []).forEach(function (c) {
      cadena = cadena.then(function () {
        // "Traer los datos de la nube": la nube manda, sin importar la cola.
        if (opts.forzarDescarga) {
          return todosRemoto(c).then(function (remotas) {
            if (!remotas.length) return null;
            return local.save(c, remotas).then(function () { resumen.bajadas++; });
          });
        }
        // Si hay cambios sin subir de esta colección, no se toca: se subirán
        // primero para no pisarlos con la versión de la nube.
        if (!opts.forzarSubida && pendientes(c)) return null;
        return todosRemoto(c).then(function (remotas) {
          return local.all(c).then(function (locales) {
            var suben = (opts.forzarSubida && locales.length) ||
              (!remotas.length && locales.length);
            if (suben) {
              return reemplazarRemoto(c, locales).then(function () { resumen.subidas++; });
            }
            if (remotas.length) {
              return local.save(c, remotas).then(function () { resumen.bajadas++; });
            }
            return null;
          });
        });
      });
    });

    return cadena.then(function () {
      return vaciarCola().then(function (n) {
        estado.sincronizando = false;
        estado.ultimaSync = ahora();
        return { ok: true, resumen: resumen, subidas: resumen.subidas, bajadas: resumen.bajadas };
      });
    }).catch(function (err) {
      estado.sincronizando = false;
      return { ok: false, error: err.message || String(err) };
    });
  }

  /* ------------------------------ Autenticación --------------------------- */
  function parsearError(res, texto) {
    var j = null;
    try { j = JSON.parse(texto); } catch (e) {}
    var msg = (j && (j.error_description || j.msg || j.message || j.error)) || texto || 'Error desconocido';
    if (res.status === 401) msg = 'Correo o contraseña incorrectos';
    if (res.status === 422) msg = 'Ese correo ya está registrado';
    if (res.status === 429) msg = 'Demasiados intentos: espera un momento';
    return new Error(String(msg).slice(0, 200));
  }

  function iniciarSesion(email, password) {
    return fetch(estado.url + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { apikey: estado.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (res) {
      return res.text().then(function (t) {
        if (!res.ok) throw parsearError(res, t);
        var j = JSON.parse(t);
        var s = {
          access_token: j.access_token,
          refresh_token: j.refresh_token,
          expires_at: Date.now() + ((j.expires_in || 3600) - 60) * 1000,
          email: email,
          user_id: j.user && j.user.id
        };
        guardarSesion(s);
        estado.conectado = true;
        return cargarPerfil(s).then(function () { return s; });
      });
    }).catch(function (err) {
      if (err && err.red) throw err;
      if (err instanceof TypeError) throw new Error('Sin conexión con la nube');
      throw err;
    });
  }

  function registrar(email, password) {
    return fetch(estado.url + '/auth/v1/signup', {
      method: 'POST',
      headers: { apikey: estado.anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password })
    }).then(function (res) {
      return res.text().then(function (t) {
        if (!res.ok) throw parsearError(res, t);
        var j = null;
        try { j = JSON.parse(t); } catch (e) {}
        return {
          necesitaConfirmacion: !!(j && j.user && !j.access_token),
          mensaje: (j && j.msg) ? j.msg : 'Cuenta creada. Ya puedes iniciar sesión.'
        };
      });
    }).catch(function (err) {
      if (err instanceof TypeError) throw new Error('Sin conexión con la nube');
      throw err;
    });
  }

  function cerrarSesion() {
    var s = estado.sesion;
    escribirJSON(SESION_KEY, null);
    estado.sesion = null;
    if (s && s.access_token) {
      return pedir('POST', '/auth/v1/logout', undefined).catch(function () {});
    }
    return Promise.resolve();
  }

  /* -------------------------------- Perfil -------------------------------- */
  /** Carga (o crea) el perfil del usuario con su rol. */
  function cargarPerfil(s) {
    if (!s || !s.user_id) return Promise.resolve(null);
    return pedir('GET', '/rest/v1/bc_perfiles?select=*').then(function (filas) {
      var lista = filas || [];
      var propio = lista.filter(function (p) { return p.user_id === s.user_id; })[0];
      if (propio) {
        if (estado.sesion) estado.sesion.perfil = propio;
        return propio;
      }
      // Primer usuario del proyecto = administrador; los demás = meseros.
      var nuevo = {
        user_id: s.user_id,
        email: s.email,
        nombre: s.email,
        rol: lista.length ? 'mesero' : 'admin',
        creado_en: ahora()
      };
      return pedir('POST', '/rest/v1/bc_perfiles', nuevo,
        { Prefer: 'resolution=merge-duplicates,return=minimal' }).then(function () {
          if (estado.sesion) estado.sesion.perfil = nuevo;
          return nuevo;
        }).catch(function () { return null; });
    }).catch(function () { return null; });
  }

  /* ------------------------------- Arranque ------------------------------- */
  function iniciar() {
    if (!estado.activo) return Promise.resolve(null);
    restaurar();
    var s = estado.sesion;
    if (s && s.expires_at && s.expires_at < Date.now() && s.refresh_token) {
      return refrescar().then(function () { return continuar(); });
    }
    return continuar();
  }

  function continuar() {
    if (estado.modo === 'auth' && !estado.sesion) return Promise.resolve(null);
    return Promise.resolve().then(function () {
      if (estado.modo === 'auth' && estado.sesion) return cargarPerfil(estado.sesion);
      return null;
    }).then(function () {
      return vaciarCola();
    }).then(function () {
      return sincronizar();
    }).then(function (r) {
      if (estado.modo === 'auth' && estado.sesion) return cargarPerfil(estado.sesion);
      return r;
    }).then(function () {
      if (typeof window !== 'undefined' && !estado.temporizadores) {
        estado.temporizadores = true;
        window.addEventListener('online', function () {
          vaciarCola().then(function () { return sincronizar(); });
        });
        window.addEventListener('offline', function () { estado.conectado = false; });
        setInterval(function () {
          if (document.visibilityState !== 'visible') return;
          vaciarCola().then(function () { return sincronizar(); });
        }, 60000);
      }
      return estado.sesion;
    });
  }

  /* ------------------------------ API pública ----------------------------- */
  BC.NUBE = {
    estado: estado,
    activo: function () { return estado.activo; },
    modo: function () { return estado.modo; },
    conectado: function () { return estado.conectado; },
    /* Configuración vigente (incluye lo guardado desde la app). */
    config: function () { return configEfectiva(); },
    configurar: configurar,
    todos: todosRemoto,
    obtener: obtenerRemoto,
    guardar: function (c, obj) {
      return guardarRemoto(c, obj).catch(function (err) {
        if (esErrorRed(err)) { encolar({ op: 'guardar', coleccion: c, obj: obj }); return obj; }
        throw err;
      });
    },
    eliminar: function (c, id) {
      return eliminarRemoto(c, id).catch(function (err) {
        if (esErrorRed(err)) { encolar({ op: 'eliminar', coleccion: c, id: id }); return null; }
        throw err;
      });
    },
    reemplazar: function (c, arr) {
      return reemplazarRemoto(c, arr).catch(function (err) {
        if (esErrorRed(err)) { encolar({ op: 'reemplazar', coleccion: c, arr: arr }); return arr; }
        throw err;
      });
    },
    sincronizar: sincronizar,
    vaciarCola: vaciarCola,
    pendientes: pendientes,
    cola: cola,
    restaurar: restaurar,
    iniciar: iniciar,
    iniciarSesion: iniciarSesion,
    registrar: registrar,
    cerrarSesion: cerrarSesion,
    cargarPerfil: cargarPerfil,
    haySesion: function () { return !!(estado.sesion && estado.sesion.access_token); },
    perfil: function () { return (estado.sesion && estado.sesion.perfil) ? estado.sesion.perfil : null; },
    rol: function () {
      var p = BC.NUBE.perfil();
      if (p && p.rol) return p.rol;
      return estado.modo === 'anon' ? 'admin' : null;
    },
    /** Texto corto para mostrar en pantalla. */
    estadoTexto: function () {
      if (!estado.activo) return 'Solo este dispositivo';
      if (estado.modo === 'auth' && !estado.sesion) return 'Nube · sin sesión';
      if (estado.sinPermisos) return 'Nube Supabase · sin permisos';
      var rol = BC.NUBE.rol();
      return 'Nube Supabase · ' + (estado.conectado ? 'conectado' : 'sin conexión') + (rol ? ' · ' + rol : '');
    },
    verificarPermisos: verificarPermisos
  };
})(window.BC);
