/* ==========================================================================
   db.js — Capa de persistencia (IndexedDB con fallback automático a LocalStorage)
   --------------------------------------------------------------------------
   Exposes a single API so the rest of the app never talks to storage directly:
     DB.ready()      -> Promise<void>
     DB.all(name)    -> Promise<Array>
     DB.save(name, arr) -> Promise<void>
     DB.get(name, id)-> Promise<Object|undefined>
     DB.put(name, obj)-> Promise<Object>
     DB.remove(name, id)-> Promise<void>
     DB.clear(name)  -> Promise<void>
   Storage backend can be swapped by changing DB.backend at runtime.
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

  /* --------------------------------- API --------------------------------- */
  var DB = {
    backend: 'indexeddb',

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

    all: function (name) {
      return DB.ready().then(function () {
        return useLocalStorage ? lsGet(name) : idbGet(name);
      });
    },

    save: function (name, arr) {
      return DB.ready().then(function () {
        return useLocalStorage ? lsSet(name, arr) : idbSet(name, arr);
      });
    },

    get: function (name, id) {
      return DB.all(name).then(function (arr) {
        for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
        return undefined;
      });
    },

    put: function (name, obj) {
      return DB.all(name).then(function (arr) {
        var idx = -1;
        for (var i = 0; i < arr.length; i++) if (arr[i].id === obj.id) { idx = i; break; }
        if (idx >= 0) arr[idx] = obj; else arr.push(obj);
        return DB.save(name, arr).then(function () { return obj; });
      });
    },

    remove: function (name, id) {
      return DB.all(name).then(function (arr) {
        var next = arr.filter(function (item) { return item.id !== id; });
        return DB.save(name, next);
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
    }
  };

  BC.DB = DB;
})(window.BC);
