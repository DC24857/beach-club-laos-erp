/* ==========================================================================
   personal.js — Gestión de Personal y Turnos (RRHH)
   --------------------------------------------------------------------------
   - Directorio de empleados por rol y zona asignada
   - Check-in / check-out de turno con cálculo de horas
   - Propinas y comisiones acumuladas por mesero
   ========================================================================== */
window.BC = window.BC || {};
BC.Modules = BC.Modules || {};

(function (BC) {
  'use strict';

  var UI = BC.UI, API = BC.API;

  var ROLES = ['Gerente', 'Hostess', 'Mesero', 'Bartender', 'Cocina', 'Seguridad'];
  var filtroRol = 'todos';

  /* --------------------------------- Render -------------------------------- */
  function render() {
    return '' +
      '<div class="grid grid-cols-1 xl:grid-cols-4 gap-4">' +
        '<div class="xl:col-span-3 space-y-4">' +
          '<div id="rrhh-metrics" class="grid grid-cols-2 sm:grid-cols-4 gap-3">' +
            '<div class="surface rounded-2xl p-4 animate-pulse"><div class="h-3 w-20 bg-sand-200 rounded"></div></div>'.repeat(4) +
          '</div>' +

          '<div class="surface rounded-2xl p-4">' +
            '<div class="flex flex-wrap items-center gap-3 mb-4">' +
              '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mr-auto">Directorio del equipo</h2>' +
              '<div id="filtro-roles" class="flex flex-wrap gap-1.5"></div>' +
              '<button id="btn-nuevo-empleado" class="px-3.5 py-2 rounded-xl bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-bold transition">+ Empleado</button>' +
            '</div>' +
            '<div id="rrhh-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">' +
              '<div class="col-span-full h-32 animate-pulse bg-sand-100 dark:bg-slate-800 rounded-xl"></div>' +
            '</div>' +
          '</div>' +

          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Comisiones y propinas del mes</h2>' +
            '<div class="overflow-x-auto scroll-thin -mx-4 px-4">' +
              '<table class="w-full text-sm min-w-[640px]">' +
                '<thead><tr class="text-left text-[10px] uppercase tracking-wider text-slate-400 font-bold border-b border-sand-200 dark:border-slate-700">' +
                  '<th class="pb-2 pr-3">Empleado</th><th class="pb-2 pr-3">Rol</th>' +
                  '<th class="pb-2 pr-3 text-right">Ventas</th><th class="pb-2 pr-3 text-right">Propinas</th>' +
                  '<th class="pb-2 pr-3 text-right">% comisión</th><th class="pb-2 text-right">Comisión</th>' +
                '</tr></thead>' +
                '<tbody id="rrhh-comisiones"></tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="space-y-4">' +
          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">En turno ahora</h2>' +
            '<div id="rrhh-turnos" class="space-y-2"></div>' +
          '</div>' +
          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Cobertura por zona</h2>' +
            '<div id="rrhh-zonas" class="space-y-2.5"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* -------------------------------- Montaje -------------------------------- */
  function mount(root) {
    var cache = { employees: [], zones: [], comisiones: [] };

    function cargar() {
      Promise.all([API.personal.listar(), API.list('zones'), API.personal.comisionesDelMes()])
        .then(function (r) {
          cache.employees = r[0]; cache.zones = r[1]; cache.comisiones = r[2];
          pintarMetricas();
          pintarRoles();
          pintarGrid();
          pintarComisiones();
          pintarTurnos();
          pintarZonas();
        });
    }

    /* ------------------------------ Métricas ------------------------------- */
    function pintarMetricas() {
      var cont = document.getElementById('rrhh-metrics');
      if (!cont) return;
      var activos = cache.employees.filter(function (e) { return e.activo !== false; });
      var enTurno = cache.employees.filter(function (e) { return e.enTurno; });
      var propinas = cache.comisiones.reduce(function (s, c) { return s + c.propinas; }, 0);
      var comisiones = cache.comisiones.reduce(function (s, c) { return s + c.comision; }, 0);
      var ventas = cache.comisiones.reduce(function (s, c) { return s + c.ventas; }, 0);

      cont.innerHTML = [
        { l: 'Personal activo', v: activos.length, s: 'en plantilla', c: 'text-slate-800 dark:text-slate-100' },
        { l: 'En turno', v: enTurno.length, s: 'registrados hoy', c: enTurno.length ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100' },
        { l: 'Propinas del mes', v: UI.money(propinas), s: 'acumulado equipo', c: 'text-gold-600 dark:text-gold-400' },
        { l: 'Comisiones', v: UI.money(comisiones), s: 'sobre ' + UI.money(ventas) + ' en ventas', c: 'text-ocean-600 dark:text-ocean-300' }
      ].map(function (m, i) {
        return '<div class="surface rounded-2xl p-4 bc-fade-up" style="animation-delay:' + (i * 60) + 'ms">' +
          '<p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">' + m.l + '</p>' +
          '<p class="mt-1 text-xl font-extrabold ' + m.c + ' tabular-nums leading-none">' + m.v + '</p>' +
          '<p class="mt-1.5 text-[11px] text-slate-400 truncate">' + m.s + '</p></div>';
      }).join('');
    }

    /* --------------------------- Filtro por rol ---------------------------- */
    function pintarRoles() {
      var cont = document.getElementById('filtro-roles');
      if (!cont) return;
      var todos = ['todos'].concat(ROLES);
      cont.innerHTML = todos.map(function (r) {
        var act = r === filtroRol;
        var n = r === 'todos' ? cache.employees.length : cache.employees.filter(function (e) { return e.rol === r; }).length;
        return '<button data-rol="' + r + '" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ' +
          (act ? 'bg-ocean-600 text-white' : 'bg-sand-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sand-200 dark:hover:bg-slate-700') + '">' +
          (r === 'todos' ? 'Todos' : r) + ' <span class="opacity-70">' + n + '</span></button>';
      }).join('');
      cont.querySelectorAll('[data-rol]').forEach(function (b) {
        b.addEventListener('click', function () { filtroRol = b.getAttribute('data-rol'); pintarRoles(); pintarGrid(); });
      });
    }

    /* ------------------------------- Tarjetas ------------------------------ */
    function pintarGrid() {
      var cont = document.getElementById('rrhh-grid');
      if (!cont) return;
      var emps = cache.employees.filter(function (e) {
        if (filtroRol === 'todos') return true;
        return e.rol === filtroRol;
      });

      if (!emps.length) {
        cont.innerHTML = '<p class="col-span-full text-sm text-slate-400 text-center py-8">Sin empleados en este filtro</p>';
        return;
      }

      var zonas = {};
      cache.zones.forEach(function (z) { zonas[z.id] = z.nombre; });

      cont.innerHTML = emps.map(function (e) {
        var enTurno = !!e.enTurno;
        var iniciales = e.nombre.split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
        var colorRol = {
          'Gerente': '#1c4b66', 'Hostess': '#7c5cbf', 'Mesero': '#2789b0',
          'Bartender': '#c89b4a', 'Cocina': '#855c3f', 'Seguridad': '#64748b'
        }[e.rol] || '#64748b';
        return '<div class="p-3.5 rounded-2xl border ' + (enTurno ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20' : 'border-sand-200/80 dark:border-slate-700/70') + ' transition hover:shadow-soft">' +
          '<div class="flex items-start gap-3">' +
            '<div class="w-10 h-10 rounded-xl grid place-items-center text-white font-bold text-xs shrink-0" style="background:' + colorRol + '">' + iniciales + '</div>' +
            '<div class="min-w-0 flex-1">' +
              '<p class="font-semibold text-slate-800 dark:text-slate-100 text-[13px] truncate">' + UI.escapeHtml(e.nombre) + '</p>' +
              '<p class="text-[11px] text-slate-400 truncate">' + UI.escapeHtml(e.rol) + ' · ' + UI.escapeHtml(e.turno || '') + '</p>' +
            '</div>' +
            (enTurno ? '<span class="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-1" title="En turno"></span>' : '') +
          '</div>' +
          '<div class="mt-2.5 pt-2.5 border-t border-sand-200/70 dark:border-slate-700/70 space-y-1 text-[11px]">' +
            '<div class="flex justify-between"><span class="text-slate-400">Zona</span><span class="font-semibold text-slate-600 dark:text-slate-300 truncate ml-2">' + UI.escapeHtml(zonas[e.zonaAsignada] || 'Sin zona') + '</span></div>' +
            (e.propinas ? '<div class="flex justify-between"><span class="text-slate-400">Propinas</span><span class="font-semibold text-gold-600 dark:text-gold-400">' + UI.money(e.propinas) + '</span></div>' : '') +
            (e.enTurno && e.entradaHoy ? '<div class="flex justify-between"><span class="text-slate-400">Entrada</span><span class="font-semibold text-slate-600 dark:text-slate-300">' + UI.hora(e.entradaHoy) + '</span></div>' : '') +
          '</div>' +
          '<div class="flex gap-1.5 mt-3">' +
            (enTurno
              ? '<button data-salida="' + e.id + '" class="flex-1 px-2 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 text-[11px] font-bold transition">Check-out</button>'
              : '<button data-entrada="' + e.id + '" class="flex-1 px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition">Check-in</button>') +
            '<button data-editar="' + e.id + '" class="px-2.5 py-1.5 rounded-lg bg-sand-100 dark:bg-slate-800 hover:bg-sand-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition" title="Editar">' +
              '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z"/></svg>' +
            '</button>' +
          '</div>' +
        '</div>';
      }).join('');

      cont.querySelectorAll('[data-entrada]').forEach(function (b) {
        b.addEventListener('click', function () {
          API.personal.registrarEntrada(b.getAttribute('data-entrada'))
            .then(function () { UI.toast('Entrada registrada', 'success'); cargar(); });
        });
      });
      cont.querySelectorAll('[data-salida]').forEach(function (b) {
        b.addEventListener('click', function () { dialogoSalida(b.getAttribute('data-salida')); });
      });
      cont.querySelectorAll('[data-editar]').forEach(function (b) {
        b.addEventListener('click', function () { dialogoEmpleado(b.getAttribute('data-editar')); });
      });
    }

    /* ------------------------------ Check-out ------------------------------ */
    function dialogoSalida(empId) {
      var emp = cache.employees.filter(function (e) { return e.id === empId; })[0];
      if (!emp) return;
      UI.modal({
        title: 'Check-out · ' + emp.nombre,
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'propinas', label: 'Propinas del turno', type: 'money', value: 0, help: 'Se suman a su acumulado' },
          { name: 'notas', label: 'Observaciones', type: 'textarea', col: 2, placeholder: 'Incidencias del turno...' }
        ]) + '</div>' +
        '<p class="mt-3 text-[11px] text-slate-400">Entrada registrada: <strong>' + (emp.entradaHoy ? UI.hora(emp.entradaHoy) : '—') + '</strong></p>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition">Registrar salida</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            API.personal.registrarSalida(empId, Number(d.propinas) || 0)
              .then(function () {
                closeFn();
                UI.toast('Salida registrada. ¡Buen turno!', 'success');
                cargar();
                window.dispatchEvent(new CustomEvent('bc:data-changed'));
              });
          };
        }
      });
    }

    /* ------------------------- Modal crear/editar -------------------------- */
    function dialogoEmpleado(empId) {
      var emp = empId ? cache.employees.filter(function (e) { return e.id === empId; })[0] : null;
      var opcionesZona = [{ value: '', label: '— Sin zona asignada —' }].concat(
        cache.zones.map(function (z) { return { value: z.id, label: z.nombre }; }));

      UI.modal({
        title: emp ? 'Editar empleado' : 'Nuevo empleado',
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'nombre', label: 'Nombre completo', type: 'text', value: emp ? emp.nombre : '', required: true },
          { name: 'rol', label: 'Rol', type: 'select', value: emp ? emp.rol : 'Mesero',
            options: ROLES.map(function (r) { return { value: r, label: r }; }) },
          { name: 'zonaAsignada', label: 'Zona asignada', type: 'select', options: opcionesZona, value: emp ? emp.zonaAsignada : '' },
          { name: 'turno', label: 'Turno', type: 'select', value: emp ? emp.turno : 'Mañana',
            options: ['Mañana', 'Tarde', 'Noche'].map(function (t) { return { value: t, label: t }; }) },
          { name: 'pin', label: 'PIN / No. de ficha', type: 'text', value: emp ? emp.pin : '' },
          { name: 'comisionPct', label: 'Comisión (%)', type: 'number', min: 0, max: 20, step: 0.5, value: emp ? emp.comisionPct : 0 },
          { name: 'telefono', label: 'Teléfono', type: 'text', value: emp ? emp.telefono : '', col: 2 },
          { name: 'activo', label: 'Empleado activo', type: 'checkbox', value: emp ? emp.activo !== false : true, col: 2 }
        ]) + '</div>',
        footer: (emp ? '<button data-del class="px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/30 text-rose-600 text-sm font-semibold transition mr-auto">Eliminar</button>' : '') +
          '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
          '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Guardar</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          if (emp) {
            mroot.querySelector('[data-del]').onclick = function () {
              UI.confirm('¿Eliminar a ' + emp.nombre + ' del directorio?', { danger: true, okText: 'Eliminar' }).then(function (ok) {
                if (!ok) return;
                API.personal.eliminar(emp.id).then(function () {
                  closeFn(); UI.toast('Empleado eliminado', 'success'); cargar();
                });
              });
            };
          }
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            if (!d.nombre) { UI.toast('El nombre es obligatorio', 'error'); return; }
            d.comisionPct = Number(d.comisionPct) || 0;
            var p = emp ? API.personal.actualizar(emp.id, d) : API.personal.crear(d);
            p.then(function () {
              closeFn(); UI.toast(emp ? 'Empleado actualizado' : 'Empleado creado', 'success'); cargar();
            }).catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    /* ----------------------------- Comisiones ------------------------------ */
    function pintarComisiones() {
      var tb = document.getElementById('rrhh-comisiones');
      if (!tb) return;
      var filas = cache.comisiones.filter(function (c) { return c.ventas > 0 || c.propinas > 0; })
        .sort(function (a, b) { return b.ventas - a.ventas; });

      if (!filas.length) {
        tb.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-slate-400 text-xs">Sin ventas registradas este mes</td></tr>';
        return;
      }

      tb.innerHTML = filas.map(function (c) {
        return '<tr class="border-b border-sand-100 dark:border-slate-800/60">' +
          '<td class="py-2.5 pr-3 font-semibold text-slate-700 dark:text-slate-200">' + UI.escapeHtml(c.empleado.nombre) + '</td>' +
          '<td class="py-2.5 pr-3 text-xs text-slate-500 dark:text-slate-400">' + UI.escapeHtml(c.empleado.rol) + '</td>' +
          '<td class="py-2.5 pr-3 text-right text-xs tabular-nums text-slate-600 dark:text-slate-300">' + UI.money(c.ventas) + '</td>' +
          '<td class="py-2.5 pr-3 text-right text-xs tabular-nums text-gold-600 dark:text-gold-400 font-semibold">' + UI.money(c.propinas) + '</td>' +
          '<td class="py-2.5 pr-3 text-right text-xs tabular-nums text-slate-400">' + (c.empleado.comisionPct || 0) + '%</td>' +
          '<td class="py-2.5 text-right text-xs tabular-nums font-bold text-ocean-600 dark:text-ocean-300">' + UI.money(c.comision) + '</td>' +
        '</tr>';
      }).join('');
    }

    /* ------------------------------- Turnos -------------------------------- */
    function pintarTurnos() {
      var cont = document.getElementById('rrhh-turnos');
      if (!cont) return;
      var enTurno = cache.employees.filter(function (e) { return e.enTurno; });
      if (!enTurno.length) {
        cont.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">Nadie ha registrado entrada hoy</p>';
        return;
      }
      cont.innerHTML = enTurno.map(function (e) {
        var horas = e.entradaHoy ? Math.floor((Date.now() - new Date(e.entradaHoy).getTime()) / 3600000) : 0;
        return '<div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/50">' +
          '<span class="w-8 h-8 rounded-lg bg-emerald-500 text-white grid place-items-center text-[10px] font-bold shrink-0">' +
            UI.escapeHtml(e.nombre.split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('')) + '</span>' +
          '<div class="min-w-0 flex-1">' +
            '<p class="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(e.nombre) + '</p>' +
            '<p class="text-[10px] text-slate-400">Desde ' + UI.hora(e.entradaHoy) + ' · ' + horas + ' h</p>' +
          '</div>' +
          '<button data-salida="' + e.id + '" class="px-2 py-1 rounded-md bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 text-[10px] font-bold transition">Salir</button>' +
        '</div>';
      }).join('');
      cont.querySelectorAll('[data-salida]').forEach(function (b) {
        b.addEventListener('click', function () { dialogoSalida(b.getAttribute('data-salida')); });
      });
    }

    /* --------------------------- Cobertura por zona ------------------------ */
    function pintarZonas() {
      var cont = document.getElementById('rrhh-zonas');
      if (!cont) return;
      cont.innerHTML = cache.zones.map(function (z) {
        var asignados = cache.employees.filter(function (e) { return e.zonaAsignada === z.id && e.activo !== false; });
        var presentes = asignados.filter(function (e) { return e.enTurno; });
        return '<div class="p-2.5 rounded-xl border border-sand-200/70 dark:border-slate-700/70">' +
          '<div class="flex items-center justify-between mb-1.5">' +
            '<span class="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(z.nombre) + '</span>' +
            '<span class="text-[10px] font-bold text-slate-400 shrink-0 ml-2">' + presentes.length + '/' + asignados.length + ' en turno</span>' +
          '</div>' +
          '<div class="flex -space-x-1.5">' +
            (asignados.length ? asignados.map(function (e) {
              return '<span class="w-6 h-6 rounded-full grid place-items-center text-[9px] font-bold text-white border-2 border-white dark:border-slate-800 ' +
                (e.enTurno ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600') + '" title="' + UI.escapeHtml(e.nombre) + '">' +
                UI.escapeHtml(e.nombre[0]) + '</span>';
            }).join('') : '<span class="text-[11px] text-slate-400">Sin personal asignado</span>') +
          '</div>' +
        '</div>';
      }).join('');
    }

    /* ------------------------------- Eventos ------------------------------- */
    var btn = document.getElementById('btn-nuevo-empleado');
    if (btn) btn.addEventListener('click', function () { dialogoEmpleado(null); });

    cargar();
  }

  BC.Modules.personal = { render: render, mount: mount };
})(window.BC);
