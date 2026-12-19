/* ==========================================================================
   playa.js — Mapa Interactivo de Mesas y Reservaciones
   --------------------------------------------------------------------------
   - Vista por zonas (mesas, camastros, palapa) con código de colores por estado
   - Click en espacio: check-in, asignar cliente, consumo mínimo, abrir cuenta
   - Gestión de reservas futuras (fecha, hora, personas, anticipo)
   - Zonas editables (nombre, descripción, color, orden)
   ========================================================================== */
window.BC = window.BC || {};
BC.Modules = BC.Modules || {};

(function (BC) {
  'use strict';

  var UI = BC.UI, API = BC.API;

  var ESTADOS = [
    { id: 'disponible',    label: 'Disponible' },
    { id: 'ocupado',       label: 'Ocupado' },
    { id: 'reservado',     label: 'Reservado' },
    { id: 'mantenimiento', label: 'Mantenimiento' }
  ];

  /* Colores predefinidos para zonas */
  var ZONA_COLORES = [
    '#c89b4a', '#2789b0', '#22a06b', '#e0474c', '#7c5cbf',
    '#f97316', '#06b6d4', '#84cc16', '#ec4899', '#6366f1'
  ];

  /* Iconos predefinidos para zonas */
  var ZONA_ICONOS = ['palm', 'wave', 'palapa', 'building', 'umbrella', 'sun', 'mountain', 'anchor', 'sparkles', 'crown'];

  /* Estado local de filtros */
  var filtros = { zona: 'todas', estado: 'todas', busqueda: '' };

  /* --------------------------------- Render -------------------------------- */
  function render() {
    var legend = ESTADOS.map(function (e) {
      return '<button data-filtro-estado="' + e.id + '" class="legend-chip flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition">' +
        '<span class="w-2.5 h-2.5 rounded-full" style="background:' + estadoColor(e.id) + '"></span>' + e.label + '</button>';
    }).join('');

    return '' +
      '<div class="grid grid-cols-1 xl:grid-cols-4 gap-4">' +
        /* ----------------------- Panel de zonas y filtros ------------------- */
        '<div class="xl:col-span-3 space-y-4">' +
          '<div class="surface rounded-2xl p-4">' +
            '<div class="flex flex-wrap items-center gap-3">' +
              '<div class="relative flex-1 min-w-[200px]">' +
                '<svg class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>' +
                '<input id="buscar-espacio" type="search" placeholder="Buscar espacio o cliente…" class="field pl-9">' +
              '</div>' +
              '<select id="filtro-zona" class="field w-auto min-w-[170px]">' +
                '<option value="todas">Todas las zonas</option>' +
              '</select>' +
              '<button id="btn-gestionar-zonas" class="px-3 py-1.5 rounded-lg bg-sand-100 dark:bg-slate-800 hover:bg-ocean-50 dark:hover:bg-ocean-900/30 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition flex items-center gap-1.5">' +
                '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>' +
                'Gestionar zonas' +
              '</button>' +
              '<div class="flex flex-wrap gap-1.5" id="legend-estados">' + legend + '</div>' +
            '</div>' +
          '</div>' +
          '<div id="mapa-zonas" class="space-y-4">' +
            '<div class="surface rounded-2xl p-5 animate-pulse"><div class="h-40 bg-sand-100 dark:bg-slate-800 rounded-xl"></div></div>' +
          '</div>' +
        '</div>' +

        /* ------------------------- Panel lateral -------------------------- */
        '<div class="space-y-4">' +
          '<div class="surface rounded-2xl p-4">' +
            '<div class="flex items-center justify-between mb-3">' +
              '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Reservas</h2>' +
              '<button id="btn-nueva-reserva" class="px-2.5 py-1.5 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-[11px] font-bold transition">+ Nueva</button>' +
            '</div>' +
            '<div class="flex gap-1.5 mb-3" id="tabs-reservas">' +
              '<button data-rtab="hoy" class="rtab flex-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition">Hoy</button>' +
              '<button data-rtab="proximas" class="rtab flex-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition">Próximas</button>' +
              '<button data-rtab="todas" class="rtab flex-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition">Todas</button>' +
            '</div>' +
            '<div id="lista-reservas" class="space-y-2 max-h-[420px] overflow-y-auto scroll-thin pr-1">' +
              '<div class="h-24 animate-pulse bg-sand-100 dark:bg-slate-800 rounded-xl"></div>' +
            '</div>' +
          '</div>' +

          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Resumen de ocupación</h2>' +
            '<div id="resumen-ocupacion" class="space-y-2.5"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function estadoColor(id) {
    return { disponible: '#22a06b', ocupado: '#e0474c', reservado: '#e2a33c', mantenimiento: '#94a3b8' }[id] || '#94a3b8';
  }

  /* -------------------------------- Montaje -------------------------------- */
  function mount(root) {
    var tabReservas = 'hoy';
    var cache = { zonas: [], espacios: [], clients: [], employees: [] };

    function refrescar() {
      Promise.all([API.playa.espaciosPorZona(), API.list('clients'), API.list('employees')])
        .then(function (r) {
          cache.zonas = r[0];
          cache.clientes = r[1];
          cache.employees = r[2];
          cache.espacios = [];
          cache.zonas.forEach(function (z) { cache.espacios = cache.espacios.concat(z.espacios); });
          pintarZonas();
          pintarReservas();
          pintarResumen();
          var sel = document.getElementById('filtro-zona');
          if (sel && sel.options.length <= 1) {
            cache.zonas.forEach(function (z) {
              var o = document.createElement('option');
              o.value = z.id; o.textContent = z.nombre;
              sel.appendChild(o);
            });
          }
        });
    }

    /* ------------------------------ Pintar mapa ---------------------------- */
    function pintarZonas() {
      var cont = document.getElementById('mapa-zonas');
      if (!cont) return;

      var visibles = cache.zonas.filter(function (z) {
        return filtros.zona === 'todas' || z.id === filtros.zona;
      });

      if (!visibles.length) {
        cont.innerHTML = '<div class="surface rounded-2xl p-8 text-center text-sm text-slate-400">No hay zonas para mostrar</div>';
        return;
      }

      cont.innerHTML = visibles.map(function (z) {
        var espacios = z.espacios.filter(function (sp) {
          if (filtros.estado !== 'todas' && sp.estado !== filtros.estado) return false;
          if (filtros.busqueda) {
            var q = filtros.busqueda.toLowerCase();
            var cli = sp.clienteId ? cache.clientes.filter(function (c) { return c.id === sp.clienteId; })[0] : null;
            var hayCli = cli && (cli.nombre || '').toLowerCase().indexOf(q) >= 0;
            if (sp.nombre.toLowerCase().indexOf(q) < 0 && !hayCli) return false;
          }
          return true;
        });

        var conteo = { disponible: 0, ocupado: 0, reservado: 0, mantenimiento: 0 };
        z.espacios.forEach(function (s) { conteo[s.estado] = (conteo[s.estado] || 0) + 1; });

        return '<div class="surface rounded-2xl p-4 sm:p-5">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mb-4">' +
            '<div class="flex items-center gap-2.5">' +
              '<span class="w-2.5 h-8 rounded-full" style="background:' + z.zona.color + '"></span>' +
              '<div>' +
                '<h3 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] leading-tight">' + UI.escapeHtml(z.zona.nombre) + '</h3>' +
                '<p class="text-[11px] text-slate-400">' + UI.escapeHtml(z.zona.descripcion) + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="flex flex-wrap gap-1.5">' +
              ESTADOS.map(function (e) {
                if (!conteo[e.id]) return '';
                return '<span class="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-sand-100 dark:bg-slate-800 px-2 py-1 rounded-md">' +
                  '<span class="w-1.5 h-1.5 rounded-full" style="background:' + estadoColor(e.id) + '"></span>' + conteo[e.id] + '</span>';
              }).join('') +
            '</div>' +
          '</div>' +
          (espacios.length
            ? '<div class="beach-grid">' + espacios.map(celdaEspacio).join('') + '</div>'
            : '<p class="text-xs text-slate-400 py-6 text-center">Sin espacios que coincidan con el filtro</p>') +
        '</div>';
      }).join('');

      cont.querySelectorAll('[data-espacio]').forEach(function (el) {
        el.addEventListener('click', function () { abrirEspacio(el.getAttribute('data-espacio')); });
      });
    }

    function celdaEspacio(sp) {
      var cli = sp.clienteId ? cache.clientes.filter(function (c) { return c.id === sp.clienteId; })[0] : null;
      var meta = cli ? UI.escapeHtml(cli.nombre.split(' ')[0]) : (sp.tipo === 'mesa' ? sp.capacidad + ' pers.' : UI.money(sp.tarifa));
      return '<div class="space-cell" data-estado="' + sp.estado + '" data-espacio="' + sp.id + '" title="' + UI.escapeHtml(sp.nombre) + '">' +
        '<span class="dot"></span>' +
        '<p class="code">' + UI.escapeHtml(sp.nombre) + '</p>' +
        '<p class="meta truncate">' + meta + '</p>' +
      '</div>';
    }

    /* ---------------------------- Modal de espacio ------------------------- */
    function abrirEspacio(spaceId) {
      var sp = cache.espacios.filter(function (s) { return s.id === spaceId; })[0];
      if (!sp) return;
      var cli = sp.clienteId ? cache.clientes.filter(function (c) { return c.id === sp.clienteId; })[0] : null;
      var zona = cache.zonas.filter(function (z) { return z.zona.id === sp.zona; })[0];

      var acciones = '';
      if (sp.estado === 'disponible') {
        acciones =
          '<button data-accion="checkin" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition">Check-in rápido</button>' +
          '<button data-accion="reservar" class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Reservar</button>' +
          '<button data-accion="mantenimiento" class="px-3.5 py-2 rounded-lg bg-slate-600 hover:bg-slate-700 text-white text-sm font-semibold transition">Mantenimiento</button>';
      } else if (sp.estado === 'ocupado') {
        acciones =
          '<button data-accion="cuenta" class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Abrir cuenta / Comanda</button>' +
          '<button data-accion="minspend" class="px-3.5 py-2 rounded-lg bg-gold-500 hover:bg-gold-600 text-white text-sm font-semibold transition">Consumo mínimo</button>' +
          '<button data-accion="checkout" class="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition">Check-out</button>';
      } else if (sp.estado === 'reservado') {
        acciones =
          '<button data-accion="checkin" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition">Check-in</button>' +
          '<button data-accion="liberar" class="px-3.5 py-2 rounded-lg bg-slate-600 hover:bg-slate-700 text-white text-sm font-semibold transition">Liberar espacio</button>';
      } else {
        acciones = '<button data-accion="liberar" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition">Liberar espacio</button>';
      }

      var body =
        '<div class="space-y-4">' +
          '<div class="flex items-center gap-3 p-3 rounded-xl bg-sand-100 dark:bg-slate-800/60">' +
            '<div class="w-10 h-10 rounded-xl grid place-items-center text-white font-bold shrink-0" style="background:' + (zona ? zona.zona.color : '#2789b0') + '">' +
              UI.escapeHtml(sp.nombre.slice(0, 2)) + '</div>' +
            '<div class="min-w-0 flex-1">' +
              '<p class="font-semibold text-slate-800 dark:text-slate-100">' + UI.escapeHtml(sp.nombre) + '</p>' +
              '<p class="text-[11px] text-slate-400">' + UI.escapeHtml(zona ? zona.zona.nombre : '') + ' · ' + sp.capacidad + ' personas</p>' +
            '</div>' +
            '<span class="state-chip" data-estado="' + sp.estado + '">' + sp.estado.charAt(0).toUpperCase() + sp.estado.slice(1) + '</span>' +
          '</div>' +

          '<div class="grid grid-cols-2 gap-3 text-sm">' +
            '<div><p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Tarifa base</p>' +
              '<p class="font-semibold text-slate-700 dark:text-slate-200">' + (sp.tarifa ? UI.money(sp.tarifa) : 'Sin tarifa') + '</p></div>' +
            '<div><p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Consumo mínimo</p>' +
              '<p class="font-semibold text-slate-700 dark:text-slate-200">' + (sp.minConsumo ? UI.money(sp.minConsumo) : '—') + '</p></div>' +
            '<div><p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Entrada</p>' +
              '<p class="font-semibold text-slate-700 dark:text-slate-200">' + (sp.horaEntrada ? UI.hora(sp.horaEntrada) : '—') + '</p></div>' +
            '<div><p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Cliente</p>' +
              '<p class="font-semibold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(cli ? cli.nombre : '—') + '</p></div>' +
          '</div>' +

          (sp.amenidades && sp.amenidades.length
            ? '<div><p class="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-1.5">Amenidades</p>' +
              '<div class="flex flex-wrap gap-1.5">' + sp.amenidades.map(function (a) {
                return '<span class="px-2 py-0.5 rounded-md bg-ocean-50 dark:bg-ocean-900/30 text-ocean-700 dark:text-ocean-300 text-[10px] font-semibold">' + UI.escapeHtml(a) + '</span>';
              }).join('') + '</div></div>'
            : '') +
        '</div>';

      var close = UI.modal({
        title: 'Espacio ' + sp.nombre,
        body: body,
        footer: acciones,
        onMount: function (mroot) {
          mroot.querySelectorAll('[data-accion]').forEach(function (btn) {
            btn.addEventListener('click', function () {
              var acc = btn.getAttribute('data-accion');
              close();
              if (acc === 'checkin') dialogoCheckIn(sp);
              else if (acc === 'checkout') confirmarCheckout(sp);
              else if (acc === 'reservar') dialogoReserva(sp);
              else if (acc === 'cuenta') dialogoAbrirCuenta(sp);
              else if (acc === 'minspend') dialogoMinConsumo(sp);
              else if (acc === 'mantenimiento') cambiarEstado(sp, 'mantenimiento');
              else if (acc === 'liberar') cambiarEstado(sp, 'disponible');
            });
          });
        }
      });
    }

    /* --------------------------- Check-in cliente -------------------------- */
    function dialogoCheckIn(sp) {
      var opciones = [{ value: '', label: '— Sin asignar —' }].concat(
        cache.clients.map(function (c) { return { value: c.id, label: c.nombre + (c.vip ? '  ★' : '') }; })
      );
      var campos = [
        { name: 'clienteId', label: 'Cliente', type: 'select', options: opciones, value: sp.clienteId || '' },
        { name: 'consumo', label: 'Consumo registrado', type: 'money', value: sp.consumoAcumulado || 0 },
        { name: 'meseroId', label: 'Mesero responsable', type: 'select', value: '',
          options: [{ value: '', label: '— Sin asignar —' }].concat(
            cache.employees.filter(function (e) { return e.rol === 'Mesero' || e.rol === 'Bartender'; })
              .map(function (e) { return { value: e.id, label: e.nombre }; })) },
        { name: 'notas', label: 'Notas', type: 'textarea', value: sp.notas || '', col: 2, placeholder: 'Preferencias, alergias, número de mesa...' }
      ];
      UI.modal({
        title: 'Check-in · ' + sp.nombre,
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields(campos) + '</div>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition">Confirmar check-in</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            API.playa.checkIn(sp.id, { clienteId: d.clienteId || null, consumo: d.consumo || 0 })
              .then(function () { closeFn(); UI.toast('Check-in registrado en ' + sp.nombre, 'success'); refrescar(); emitChange(); })
              .catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    function confirmarCheckout(sp) {
      UI.confirm('¿Liberar ' + sp.nombre + ' y cerrar su cuenta? Se marcarán como disponible.', { okText: 'Hacer check-out', danger: true })
        .then(function (ok) {
          if (!ok) return;
          API.playa.checkOut(sp.id)
            .then(function () { UI.toast('Check-out de ' + sp.nombre + ' realizado', 'success'); refrescar(); emitChange(); })
            .catch(function (e) { UI.toast(e.message, 'error'); });
        });
    }

    function cambiarEstado(sp, estado) {
      API.playa.cambiarEstado(sp.id, estado)
        .then(function () { UI.toast(sp.nombre + ' → ' + estado, 'success'); refrescar(); emitChange(); })
        .catch(function (e) { UI.toast(e.message, 'error'); });
    }

    /* ------------------------- Consumo mínimo / cuenta -------------------- */
    function dialogoMinConsumo(sp) {
      UI.modal({
        title: 'Consumo mínimo · ' + sp.nombre,
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'minConsumo', label: 'Consumo mínimo requerido', type: 'money', value: sp.minConsumo || 0 },
          { name: 'consumo', label: 'Consumo acumulado actual', type: 'money', value: sp.consumoAcumulado || 0 }
        ]) + '</div>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-gold-500 hover:bg-gold-600 text-white text-sm font-semibold transition">Guardar</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            API.update('spaces', sp.id, { minConsumo: d.minConsumo || 0, consumoAcumulado: d.consumo || 0 })
              .then(function () { closeFn(); UI.toast('Consumo mínimo actualizado', 'success'); refrescar(); });
          };
        }
      });
    }

    function dialogoAbrirCuenta(sp) {
      API.pos.comandasAbiertas().then(function (abiertas) {
        var yaExiste = abiertas.filter(function (o) { return o.espacio === sp.id; })[0];
        if (yaExiste) {
          UI.toast('Ya existe la comanda ' + yaExiste.folio + ' para ' + sp.nombre, 'warn');
          location.hash = '#/pos';
          return;
        }
        UI.modal({
          title: 'Abrir cuenta · ' + sp.nombre,
          body: '<p class="text-sm text-slate-600 dark:text-slate-300 mb-3">Se creará una comanda abierta asociada a este espacio para que puedas agregar productos en el POS.</p>' +
                '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
              { name: 'clienteId', label: 'Cliente', type: 'select', value: sp.clienteId || '',
                options: [{ value: '', label: '— Sin asignar —' }].concat(cache.clients.map(function (c) { return { value: c.id, label: c.nombre }; })) },
              { name: 'meseroId', label: 'Mesero', type: 'select', value: '',
                options: [{ value: '', label: '— Sin asignar —' }].concat(
                  cache.employees.filter(function (e) { return e.rol === 'Mesero' || e.rol === 'Bartender'; }).map(function (e) { return { value: e.id, label: e.nombre }; })) }
            ]) + '</div>',
          footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                  '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Abrir comanda</button>',
          onMount: function (mroot, closeFn) {
            mroot.querySelector('[data-cancel]').onclick = closeFn;
            mroot.querySelector('[data-save]').onclick = function () {
              var d = UI.readForm(mroot);
              API.pos.crearComanda({ espacio: sp.id, clienteId: d.clienteId || null, meseroId: d.meseroId || null })
                .then(function () {
                  closeFn();
                  UI.toast('Comanda abierta para ' + sp.nombre, 'success');
                  refrescar(); emitChange();
                })
                .catch(function (e) { UI.toast(e.message, 'error'); });
            };
          }
        });
      });
    }

    /* -------------------------- Gestión de reservas ------------------------ */
    function dialogoReserva(espacio, reservaExistente) {
      var esp = espacio || cache.espacios.filter(function (s) { return s.id === (reservaExistente ? reservaExistente.espacio : ''); })[0];
      var opcionesEspacio = cache.espacios.map(function (s) {
        return { value: s.id, label: s.nombre + ' · ' + (zonaNombre(s.zona)) };
      });
      var opcionesCliente = cache.clients.map(function (c) { return { value: c.id, label: c.nombre + (c.vip ? '  ★' : '') }; });
      opcionesCliente.unshift({ value: '', label: '— Cliente nuevo / walk-in —' });

      var campos = [
        { name: 'espacio', label: 'Espacio', type: 'select', options: opcionesEspacio, value: esp ? esp.id : (reservaExistente ? reservaExistente.espacio : ''), required: true },
        { name: 'clienteId', label: 'Cliente', type: 'select', options: opcionesCliente, value: reservaExistente ? reservaExistente.clienteId : (esp ? esp.clienteId : '') },
        { name: 'personas', label: 'Número de personas', type: 'number', min: 1, max: 20, value: reservaExistente ? reservaExistente.personas : 2 },
        { name: 'fecha', label: 'Fecha', type: 'date', value: reservaExistente ? reservaExistente.fecha : UI.hoy() },
        { name: 'hora', label: 'Hora', type: 'time', value: reservaExistente ? reservaExistente.hora : '12:00' },
        { name: 'anticipo', label: 'Depósito / Anticipo', type: 'money', value: reservaExistente ? reservaExistente.anticipo : 0 },
        { name: 'estado', label: 'Estado', type: 'select', value: reservaExistente ? reservaExistente.estado : 'pendiente',
          options: [{ value: 'pendiente', label: 'Pendiente' }, { value: 'confirmada', label: 'Confirmada' }, { value: 'cancelada', label: 'Cancelada' }] },
        { name: 'notas', label: 'Notas', type: 'textarea', col: 2, value: reservaExistente ? reservaExistente.notas : '', placeholder: 'Motivo, menú especial, alergias...' }
      ];

      UI.modal({
        title: reservaExistente ? 'Editar reserva' : 'Nueva reserva',
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields(campos) + '</div>',
        footer: (reservaExistente ? '<button data-del class="px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/30 text-rose-600 text-sm font-semibold transition mr-auto">Eliminar</button>' : '') +
          '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
          '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Guardar reserva</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          if (reservaExistente) {
            mroot.querySelector('[data-del]').onclick = function () {
              UI.confirm('¿Eliminar esta reserva?', { danger: true, okText: 'Eliminar' }).then(function (ok) {
                if (!ok) return;
                API.playa.eliminarReserva(reservaExistente.id).then(function () {
                  closeFn(); UI.toast('Reserva eliminada', 'success'); refrescar(); emitChange();
                });
              });
            };
          }
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            if (!d.espacio) { UI.toast('Selecciona un espacio', 'error'); return; }
            d.personas = Number(d.personas) || 1;
            d.anticipo = Number(d.anticipo) || 0;
            var p;
            if (reservaExistente) p = API.playa.actualizarReserva(reservaExistente.id, d);
            else p = API.playa.crearReserva(d);
            p.then(function () {
              closeFn();
              UI.toast(reservaExistente ? 'Reserva actualizada' : 'Reserva creada', 'success');
              refrescar(); emitChange();
            }).catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    function zonaNombre(zid) {
      var z = cache.zonas.filter(function (x) { return x.zona.id === zid; })[0];
      return z ? z.zona.nombre : zid;
    }

    function pintarReservas() {
      var cont = document.getElementById('lista-reservas');
      if (!cont) return;
      var hoy = UI.hoy();

      API.list('reservations').then(function (rs) {
        var filtradas = rs.filter(function (r) {
          if (r.estado === 'cancelada' && tabReservas !== 'todas') return false;
          if (tabReservas === 'hoy') return r.fecha === hoy;
          if (tabReservas === 'proximas') return r.fecha > hoy;
          return true;
        }).sort(function (a, b) {
          return (a.fecha + a.hora).localeCompare(b.fecha + b.hora);
        });

        if (!filtradas.length) {
          cont.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">Sin reservas en esta vista</p>';
          return;
        }

        cont.innerHTML = filtradas.map(function (r) {
          var sp = cache.espacios.filter(function (s) { return s.id === r.espacio; })[0];
          var cli = cache.clientes.filter(function (c) { return c.id === r.clienteId; })[0];
          var estadoChip = r.estado === 'confirmada' ? 'data-estado="disponible"'
            : r.estado === 'cancelada' ? 'data-estado="mantenimiento"' : 'data-estado="reservado"';
          return '<div class="p-2.5 rounded-xl border border-sand-200/70 dark:border-slate-700/70 hover:border-ocean-300 dark:hover:border-ocean-700 transition group">' +
            '<div class="flex items-start gap-2.5">' +
              '<div class="w-10 shrink-0 text-center bg-ocean-50 dark:bg-ocean-900/30 rounded-lg py-1">' +
                '<p class="text-[9px] uppercase font-bold text-ocean-600 dark:text-ocean-300">' + UI.escapeHtml(mesCorto(r.fecha)) + '</p>' +
                '<p class="text-sm font-extrabold text-slate-700 dark:text-slate-200 leading-none">' + diaNum(r.fecha) + '</p>' +
              '</div>' +
              '<div class="min-w-0 flex-1">' +
                '<p class="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(cli ? cli.nombre : 'Walk-in') + '</p>' +
                '<p class="text-[11px] text-slate-400">' + UI.escapeHtml(r.hora) + ' · ' + r.personas + ' pers. · ' + UI.escapeHtml(sp ? sp.nombre : '—') + '</p>' +
                (r.anticipo ? '<p class="text-[11px] text-gold-600 dark:text-gold-400 font-semibold">Anticipo ' + UI.money(r.anticipo) + '</p>' : '') +
              '</div>' +
              '<span class="state-chip ' + estadoChip + '">' + r.estado.charAt(0).toUpperCase() + r.estado.slice(1) + '</span>' +
            '</div>' +
            '<div class="flex gap-1.5 mt-2 opacity-0 group-hover:opacity-100 transition">' +
              '<button data-edit="' + r.id + '" class="flex-1 px-2 py-1 rounded-md bg-sand-100 dark:bg-slate-800 hover:bg-ocean-100 dark:hover:bg-ocean-900/40 text-[10px] font-bold text-slate-600 dark:text-slate-300 transition">Editar</button>' +
              (r.estado !== 'cancelada' ? '<button data-checkin="' + r.id + '" class="flex-1 px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 transition">Check-in</button>' : '') +
            '</div>' +
          '</div>';
        }).join('');

        cont.querySelectorAll('[data-edit]').forEach(function (b) {
          b.addEventListener('click', function () {
            var r = rs.filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0];
            if (r) dialogoReserva(null, r);
          });
        });
        cont.querySelectorAll('[data-checkin]').forEach(function (b) {
          b.addEventListener('click', function () {
            var r = rs.filter(function (x) { return x.id === b.getAttribute('data-checkin'); })[0];
            if (!r) return;
            var sp = cache.espacios.filter(function (s) { return s.id === r.espacio; })[0];
            if (!sp) { UI.toast('El espacio ya no existe', 'error'); return; }
            API.playa.checkIn(sp.id, { clienteId: r.clienteId })
              .then(function () {
                UI.toast('Check-in de ' + sp.nombre + ' por reserva', 'success');
                refrescar(); emitChange();
              })
              .catch(function (e) { UI.toast(e.message, 'error'); });
          });
        });
      });
    }

    function diaNum(iso) { var d = new Date(iso + 'T12:00:00'); return d.getDate(); }
    function mesCorto(iso) {
      var d = new Date(iso + 'T12:00:00');
      return d.toLocaleDateString('es-MX', { month: 'short' }).replace('.', '').toUpperCase();
    }

    /* ------------------------------ Resumen -------------------------------- */
    function pintarResumen() {
      var cont = document.getElementById('resumen-ocupacion');
      if (!cont) return;
      var total = cache.espacios.length;
      var conteo = { disponible: 0, ocupado: 0, reservado: 0, mantenimiento: 0 };
      cache.espacios.forEach(function (s) { conteo[s.estado] = (conteo[s.estado] || 0) + 1; });

      cont.innerHTML = ESTADOS.map(function (e) {
        var pct = total ? Math.round((conteo[e.id] / total) * 100) : 0;
        return '<div>' +
          '<div class="flex items-center justify-between text-xs mb-1">' +
            '<span class="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">' +
              '<span class="w-2 h-2 rounded-full" style="background:' + estadoColor(e.id) + '"></span>' + e.label + '</span>' +
            '<span class="font-bold text-slate-700 dark:text-slate-200 tabular-nums">' + conteo[e.id] + ' <span class="text-slate-400 font-normal">(' + pct + '%)</span></span>' +
          '</div>' +
          '<div class="h-1.5 rounded-full bg-sand-100 dark:bg-slate-800 overflow-hidden">' +
            '<div class="h-full rounded-full" style="width:' + pct + '%;background:' + estadoColor(e.id) + '"></div>' +
          '</div>' +
        '</div>';
      }).join('') +
      '<div class="pt-2 mt-1 border-t border-sand-200 dark:border-slate-700 flex justify-between text-xs">' +
        '<span class="text-slate-500 dark:text-slate-400">Total de espacios</span>' +
        '<span class="font-bold text-slate-700 dark:text-slate-200 tabular-nums">' + total + '</span>' +
      '</div>';
    }

    /* ------------------------------- Eventos ------------------------------- */
    function emitChange() { window.dispatchEvent(new CustomEvent('bc:data-changed')); }

    var searchInput = document.getElementById('buscar-espacio');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        filtros.busqueda = searchInput.value.trim();
        pintarZonas();
      });
    }

    var selZona = document.getElementById('filtro-zona');
    if (selZona) {
      selZona.addEventListener('change', function () { filtros.zona = selZona.value; pintarZonas(); });
    }

    root.querySelectorAll('[data-filtro-estado]').forEach(function (b) {
      b.addEventListener('click', function () {
        filtros.estado = b.getAttribute('data-filtro-estado');
        pintarZonas();
        root.querySelectorAll('[data-filtro-estado]').forEach(function (x) {
          var act = x === b;
          x.classList.toggle('bg-ocean-600', act);
          x.classList.toggle('text-white', act);
          x.classList.toggle('bg-sand-100', !act);
          x.classList.toggle('dark:bg-slate-800', !act);
          x.classList.toggle('text-slate-600', !act);
          x.classList.toggle('dark:text-slate-300', !act);
        });
      });
    });

    root.querySelectorAll('[data-rtab]').forEach(function (b) {
      b.addEventListener('click', function () {
        tabReservas = b.getAttribute('data-rtab');
        root.querySelectorAll('[data-rtab]').forEach(function (x) {
          var act = x === b;
          x.classList.toggle('bg-ocean-600', act);
          x.classList.toggle('text-white', act);
          x.classList.toggle('bg-sand-100', !act);
          x.classList.toggle('dark:bg-slate-800', !act);
          x.classList.toggle('text-slate-600', !act);
          x.classList.toggle('dark:text-slate-300', !act);
        });
        pintarReservas();
      });
    });

    var btnNueva = document.getElementById('btn-nueva-reserva');
    if (btnNueva) btnNueva.addEventListener('click', function () { dialogoReserva(null); });

    /* ------------------------ Gestión de zonas ------------------------ */
    var btnGestionarZonas = document.getElementById('btn-gestionar-zonas');
    if (btnGestionarZonas) btnGestionarZonas.addEventListener('click', dialogoGestionarZonas);

    refrescar();
  }

  /* ======================== Diálogo: Gestionar Zonas ======================= */
  function dialogoGestionarZonas() {
    API.playa.listarZonas().then(function (zonas) {
      var filas = zonas.map(function (z) {
        var opcionesColor = ZONA_COLORES.map(function (c) {
          return '<option value="' + c + '"' + (c === z.color ? ' selected' : '') + ' style="background:' + c + ';color:' + (c === '#c89b4a' || c === '#2789b0' ? '#fff' : '#000') + '">' + c + '</option>';
        }).join('');
        var opcionesIcono = ZONA_ICONOS.map(function (i) {
          return '<option value="' + i + '"' + (i === z.icono ? ' selected' : '') + '>' + i + '</option>';
        }).join('');
        return '<div class="p-3 rounded-xl bg-sand-50 dark:bg-slate-800/50 border border-sand-200/50 dark:border-slate-700/50" data-zid="' + z.id + '">' +
          '<div class="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">' +
            '<div><label class="field-label">Nombre</label><input type="text" name="nombre" value="' + UI.escapeHtml(z.nombre) + '" class="field" required></div>' +
            '<div><label class="field-label">Descripción</label><input type="text" name="descripcion" value="' + UI.escapeHtml(z.descripcion || '') + '" class="field"></div>' +
            '<div><label class="field-label">Color</label><select name="color" class="field">' + opcionesColor + '</select></div>' +
            '<div><label class="field-label">Icono</label><select name="icono" class="field">' + opcionesIcono + '</select></div>' +
            '<div><label class="field-label">Orden</label><input type="number" name="orden" value="' + (z.orden || 0) + '" class="field" min="0" step="1"></div>' +
          '</div>' +
          '<div class="flex justify-end gap-2 mt-3 pt-3 border-t border-sand-200/50 dark:border-slate-700/50">' +
            '<button data-eliminar class="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/30 text-rose-600 text-sm font-semibold transition">Eliminar zona</button>' +
            '<button data-guardar class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition">Guardar</button>' +
          '</div>' +
        '</div>';
      }).join('');

      var modalHtml =
        '<div class="space-y-4 max-h-[70vh] overflow-y-auto">' +
          '<p class="text-sm text-slate-600 dark:text-slate-300">Edita el nombre, descripción, color, icono y orden de cada zona. Los cambios se aplican al instante.</p>' +
          '<div id="zonas-lista" class="space-y-3">' + filas + '</div>' +
          '<div class="pt-2 border-t border-sand-200 dark:border-slate-700">' +
            '<button id="btn-nueva-zona" class="w-full px-4 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition flex items-center justify-center gap-2">' +
              '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>' +
              'Añadir zona' +
            '</button>' +
          '</div>' +
        '</div>';

      var close = UI.modal({
        title: 'Gestionar zonas',
        body: modalHtml,
        footer: '<button data-cerrar class="px-4 py-2 rounded-lg bg-sand-100 dark:bg-slate-800 hover:bg-sand-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold transition">Cerrar</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cerrar]').onclick = closeFn;

          // Guardar cambios de zona existente
          mroot.querySelectorAll('[data-guardar]').forEach(function (btn) {
            btn.onclick = function () {
              var contenedor = btn.closest('[data-zid]');
              var zid = contenedor.getAttribute('data-zid');
              var data = {
                nombre: contenedor.querySelector('[name=nombre]').value.trim(),
                descripcion: contenedor.querySelector('[name=descripcion]').value.trim(),
                color: contenedor.querySelector('[name=color]').value,
                icono: contenedor.querySelector('[name=icono]').value,
                orden: parseInt(contenedor.querySelector('[name=orden]').value, 10) || 0
              };
              if (!data.nombre) { UI.toast('El nombre es obligatorio', 'error'); return; }
              API.playa.actualizarZona(zid, data)
                .then(function () { UI.toast('Zona actualizada', 'success'); closeFn(); refrescar(); emitChange(); })
                .catch(function (e) { UI.toast(e.message, 'error'); });
            };
          });

          // Eliminar zona
          mroot.querySelectorAll('[data-eliminar]').forEach(function (btn) {
            btn.onclick = function () {
              var contenedor = btn.closest('[data-zid]');
              var zid = contenedor.getAttribute('data-zid');
              var zNombre = contenedor.querySelector('[name=nombre]').value;
              UI.confirm('¿Eliminar la zona "' + zNombre + '" y TODAS sus mesas, reservas y comandas abiertas?', { danger: true, okText: 'Eliminar todo' })
                .then(function (ok) {
                  if (!ok) return;
                  API.playa.eliminarZona(zid)
                    .then(function () { UI.toast('Zona eliminada', 'success'); closeFn(); refrescar(); emitChange(); })
                    .catch(function (e) { UI.toast(e.message, 'error'); });
                });
            };
          });

          // Nueva zona
          mroot.querySelector('#btn-nueva-zona').onclick = function () {
            var nuevaId = 'z_new_' + Date.now().toString(36);
            var html =
              '<div class="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-800/50 animate-bc-scale-in" data-zid="' + nuevaId + '">' +
                '<div class="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">' +
                  '<div><label class="field-label">Nombre</label><input type="text" name="nombre" placeholder="Ej: Zona 1" class="field" required></div>' +
                  '<div><label class="field-label">Descripción</label><input type="text" name="descripcion" placeholder="Ej: Mesas principales" class="field"></div>' +
                  '<div><label class="field-label">Color</label><select name="color" class="field">' +
                    ZONA_COLORES.map(function (c) { return '<option value="' + c + '">' + c + '</option>'; }).join('') +
                  '</select></div>' +
                  '<div><label class="field-label">Icono</label><select name="icono" class="field">' +
                    ZONA_ICONOS.map(function (i) { return '<option value="' + i + '">' + i + '</option>'; }).join('') +
                  '</select></div>' +
                  '<div><label class="field-label">Orden</label><input type="number" name="orden" value="0" class="field" min="0" step="1"></div>' +
                '</div>' +
                '<div class="flex justify-end gap-2 mt-3 pt-3 border-t border-emerald-200/50 dark:border-emerald-800/50">' +
                  '<button data-cancelar class="px-3 py-1.5 rounded-lg bg-sand-100 dark:bg-slate-800 hover:bg-sand-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold transition">Cancelar</button>' +
                  '<button data-crear class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition">Crear zona</button>' +
                '</div>' +
              '</div>';
            var lista = mroot.querySelector('#zonas-lista');
            lista.insertAdjacentHTML('afterbegin', html);

            var nuevoCont = lista.querySelector('[data-zid="' + nuevaId + '"]');
            nuevoCont.querySelector('[data-cancelar]').onclick = function () { nuevoCont.remove(); };
            nuevoCont.querySelector('[data-crear]').onclick = function () {
              var data = {
                nombre: nuevoCont.querySelector('[name=nombre]').value.trim(),
                descripcion: nuevoCont.querySelector('[name=descripcion]').value.trim(),
                color: nuevoCont.querySelector('[name=color]').value,
                icono: nuevoCont.querySelector('[name=icono]').value,
                orden: parseInt(nuevoCont.querySelector('[name=orden]').value, 10) || 0
              };
              if (!data.nombre) { UI.toast('El nombre es obligatorio', 'error'); return; }
              API.playa.crearZona(data)
                .then(function () { UI.toast('Zona creada', 'success'); closeFn(); refrescar(); emitChange(); })
                .catch(function (e) { UI.toast(e.message, 'error'); });
            };
          };
        }
      });
    });
  }

  BC.Modules.playa = { render: render, mount: mount };
})(window.BC);
