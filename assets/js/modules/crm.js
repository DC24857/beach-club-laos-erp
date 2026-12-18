/* ==========================================================================
   crm.js — CRM y Clientes VIP
   --------------------------------------------------------------------------
   - Base de clientes frecuentes con gasto acumulado y número de visitas
   - Preferencias, alergias, mesa favorita y notas
   - Historial de visitas y consumo por cliente
   ========================================================================== */
window.BC = window.BC || {};
BC.Modules = BC.Modules || {};

(function (BC) {
  'use strict';

  var UI = BC.UI, API = BC.API;

  var busqueda = '';
  var filtro = 'todos';   // todos | vip | frecuentes

  /* --------------------------------- Render -------------------------------- */
  function render() {
    return '' +
      '<div class="grid grid-cols-1 xl:grid-cols-4 gap-4">' +
        '<div class="xl:col-span-3 space-y-4">' +
          '<div id="crm-metrics" class="grid grid-cols-2 sm:grid-cols-4 gap-3">' +
            '<div class="surface rounded-2xl p-4 animate-pulse"><div class="h-3 w-20 bg-sand-200 rounded"></div></div>'.repeat(4) +
          '</div>' +

          '<div class="surface rounded-2xl p-4">' +
            '<div class="flex flex-wrap items-center gap-3 mb-4">' +
              '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mr-auto">Base de clientes</h2>' +
              '<div class="relative min-w-[180px]">' +
                '<svg class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>' +
                '<input id="crm-buscar" type="search" placeholder="Buscar por nombre o teléfono…" class="field pl-9">' +
              '</div>' +
              '<div id="crm-filtros" class="flex gap-1.5"></div>' +
              '<button id="btn-nuevo-cliente" class="px-3.5 py-2 rounded-xl bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-bold transition">+ Cliente</button>' +
            '</div>' +
            '<div id="crm-tabla-wrap" class="overflow-x-auto scroll-thin -mx-4 px-4">' +
              '<table class="w-full text-sm min-w-[760px]">' +
                '<thead><tr class="text-left text-[10px] uppercase tracking-wider text-slate-400 font-bold border-b border-sand-200 dark:border-slate-700">' +
                  '<th class="pb-2 pr-3">Cliente</th><th class="pb-2 pr-3">Contacto</th>' +
                  '<th class="pb-2 pr-3 text-right">Visitas</th><th class="pb-2 pr-3 text-right">Gasto acumulado</th>' +
                  '<th class="pb-2 pr-3">Preferencias</th><th class="pb-2 text-right">Acciones</th>' +
                '</tr></thead>' +
                '<tbody id="crm-tbody"></tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="space-y-4">' +
          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Top clientes · gasto</h2>' +
            '<div id="crm-top" class="space-y-2"></div>' +
          '</div>' +
          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-1">Alergias registradas</h2>' +
            '<p class="text-[11px] text-slate-400 mb-3">Avisos para cocina y barra</p>' +
            '<div id="crm-alergias" class="space-y-1.5"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* -------------------------------- Montaje -------------------------------- */
  function mount(root) {
    var cache = { clients: [], orders: [], spaces: [] };

    function cargar() {
      Promise.all([API.crm.listar(), API.list('orders'), API.list('spaces')])
        .then(function (r) {
          cache.clients = r[0]; cache.orders = r[1]; cache.spaces = r[2];
          pintarMetricas();
          pintarFiltros();
          pintarTabla();
          pintarTop();
          pintarAlergias();
        });
    }

    /* ------------------------------ Métricas ------------------------------- */
    function pintarMetricas() {
      var cont = document.getElementById('crm-metrics');
      if (!cont) return;
      var vip = cache.clients.filter(function (c) { return c.vip; });
      var gastoTotal = cache.clients.reduce(function (s, c) { return s + (c.gastoAcumulado || 0); }, 0);
      var visitas = cache.clients.reduce(function (s, c) { return s + (c.visitas || 0); }, 0);
      var promedio = cache.clients.length ? gastoTotal / cache.clients.length : 0;
      var nuevos = cache.clients.filter(function (c) { return (c.visitas || 0) <= 1; }).length;

      cont.innerHTML = [
        { l: 'Clientes registrados', v: cache.clients.length, s: 'en la base', c: 'text-slate-800 dark:text-slate-100' },
        { l: 'Clientes VIP', v: vip.length, s: 'conatención prioritaria', c: 'text-gold-600 dark:text-gold-400' },
        { l: 'Visitas acumuladas', v: visitas, s: 'histórico', c: 'text-ocean-600 dark:text-ocean-300' },
        { l: 'Gasto promedio', v: UI.money(promedio), s: 'por cliente · ' + UI.money(gastoTotal) + ' total', c: 'text-emerald-600 dark:text-emerald-400' }
      ].map(function (m, i) {
        return '<div class="surface rounded-2xl p-4 bc-fade-up" style="animation-delay:' + (i * 60) + 'ms">' +
          '<p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">' + m.l + '</p>' +
          '<p class="mt-1 text-xl font-extrabold ' + m.c + ' tabular-nums leading-none">' + m.v + '</p>' +
          '<p class="mt-1.5 text-[11px] text-slate-400 truncate">' + m.s + '</p></div>';
      }).join('');
    }

    /* ------------------------------ Filtros -------------------------------- */
    function pintarFiltros() {
      var cont = document.getElementById('crm-filtros');
      if (!cont) return;
      var opts = [
        { id: 'todos', label: 'Todos' },
        { id: 'vip', label: 'VIP' },
        { id: 'frecuentes', label: 'Frecuentes' }
      ];
      cont.innerHTML = opts.map(function (o) {
        var act = o.id === filtro;
        return '<button data-filtro="' + o.id + '" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ' +
          (act ? 'bg-ocean-600 text-white' : 'bg-sand-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sand-200 dark:hover:bg-slate-700') + '">' +
          o.label + '</button>';
      }).join('');
      cont.querySelectorAll('[data-filtro]').forEach(function (b) {
        b.addEventListener('click', function () { filtro = b.getAttribute('data-filtro'); pintarFiltros(); pintarTabla(); });
      });
    }

    /* -------------------------------- Tabla -------------------------------- */
    function pintarTabla() {
      var tb = document.getElementById('crm-tbody');
      if (!tb) return;
      var filas = cache.clients.filter(function (c) {
        if (filtro === 'vip' && !c.vip) return false;
        if (filtro === 'frecuentes' && (c.visitas || 0) < 5) return false;
        if (busqueda) {
          var q = busqueda.toLowerCase();
          if ((c.nombre || '').toLowerCase().indexOf(q) < 0 && (c.telefono || '').indexOf(q) < 0) return false;
        }
        return true;
      }).sort(function (a, b) { return (b.gastoAcumulado || 0) - (a.gastoAcumulado || 0); });

      if (!filas.length) {
        tb.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-slate-400 text-xs">Sin clientes que coincidan</td></tr>';
        return;
      }

      tb.innerHTML = filas.map(function (c) {
        var iniciales = c.nombre.split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
        return '<tr class="border-b border-sand-100 dark:border-slate-800/60 hover:bg-sand-50 dark:hover:bg-slate-800/40 transition">' +
          '<td class="py-2.5 pr-3">' +
            '<div class="flex items-center gap-2.5">' +
              '<span class="w-8 h-8 rounded-lg grid place-items-center text-white text-[10px] font-bold shrink-0 ' +
                (c.vip ? 'bg-gradient-to-br from-gold-400 to-gold-600' : 'bg-gradient-to-br from-ocean-400 to-ocean-600') + '">' + iniciales + '</span>' +
              '<div class="min-w-0">' +
                '<p class="font-semibold text-slate-700 dark:text-slate-200 truncate flex items-center gap-1">' +
                  UI.escapeHtml(c.nombre) +
                  (c.vip ? '<span class="text-gold-500 text-[10px]" title="VIP">★</span>' : '') + '</p>' +
                (c.alergias && c.alergias !== 'Ninguna'
                  ? '<p class="text-[10px] text-rose-600 dark:text-rose-400 truncate">⚠ ' + UI.escapeHtml(c.alergias) + '</p>'
                  : '<p class="text-[10px] text-slate-400">Última: ' + UI.fechaCorta(c.ultimaVisita) + '</p>') +
              '</div>' +
            '</div>' +
          '</td>' +
          '<td class="py-2.5 pr-3">' +
            '<p class="text-xs text-slate-600 dark:text-slate-300">' + UI.escapeHtml(c.telefono || '—') + '</p>' +
            '<p class="text-[10px] text-slate-400 truncate">' + UI.escapeHtml(c.email || '') + '</p>' +
          '</td>' +
          '<td class="py-2.5 pr-3 text-right text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">' + (c.visitas || 0) + '</td>' +
          '<td class="py-2.5 pr-3 text-right text-xs font-bold text-ocean-600 dark:text-ocean-300 tabular-nums">' + UI.money(c.gastoAcumulado) + '</td>' +
          '<td class="py-2.5 pr-3">' +
            '<div class="flex flex-wrap gap-1">' +
              (c.preferencias || []).slice(0, 2).map(function (p) {
                return '<span class="px-1.5 py-0.5 rounded-md bg-sand-100 dark:bg-slate-800 text-[9px] font-semibold text-slate-600 dark:text-slate-300">' + UI.escapeHtml(p) + '</span>';
              }).join('') +
              ((c.preferencias || []).length > 2 ? '<span class="text-[9px] text-slate-400">+' + (c.preferencias.length - 2) + '</span>' : '') +
            '</div>' +
          '</td>' +
          '<td class="py-2.5 text-right whitespace-nowrap">' +
            '<div class="inline-flex gap-1">' +
              '<button data-ficha="' + c.id + '" title="Ver ficha" class="w-7 h-7 rounded-lg bg-ocean-50 dark:bg-ocean-900/30 text-ocean-600 dark:text-ocean-300 hover:bg-ocean-100 dark:hover:bg-ocean-900/50 grid place-items-center transition">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.964-7.178z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>' +
              '</button>' +
              '<button data-vip="' + c.id + '" title="' + (c.vip ? 'Quitar VIP' : 'Marcar VIP') + '" class="w-7 h-7 rounded-lg ' + (c.vip ? 'bg-gold-50 dark:bg-gold-900/30 text-gold-600 dark:text-gold-400' : 'bg-sand-100 dark:bg-slate-800 text-slate-400') + ' hover:bg-sand-200 dark:hover:bg-slate-700 grid place-items-center transition">' +
                '<svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>' +
              '</button>' +
              '<button data-editar="' + c.id + '" title="Editar" class="w-7 h-7 rounded-lg bg-sand-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-sand-200 dark:hover:bg-slate-700 grid place-items-center transition">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z"/></svg>' +
              '</button>' +
            '</div>' +
          '</td>' +
        '</tr>';
      }).join('');

      tb.querySelectorAll('[data-ficha]').forEach(function (b) {
        b.addEventListener('click', function () { dialogoFicha(b.getAttribute('data-ficha')); });
      });
      tb.querySelectorAll('[data-vip]').forEach(function (b) {
        b.addEventListener('click', function () {
          API.crm.alternarVip(b.getAttribute('data-vip')).then(function (c) {
            UI.toast(c.nombre + (c.vip ? ' ahora es VIP' : ' ya no es VIP'), 'success');
            cargar();
          });
        });
      });
      tb.querySelectorAll('[data-editar]').forEach(function (b) {
        b.addEventListener('click', function () { dialogoCliente(b.getAttribute('data-editar')); });
      });
    }

    /* ---------------------------- Ficha 360° ------------------------------- */
    function dialogoFicha(clienteId) {
      var c = cache.clients.filter(function (x) { return x.id === clienteId; })[0];
      if (!c) return;
      var visitas = cache.orders.filter(function (o) { return o.clienteId === c.id && o.estado === 'cerrada'; })
        .sort(function (a, b) { return new Date(b.cerradoEn) - new Date(a.cerradoEn); });
      var spaces = {};
      cache.spaces.forEach(function (s) { spaces[s.id] = s.nombre; });

      UI.modal({
        title: (c.vip ? '★ ' : '') + c.nombre,
        size: 'lg',
        body:
          '<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">' +
            metrica('Visitas', c.visitas || 0) +
            metrica('Gasto acumulado', UI.money(c.gastoAcumulado)) +
            metrica('Ticket promedio', UI.money((c.visitas || 0) ? c.gastoAcumulado / c.visitas : 0)) +
            metrica('Última visita', c.ultimaVisita ? UI.fechaCorta(c.ultimaVisita) : '—') +
          '</div>' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">' +
            '<div>' +
              '<p class="field-label">Preferencias</p>' +
              '<div class="flex flex-wrap gap-1.5 mb-3">' +
                ((c.preferencias || []).length
                  ? c.preferencias.map(function (p) {
                      return '<span class="px-2 py-0.5 rounded-md bg-ocean-50 dark:bg-ocean-900/30 text-ocean-700 dark:text-ocean-300 text-[10px] font-semibold">' + UI.escapeHtml(p) + '</span>';
                    }).join('')
                  : '<span class="text-xs text-slate-400">Sin preferencias registradas</span>') +
              '</div>' +
              '<p class="field-label">Alergias / restricciones</p>' +
              '<p class="text-xs font-semibold ' + ((c.alergias && c.alergias !== 'Ninguna') ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400') + ' mb-3">' +
                UI.escapeHtml(c.alergias || 'Ninguna') + '</p>' +
              '<p class="field-label">Notas</p>' +
              '<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">' + UI.escapeHtml(c.notas || 'Sin notas') + '</p>' +
            '</div>' +
            '<div>' +
              '<p class="field-label">Historial de visitas</p>' +
              '<div class="space-y-1.5 max-h-64 overflow-y-auto scroll-thin pr-1">' +
                (visitas.length ? visitas.slice(0, 20).map(function (o) {
                  return '<div class="flex items-center gap-2 p-2 rounded-lg bg-sand-50 dark:bg-slate-800/60">' +
                    '<div class="min-w-0 flex-1">' +
                      '<p class="text-[11px] font-bold text-slate-700 dark:text-slate-200">' + UI.escapeHtml(o.folio) + ' · ' + UI.escapeHtml(spaces[o.espacio] || 'Barra') + '</p>' +
                      '<p class="text-[10px] text-slate-400">' + UI.fecha(o.cerradoEn) + ' · ' + (o.items || []).length + ' producto(s)</p>' +
                    '</div>' +
                    '<span class="text-[11px] font-bold text-ocean-600 dark:text-ocean-300 tabular-nums">' + UI.money(o.total) + '</span>' +
                  '</div>';
                }).join('') : '<p class="text-xs text-slate-400 py-3 text-center">Sin visitas registradas</p>') +
              '</div>' +
            '</div>' +
          '</div>',
        footer: '<button data-edit class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Editar ficha</button>'
      });
    }

    function metrica(l, v) {
      return '<div class="p-2.5 rounded-xl bg-sand-50 dark:bg-slate-800/60">' +
        '<p class="text-[9px] uppercase tracking-wider text-slate-400 font-bold">' + l + '</p>' +
        '<p class="text-sm font-extrabold text-slate-700 dark:text-slate-200 mt-0.5 tabular-nums truncate">' + v + '</p></div>';
    }

    /* ---------------------- Modal crear/editar cliente --------------------- */
    function dialogoCliente(clienteId) {
      var c = clienteId ? cache.clients.filter(function (x) { return x.id === clienteId; })[0] : null;
      var prefs = c ? (c.preferencias || []).join(', ') : '';

      UI.modal({
        title: c ? 'Editar cliente' : 'Nuevo cliente',
        size: 'lg',
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'nombre', label: 'Nombre completo', type: 'text', value: c ? c.nombre : '', required: true },
          { name: 'telefono', label: 'Teléfono', type: 'text', value: c ? c.telefono : '' },
          { name: 'email', label: 'Correo electrónico', type: 'text', value: c ? c.email : '' },
          { name: 'visitas', label: 'Visitas registradas', type: 'number', min: 0, value: c ? (c.visitas || 0) : 0 },
          { name: 'gastoAcumulado', label: 'Gasto acumulado', type: 'money', value: c ? (c.gastoAcumulado || 0) : 0 },
          { name: 'preferencias', label: 'Preferencias', type: 'text', value: prefs, col: 2, help: 'Separadas por coma: mesa favorita, drink, horario...' },
          { name: 'alergias', label: 'Alergias / restricciones', type: 'text', value: c ? c.alergias : 'Ninguna', col: 2 },
          { name: 'notas', label: 'Notas internas', type: 'textarea', value: c ? c.notas : '', col: 2 },
          { name: 'vip', label: 'Cliente VIP', type: 'checkbox', value: c ? c.vip : false, col: 2 }
        ]) + '</div>',
        footer: (c ? '<button data-del class="px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/30 text-rose-600 text-sm font-semibold transition mr-auto">Eliminar</button>' : '') +
          '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
          '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Guardar</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          if (c) {
            mroot.querySelector('[data-del]').onclick = function () {
              UI.confirm('¿Eliminar a ' + c.nombre + ' de la base de clientes?', { danger: true, okText: 'Eliminar' }).then(function (ok) {
                if (!ok) return;
                API.crm.eliminar(c.id).then(function () {
                  closeFn(); UI.toast('Cliente eliminado', 'success'); cargar();
                });
              });
            };
          }
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            if (!d.nombre) { UI.toast('El nombre es obligatorio', 'error'); return; }
            d.visitas = Number(d.visitas) || 0;
            d.gastoAcumulado = Number(d.gastoAcumulado) || 0;
            d.preferencias = (d.preferencias || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
            var p = c ? API.crm.actualizar(c.id, d) : API.crm.crear(d);
            p.then(function () {
              closeFn(); UI.toast(c ? 'Cliente actualizado' : 'Cliente creado', 'success'); cargar();
            }).catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    /* ------------------------------ Top clientes ---------------------------- */
    function pintarTop() {
      var cont = document.getElementById('crm-top');
      if (!cont) return;
      var top = cache.clients.slice().sort(function (a, b) { return (b.gastoAcumulado || 0) - (a.gastoAcumulado || 0); }).slice(0, 6);
      if (!top.length) { cont.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">Sin clientes</p>'; return; }
      var max = top[0].gastoAcumulado || 1;
      cont.innerHTML = top.map(function (c, i) {
        var pct = Math.round(((c.gastoAcumulado || 0) / max) * 100);
        return '<div>' +
          '<div class="flex items-center gap-2 mb-1">' +
            '<span class="text-[10px] font-bold text-slate-400 w-4">' + (i + 1) + '</span>' +
            '<span class="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate flex-1">' + UI.escapeHtml(c.nombre) +
              (c.vip ? ' <span class="text-gold-500">★</span>' : '') + '</span>' +
            '<span class="text-xs font-bold text-ocean-600 dark:text-ocean-300 tabular-nums shrink-0">' + UI.money(c.gastoAcumulado) + '</span>' +
          '</div>' +
          '<div class="h-1.5 rounded-full bg-sand-100 dark:bg-slate-800 overflow-hidden ml-6">' +
            '<div class="h-full rounded-full bg-gradient-to-r from-ocean-400 to-ocean-600" style="width:' + pct + '%"></div>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    /* ------------------------------- Alergias ------------------------------ */
    function pintarAlergias() {
      var cont = document.getElementById('crm-alergias');
      if (!cont) return;
      var conAlergia = cache.clients.filter(function (c) { return c.alergias && c.alergias !== 'Ninguna'; });
      if (!conAlergia.length) {
        cont.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">Sin alergias registradas</p>';
        return;
      }
      cont.innerHTML = conAlergia.map(function (c) {
        return '<div class="flex items-start gap-2 p-2 rounded-lg bg-rose-50 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/50">' +
          '<svg class="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/></svg>' +
          '<div class="min-w-0">' +
            '<p class="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(c.nombre) + '</p>' +
            '<p class="text-[10px] text-rose-600 dark:text-rose-400">' + UI.escapeHtml(c.alergias) + '</p>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    /* ------------------------------- Eventos ------------------------------- */
    var busq = document.getElementById('crm-buscar');
    if (busq) busq.addEventListener('input', function () { busqueda = busq.value.trim(); pintarTabla(); });

    var btn = document.getElementById('btn-nuevo-cliente');
    if (btn) btn.addEventListener('click', function () { dialogoCliente(null); });

    cargar();
  }

  BC.Modules.crm = { render: render, mount: mount };
})(window.BC);
