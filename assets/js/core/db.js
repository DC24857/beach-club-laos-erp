/* ==========================================================================
   db.js — Capa de persistencia
   --------------------------------------------------------------------------
   Exposes a single API so the rest of the app never talks to storage directly:
     DB.ready()      -> Promise<void>
     DB.all(name)    -> Promise<Array>
     DB.save(name, arr) -> Promise<void>
     DB.get(name, id)-> Promise<Object|undefined>
     DB.put(name, obj)-> Promise<Object>
     DB.remove(name, id)-> Promise<void>
     DB.clear(name)  -> Promise<void>

   Hay dos destinos posibles:
     - 'local': IndexedDB con respaldo automático a LocalStorage (sin nube).
     - 'nube' : Supabase. Cada lectura va a la nube y cada escritura se
                guarda primero en la caché local del dispositivo y después se
                sube; si no hay señal, la escritura queda en una cola y se
                reintenta sola al volver la conexión.

   La caché local siempre existe: sirve de respaldo sin internet y permite
   que la app abra al instante.
   ========================================================================== */
window.BC = window.BC || {};

(function (BC) {
  'use strict';

  var LS_PREFIX = 'bc_erp_v1::';
  var DB_NAME = 'bc_erp';
  var DB_VERSION = 1;
  var STORE = 'collections';

  var idb = null;
  var useLocalStorage = false;

  function lsKey(name) { return LS_PREFIX + name; }

  /* ------------------------------ IndexedDB ------------------------------ */
  function openIndexedDB() {
    return new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) return reject(new Error('IndexedDB no disponible'));

      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        var database = e.target.result;
        if (!database.objectStoreNames.contains(STORE)) {
          database.createObjectStore(STORE);
        }
      };
      req.onsuccess = function (e) { resolve(e.target.result); };
      req.onerror = function () { reject(req.error || new Error('No se pudo abrir IndexedDB')); };
      req.onblocked = function () { reject(new Error('IndexedDB bloqueada')); };
    });
  }

  function idbGet(name) {
    return new Promise(function (resolve, reject) {
      var tx = idb.transaction(STORE, 'readonly');
      var req = tx.objectStore(STORE).get(name);
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function idbSet(name, value) {
    return new Promise(function (resolve, reject) {
      var tx = idb.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, name);
      tx.oncomplete = function () { resolve(value); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  /* ----------------------------- LocalStorage ---------------------------- */
  function lsGet(name) {
    try { return JSON.parse(localStorage.getItem(lsKey(name)) || '[]'); }
    catch (e) { return []; }
  }

  function lsSet(name, value) {
    localStorage.setItem(lsKey(name), JSON.stringify(value));
    return Promise.resolve(value);
  }

  /* --------------------------- Caché local (base) -------------------------- */
  function localAll(name) {
    return DB.ready().then(function () {
      return useLocalStorage ? lsGet(name) : idbGet(name);
    });
  }

  function localSave(name, arr) {
    return DB.ready().then(function () {
      return useLocalStorage ? lsSet(name, arr) : idbSet(name, arr);
    });
  }

  function localGet(name, id) {
    return localAll(name).then(function (arr) {
      for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
      return undefined;
    });
  }

  function localPut(name, obj) {
    return localAll(name).then(function (arr) {
      var idx = -1;
      for (var i = 0; i < arr.length; i++) if (arr[i].id === obj.id) { idx = i; break; }
      if (idx >= 0) arr[idx] = obj; else arr.push(obj);
      return localSave(name, arr).then(function () { return obj; });
    });
  }

  function localRemove(name, id) {
    return localAll(name).then(function (arr) {
      var next = arr.filter(function (item) { return item.id !== id; });
      return localSave(name, next);
    });
  }

  /* --------------------------------- API --------------------------------- */
  var DB = {
    backend: 'indexeddb',   // 'indexeddb' | 'localstorage' (la caché local)
    modo: 'local',           // 'local' | 'nube'

    ready: function () {
      if (DB._readyPromise) return DB._readyPromise;
      DB._readyPromise = openIndexedDB()
        .then(function (database) {
          idb = database;
          useLocalStorage = false;
          DB.backend = 'indexeddb';
        })
        .catch(function () {
          useLocalStorage = true;
          DB.backend = 'localstorage';
        });
      return DB._readyPromise;
    },

    /* La nube está disponible sólo si está activada y hay sesión (modo auth). */
    _nubeOn: function () {
      if (!BC.NUBE || !BC.NUBE.estado || !BC.NUBE.estado.activo) return false;
      if (BC.NUBE.estado.modo === 'auth') return !!BC.NUBE.haySesion();
      return true;
    },

    all: function (name) {
      if (!DB._nubeOn()) return localAll(name);
      // Si hay cambios sin subir de esta colección, se lee la copia local
      // para no mostrar una versión vieja de la nube.
      if (BC.NUBE.pendientes(name)) return localAll(name);
      return BC.NUBE.todos(name).then(function (filas) {
        return localSave(name, filas).then(function () { return filas; });
      }).catch(function (err) {
        if (err && err.red) {
          console.warn('nube: sin conexión, se usa la copia local de ' + name);
          return localAll(name);
        }
        throw err;
      });
    },

    save: function (name, arr) {
      if (!DB._nubeOn()) return localSave(name, arr);
      return localSave(name, arr).then(function () {
        return BC.NUBE.reemplazar(name, arr);
      }).then(function () { return arr; });
    },

    get: function (name, id) {
      if (!DB._nubeOn()) return localGet(name, id);
      if (BC.NUBE.pendientes(name)) return localGet(name, id);
      return BC.NUBE.obtener(name, id).then(function (obj) {
        if (!obj) return localRemove(name, id).then(function () { return undefined; });
        return localPut(name, obj).then(function () { return obj; });
      }).catch(function (err) {
        if (err && err.red) return localGet(name, id);
        throw err;
      });
    },

    put: function (name, obj) {
      if (!DB._nubeOn()) return localPut(name, obj);
      return localPut(name, obj).then(function () {
        return BC.NUBE.guardar(name, obj);
      }).then(function () { return obj; });
    },

    remove: function (name, id) {
      if (!DB._nubeOn()) return localRemove(name, id);
      return localRemove(name, id).then(function () {
        return BC.NUBE.eliminar(name, id);
      });
    },

    clear: function (name) {
      return DB.save(name, []);
    },

    /* Exporta todo el contenido (para respaldos manuales) */
    dump: function () {
      return Promise.all(BC.COLLECTIONS.map(function (c) {
        return DB.all(c).then(function (rows) { return { collection: c, rows: rows }; });
      }));
    },

    /* Acceso directo a la caché local (lo usa la capa de nube). */
    _local: {
      all: localAll,
      save: localSave,
      get: localGet,
      put: localPut,
      remove: localRemove
    }
  };

  BC.DB = DB;
})(window.BC);
