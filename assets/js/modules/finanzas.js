/* ==========================================================================
   finanzas.js — Finanzas, Caja y Reportes
   --------------------------------------------------------------------------
   - Apertura y cierre de caja (Corte X = parcial, Corte Z = definitivo)
   - Arqueo de efectivo, tarjetas y transferencias con diferencia
   - Registro de gastos operativos diarios
   - Exportación de reportes financieros a CSV
   ========================================================================== */
window.BC = window.BC || {};
BC.Modules = BC.Modules || {};

(function (BC) {
  'use strict';

  var UI = BC.UI, API = BC.API;

  var CATEGORIAS_GASTO = ['Hielo', 'Proveedor', 'Mantenimiento', 'Combustible', 'Personal', 'Limpieza', 'Otros'];
  var rangoReporte = 'hoy';   // hoy | 7d | 30d | mes

  /* --------------------------------- Render -------------------------------- */
  function render() {
    return '' +
      '<div class="grid grid-cols-1 xl:grid-cols-3 gap-4">' +
        '<div class="xl:col-span-2 space-y-4">' +
          /* Métricas */
          '<div id="fin-metrics" class="grid grid-cols-2 sm:grid-cols-4 gap-3">' +
            '<div class="surface rounded-2xl p-4 animate-pulse"><div class="h-3 w-20 bg-sand-200 rounded"></div></div>'.repeat(4) +
          '</div>' +

          /* Gráfica de ingresos */
          '<div class="surface rounded-2xl p-5">' +
            '<div class="flex items-center justify-between mb-4">' +
              '<div><h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Ingresos por día</h2>' +
              '<p class="text-[11px] text-slate-400">Últimos 14 días · comandas cerradas</p></div>' +
              '<div id="fin-rangos" class="flex gap-1.5"></div>' +
            '</div>' +
            '<div class="chart-box h-[260px]"><canvas id="chart-ingresos"></canvas></div>' +
          '</div>' +

          /* Reporte tabular */
          '<div class="surface rounded-2xl p-4">' +
            '<div class="flex flex-wrap items-center gap-3 mb-4">' +
              '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mr-auto">Reporte financiero</h2>' +
              '<button id="btn-export-csv" class="px-3 py-2 rounded-xl bg-sand-100 dark:bg-slate-800 hover:bg-sand-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold transition flex items-center gap-1.5">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"/></svg>' +
                'Exportar CSV</button>' +
            '</div>' +
            '<div class="overflow-x-auto scroll-thin -mx-4 px-4">' +
              '<table class="w-full text-sm min-w-[680px]">' +
                '<thead><tr class="text-left text-[10px] uppercase tracking-wider text-slate-400 font-bold border-b border-sand-200 dark:border-slate-700">' +
                  '<th class="pb-2 pr-3">Fecha</th><th class="pb-2 pr-3 text-right">Ventas</th>' +
                  '<th class="pb-2 pr-3 text-right">Gastos</th><th class="pb-2 pr-3 text-right">Balance</th>' +
                  '<th class="pb-2 pr-3 text-right">Órdenes</th><th class="pb-2 text-right">Estado</th>' +
                '</tr></thead>' +
                '<tbody id="fin-tbody"></tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +

          /* Gastos operativos */
          '<div class="surface rounded-2xl p-4">' +
            '<div class="flex flex-wrap items-center gap-3 mb-3">' +
              '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mr-auto">Gastos operativos</h2>' +
              '<button id="btn-nuevo-gasto" class="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition">+ Gasto</button>' +
            '</div>' +
            '<div id="fin-gastos" class="space-y-1.5 max-h-[360px] overflow-y-auto scroll-thin pr-1"></div>' +
          '</div>' +
        '</div>' +

        /* ------------------------- Panel lateral: caja --------------------- */
        '<div class="space-y-4">' +
          '<div class="surface rounded-2xl p-4">' +
            '<div class="flex items-center justify-between mb-3">' +
              '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Caja del día</h2>' +
              '<span id="caja-badge" class="px-2 py-0.5 rounded-md text-[10px] font-bold">—</span>' +
            '</div>' +
            '<div id="fin-caja"></div>' +
          '</div>' +
          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Historial de cortes</h2>' +
            '<div id="fin-cortes" class="space-y-1.5 max-h-[300px] overflow-y-auto scroll-thin pr-1"></div>' +
          '</div>' +
          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Métodos de pago</h2>' +
            '<div id="fin-metodos" class="space-y-2.5"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* -------------------------------- Montaje -------------------------------- */
  function mount(root) {
    var cache = { caja: null, cortes: [], gastos: [], orders: [], employees: [], cfg: null };
    var chart = null;

    function cargar() {
      Promise.all([
        API.finanzas.cajaAbierta(), API.list('cashSessions'),
        API.finanzas.gastos(), API.list('orders'), API.list('employees'),
        API.configuracion.obtener().catch(function () { return null; })
      ]).then(function (r) {
        cache.caja = r[0][0] || null;
        cache.cortes = r[1].sort(function (a, b) { return (b.cerradoEn || b.abiertoEn).localeCompare(a.cerradoEn || a.abiertoEn); });
        cache.gastos = r[2]; cache.orders = r[3]; cache.employees = r[4]; cache.cfg = r[5];
        pintarMetricas();
        pintarCaja();
        pintarCortes();
        pintarGastos();
        pintarMetodos();
        pintarReporte();
        pintarGrafica();
      });
    }

    /* ------------------------------ Métricas ------------------------------- */
    function pintarMetricas() {
      var cont = document.getElementById('fin-metrics');
      if (!cont) return;
      var hoy = UI.hoy();
      var ing = API.ingresosDelDia(hoy);
      Promise.all([ing, API.finanzas.reporteDiario(hoy)]).then(function (r) {
        var ing = r[0], rep = r[1];
        var cont2 = document.getElementById('fin-metrics');
        if (!cont2) return;
        cont2.innerHTML = [
          { l: 'Ventas del día', v: UI.money(ing.total), s: ing.count + ' comandas', c: 'text-ocean-600 dark:text-ocean-300' },
          { l: 'Gastos del día', v: UI.money(rep.totalGastos), s: rep.gastos.length + ' registro(s)', c: 'text-rose-600 dark:text-rose-400' },
          { l: 'Balance', v: UI.money(rep.balance), s: 'ventas − gastos', c: rep.balance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400' },
          { l: 'Propinas', v: UI.money(ing.propinas), s: 'repartidas al equipo', c: 'text-gold-600 dark:text-gold-400' }
        ].map(function (m, i) {
          return '<div class="surface rounded-2xl p-4 bc-fade-up" style="animation-delay:' + (i * 60) + 'ms">' +
            '<p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">' + m.l + '</p>' +
            '<p class="mt-1 text-xl font-extrabold ' + m.c + ' tabular-nums leading-none">' + m.v + '</p>' +
            '<p class="mt-1.5 text-[11px] text-slate-400 truncate">' + m.s + '</p></div>';
        }).join('');
      });
    }

    /* -------------------------------- Caja --------------------------------- */
    function pintarCaja() {
      var cont = document.getElementById('fin-caja');
      var badge = document.getElementById('caja-badge');
      if (!cont) return;

      if (!cache.caja) {
        if (badge) { badge.textContent = 'Cerrada'; badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'; }
        cont.innerHTML =
          '<p class="text-xs text-slate-500 dark:text-slate-400 mb-3">No hay caja abierta. Abre la caja del día para comenzar a registrar efectivo.</p>' +
          '<button id="btn-abrir-caja" class="w-full px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition">Abrir caja</button>';
        var ba = document.getElementById('btn-abrir-caja');
        if (ba) ba.addEventListener('click', dialogoAbrirCaja);
        return;
      }

      if (badge) { badge.textContent = 'Abierta'; badge.className = 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'; }

      var hoy = UI.hoy();
      var cerradas = cache.orders.filter(function (o) {
        return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === hoy;
      });
      var ef = 0, tar = 0, tra = 0;
      cerradas.forEach(function (o) {
        if (o.metodoPago === 'efectivo') ef += o.total;
        else if (o.metodoPago === 'tarjeta') tar += o.total;
        else tra += o.total;
      });

      cont.innerHTML =
        '<div class="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/25 mb-3">' +
          '<p class="text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-bold">Fondo inicial</p>' +
          '<p class="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">' + UI.money(cache.caja.fondoInicial) + '</p>' +
          '<p class="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Abierta ' + UI.hora(cache.caja.abiertoEn) + '</p>' +
        '</div>' +
        '<div class="space-y-1.5 text-xs mb-3">' +
          linea('Efectivo en caja', UI.money(cache.caja.fondoInicial + ef)) +
          linea('Ventas con tarjeta', UI.money(tar)) +
          linea('Transferencias', UI.money(tra)) +
          linea('Efectivo esperado al corte', UI.money(cache.caja.fondoInicial + ef), 'font-bold text-ocean-600 dark:text-ocean-300') +
        '</div>' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<button id="btn-corte-x" class="px-3 py-2.5 rounded-xl bg-sand-100 dark:bg-slate-800 hover:bg-sand-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition">Corte X</button>' +
          '<button id="btn-corte-z" class="px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition">Corte Z</button>' +
        '</div>' +
        '<p class="mt-2 text-[10px] text-slate-400">Corte X: vista previa sin cerrar. Corte Z: cierre definitivo de caja.</p>';

      var bx = document.getElementById('btn-corte-x');
      if (bx) bx.addEventListener('click', function () { dialogoCorte(cache.caja, false); });
      var bz = document.getElementById('btn-corte-z');
      if (bz) bz.addEventListener('click', function () { dialogoCorte(cache.caja, true); });
    }

    function linea(label, valor, cls) {
      return '<div class="flex items-center justify-between gap-2"><span class="text-slate-500 dark:text-slate-400 truncate">' + label + '</span>' +
        '<span class="font-semibold tabular-nums shrink-0 ' + (cls || 'text-slate-700 dark:text-slate-200') + '">' + valor + '</span></div>';
    }

    /* --------------------------- Abrir caja -------------------------------- */
    function dialogoAbrirCaja() {
      UI.modal({
        title: 'Abrir caja',
        body: '<div class="grid grid-cols-1 gap-3">' + UI.formFields([
          { name: 'fondoInicial', label: 'Fondo inicial (efectivo en caja)', type: 'money', value: 5000, required: true, help: 'Efectivo con el que inicia el turno' }
        ]) + '</div>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition">Abrir caja</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            API.finanzas.abrirCaja(Number(d.fondoInicial) || 0)
              .then(function () {
                closeFn(); UI.toast('Caja abierta', 'success'); cargar();
                BC.refreshCajaStatus();
              })
              .catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    /* ------------------------ Corte X / Corte Z ----------------------------- */
    function dialogoCorte(caja, definitivo) {
      var hoy = caja.fecha;
      var cerradas = cache.orders.filter(function (o) {
        return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === hoy;
      });
      var ef = 0, tar = 0, tra = 0;
      cerradas.forEach(function (o) {
        if (o.metodoPago === 'efectivo') ef += o.total;
        else if (o.metodoPago === 'tarjeta') tar += o.total;
        else tra += o.total;
      });
      var esperadoEf = caja.fondoInicial + ef;

      UI.modal({
        title: (definitivo ? 'Corte Z — cierre de caja' : 'Corte X — corte parcial'),
        size: 'lg',
        body:
          '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">' +
            '<div class="p-2.5 rounded-xl bg-sand-50 dark:bg-slate-800/60 text-center">' +
              '<p class="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Efectivo esperado</p>' +
              '<p class="text-sm font-extrabold text-ocean-600 dark:text-ocean-300 tabular-nums">' + UI.money(esperadoEf) + '</p></div>' +
            '<div class="p-2.5 rounded-xl bg-sand-50 dark:bg-slate-800/60 text-center">' +
              '<p class="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Tarjeta</p>' +
              '<p class="text-sm font-extrabold text-slate-700 dark:text-slate-200 tabular-nums">' + UI.money(tar) + '</p></div>' +
            '<div class="p-2.5 rounded-xl bg-sand-50 dark:bg-slate-800/60 text-center">' +
              '<p class="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Transferencia</p>' +
              '<p class="text-sm font-extrabold text-slate-700 dark:text-slate-200 tabular-nums">' + UI.money(tra) + '</p></div>' +
          '</div>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
            { name: 'efectivo', label: 'Efectivo contado', type: 'money', value: esperadoEf, required: true },
            { name: 'tarjeta', label: 'Total en tarjeta', type: 'money', value: tar },
            { name: 'transferencia', label: 'Total en transferencias', type: 'money', value: tra },
            { name: 'notas', label: 'Observaciones del corte', type: 'text', value: '' }
          ]) + '</div>' +
          '<div id="corte-dif" class="mt-3 p-3 rounded-xl text-sm font-semibold"></div>',
        footer:
          '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
          (definitivo
            ? '<button data-save class="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition">Cerrar caja</button>'
            : '<button data-print class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Imprimir corte</button>'),
        onMount: function (mroot, closeFn) {
          function recalc() {
            var d = UI.readForm(mroot);
            var dif = (Number(d.efectivo) || 0) - esperadoEf;
            var box = mroot.querySelector('#corte-dif');
            var txt = dif === 0 ? 'Sin diferencia — caja cuadrada' :
              dif > 0 ? 'Sobrante de ' + UI.money(dif) : 'Faltante de ' + UI.money(Math.abs(dif));
            box.className = 'mt-3 p-3 rounded-xl text-sm font-semibold ' + (dif === 0
              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
              : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400');
            box.textContent = txt;
            return d;
          }
          mroot.querySelectorAll('input').forEach(function (el) { el.addEventListener('input', recalc); });
          recalc();

          mroot.querySelector('[data-cancel]').onclick = closeFn;

          var bp = mroot.querySelector('[data-print]');
          if (bp) bp.addEventListener('click', function () {
            var d = recalc();
            UI.imprimirTicket(ticketCorte(caja, d, esperadoEf, ef, tar, tra, false));
          });

          var bs = mroot.querySelector('[data-save]');
          if (bs) bs.addEventListener('click', function () {
            var d = recalc();
            API.finanzas.cerrarCaja(caja.id, {
              efectivo: Number(d.efectivo) || 0,
              tarjeta: Number(d.tarjeta) || 0,
              transferencia: Number(d.transferencia) || 0,
              notas: d.notas || ''
            }).then(function (cerrada) {
              closeFn();
              UI.toast('Caja cerrada. Diferencia: ' + UI.money(cerrada.diferencia || 0), 'success');
              cargar();
              BC.refreshCajaStatus();
              window.dispatchEvent(new CustomEvent('bc:data-changed'));
            }).catch(function (e) { UI.toast(e.message, 'error'); });
          });
        }
      });
    }

    function ticketCorte(caja, d, esperadoEf, ef, tar, tra, cerrado) {
      var club = cache.cfg && cache.cfg.nombre ? cache.cfg.nombre : 'Beach Club Laos';
      return '<div class="text-center mb-3">' +
          '<p class="font-display text-lg font-bold">' + UI.escapeHtml(club) + '</p>' +
          '<p class="text-[10px] uppercase tracking-widest">Beach Club · ' + (cerrado ? 'Corte Z' : 'Corte X') + '</p>' +
        '</div>' +
        '<div class="print-rule"></div>' +
        '<div class="print-row"><span>Fecha</span><span>' + UI.fecha(caja.fecha) + '</span></div>' +
        '<div class="print-row"><span>Fondo inicial</span><span>' + UI.money(caja.fondoInicial) + '</span></div>' +
        '<div class="print-rule"></div>' +
        '<div class="print-row"><span>Ventas efectivo</span><span>' + UI.money(ef) + '</span></div>' +
        '<div class="print-row"><span>Ventas tarjeta</span><span>' + UI.money(tar) + '</span></div>' +
        '<div class="print-row"><span>Transferencias</span><span>' + UI.money(tra) + '</span></div>' +
        '<div class="print-rule"></div>' +
        '<div class="print-row"><span>Efectivo esperado</span><span>' + UI.money(esperadoEf) + '</span></div>' +
        '<div class="print-row"><span>Efectivo contado</span><span>' + UI.money(d.efectivo || 0) + '</span></div>' +
        '<div class="print-row font-bold"><span>Diferencia</span><span>' + UI.money((Number(d.efectivo) || 0) - esperadoEf) + '</span></div>' +
        '<div class="print-rule"></div>' +
        (d.notas ? '<div class="print-row"><span>Obs.</span><span>' + UI.escapeHtml(d.notas) + '</span></div>' : '');
    }

    /* ------------------------------ Cortes --------------------------------- */
    function pintarCortes() {
      var cont = document.getElementById('fin-cortes');
      if (!cont) return;
      var cerrados = cache.cortes.filter(function (c) { return c.estado === 'cerrada'; });
      if (!cerrados.length) {
        cont.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">Sin cortes cerrados</p>';
        return;
      }
      cont.innerHTML = cerrados.slice(0, 25).map(function (c) {
        var dif = c.diferencia || 0;
        return '<div class="flex items-center gap-2.5 p-2.5 rounded-xl border border-sand-200/70 dark:border-slate-700/70">' +
          '<div class="min-w-0 flex-1">' +
            '<p class="text-xs font-bold text-slate-700 dark:text-slate-200">' + UI.fecha(c.fecha) + '</p>' +
            '<p class="text-[10px] text-slate-400">Fondo ' + UI.money(c.fondoInicial) + ' · contado ' + UI.money(c.arqueoEfectivo || 0) + '</p>' +
          '</div>' +
          '<span class="text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ' +
            (dif === 0 ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400'
              : dif > 0 ? 'bg-blue-100 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
              : 'bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400') + '">' +
            (dif === 0 ? 'Cuadrada' : (dif > 0 ? '+' : '') + UI.money(dif)) + '</span>' +
        '</div>';
      }).join('');
    }

    /* ------------------------------ Gastos --------------------------------- */
    function pintarGastos() {
      var cont = document.getElementById('fin-gastos');
      if (!cont) return;
      if (!cache.gastos.length) {
        cont.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">Sin gastos registrados</p>';
        return;
      }
      var emp = {};
      cache.employees.forEach(function (e) { emp[e.id] = e; });

      cont.innerHTML = cache.gastos.map(function (g) {
        return '<div class="flex items-center gap-3 p-2.5 rounded-xl border border-sand-200/70 dark:border-slate-700/70 group">' +
          '<span class="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-500 grid place-items-center shrink-0">' +
            '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z"/></svg>' +
          '</span>' +
          '<div class="min-w-0 flex-1">' +
            '<p class="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(g.concepto) + '</p>' +
            '<p class="text-[10px] text-slate-400 truncate">' + UI.escapeHtml(g.categoria) + ' · ' + UI.escapeHtml(g.proveedor || 'sin proveedor') + ' · ' + UI.fechaCorta(g.fecha) + '</p>' +
          '</div>' +
          '<span class="text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">−' + UI.money(g.monto) + '</span>' +
          '<button data-del-gasto="' + g.id + '" class="w-6 h-6 rounded-md text-slate-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition shrink-0">' +
            '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>' +
          '</button>' +
        '</div>';
      }).join('');

      cont.querySelectorAll('[data-del-gasto]').forEach(function (b) {
        b.addEventListener('click', function () {
          UI.confirm('¿Eliminar este gasto?', { danger: true, okText: 'Eliminar' }).then(function (ok) {
            if (!ok) return;
            API.finanzas.eliminarGasto(b.getAttribute('data-del-gasto')).then(function () {
              UI.toast('Gasto eliminado', 'success'); cargar();
            });
          });
        });
      });
    }

    function dialogoGasto() {
      UI.modal({
        title: 'Registrar gasto operativo',
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'concepto', label: 'Concepto', type: 'text', value: '', required: true, placeholder: 'Hielo en cubetas (4 loads)' },
          { name: 'categoria', label: 'Categoría', type: 'select', value: 'Hielo',
            options: CATEGORIAS_GASTO.map(function (c) { return { value: c, label: c }; }) },
          { name: 'monto', label: 'Monto', type: 'money', value: '', required: true },
          { name: 'proveedor', label: 'Proveedor', type: 'text', value: '' },
          { name: 'fecha', label: 'Fecha', type: 'date', value: UI.hoy() }
        ]) + '</div>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition">Registrar gasto</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            if (!d.concepto) { UI.toast('El concepto es obligatorio', 'error'); return; }
            d.monto = Number(d.monto) || 0;
            d.registradoPor = 'e_01';
            API.finanzas.crearGasto(d)
              .then(function () {
                closeFn(); UI.toast('Gasto registrado', 'success'); cargar();
                window.dispatchEvent(new CustomEvent('bc:data-changed'));
              })
              .catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    /* --------------------------- Métodos de pago --------------------------- */
    function pintarMetodos() {
      var cont = document.getElementById('fin-metodos');
      if (!cont) return;
      var hoy = UI.hoy();
      var cerradas = cache.orders.filter(function (o) {
        return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === hoy;
      });
      var ef = 0, tar = 0, tra = 0;
      cerradas.forEach(function (o) {
        if (o.metodoPago === 'efectivo') ef += o.total;
        else if (o.metodoPago === 'tarjeta') tar += o.total;
        else tra += o.total;
      });
      var total = ef + tar + tra;
      var datos = [
        { l: 'Efectivo', v: ef, c: '#22a06b' },
        { l: 'Tarjeta', v: tar, c: '#2789b0' },
        { l: 'Transferencia', v: tra, c: '#c89b4a' }
      ];
      cont.innerHTML = datos.map(function (d) {
        var pct = total ? Math.round((d.v / total) * 100) : 0;
        return '<div>' +
          '<div class="flex items-center justify-between text-xs mb-1">' +
            '<span class="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">' +
              '<span class="w-2 h-2 rounded-full" style="background:' + d.c + '"></span>' + d.l + '</span>' +
            '<span class="font-bold text-slate-700 dark:text-slate-200 tabular-nums">' + UI.money(d.v) + ' <span class="text-slate-400 font-normal">(' + pct + '%)</span></span>' +
          '</div>' +
          '<div class="h-1.5 rounded-full bg-sand-100 dark:bg-slate-800 overflow-hidden">' +
            '<div class="h-full rounded-full" style="width:' + pct + '%;background:' + d.c + '"></div>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    /* ------------------------------ Reporte -------------------------------- */
    function fechasRango() {
      var hoy = UI.hoy();
      var dias = rangoReporte === 'hoy' ? 1 : rangoReporte === '7d' ? 7 : rangoReporte === '30d' ? 30 : 30;
      var out = [];
      for (var i = dias - 1; i >= 0; i--) {
        var d = new Date(); d.setDate(d.getDate() - i);
        out.push(d.toISOString().slice(0, 10));
      }
      return out;
    }

    function pintarReporte() {
      var tb = document.getElementById('fin-tbody');
      if (!tb) return;
      var fechas = fechasRango();
      var filas = [];

      fechas.forEach(function (f) {
        var cerradas = cache.orders.filter(function (o) {
          return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === f;
        });
        var ventas = cerradas.reduce(function (s, o) { return s + o.total; }, 0);
        var gastos = cache.gastos.filter(function (g) { return g.fecha === f; });
        var tg = gastos.reduce(function (s, g) { return s + g.monto; }, 0);
        filas.push({ fecha: f, ventas: ventas, gastos: tg, balance: ventas - tg, ordenes: cerradas.length });
      });

      /* Limita a 14 filas visibles en rangos largos */
      var visibles = rangoReporte === 'hoy' ? filas : filas.slice(-14);

      tb.innerHTML = visibles.map(function (r) {
        return '<tr class="border-b border-sand-100 dark:border-slate-800/60 hover:bg-sand-50 dark:hover:bg-slate-800/40 transition">' +
          '<td class="py-2.5 pr-3 font-semibold text-slate-700 dark:text-slate-200">' + UI.fecha(r.fecha) + '</td>' +
          '<td class="py-2.5 pr-3 text-right text-xs font-bold text-ocean-600 dark:text-ocean-300 tabular-nums">' + UI.money(r.ventas) + '</td>' +
          '<td class="py-2.5 pr-3 text-right text-xs text-rose-600 dark:text-rose-400 tabular-nums">' + UI.money(r.gastos) + '</td>' +
          '<td class="py-2.5 pr-3 text-right text-xs font-bold tabular-nums ' + (r.balance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400') + '">' + UI.money(r.balance) + '</td>' +
          '<td class="py-2.5 pr-3 text-right text-xs text-slate-500 dark:text-slate-400 tabular-nums">' + r.ordenes + '</td>' +
          '<td class="py-2.5 text-right">' +
            (r.ventas || r.gastos
              ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold ' + (r.balance >= 0 ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400' : 'bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400') + '">' + (r.balance >= 0 ? 'Positivo' : 'Negativo') + '</span>'
              : '<span class="text-[10px] text-slate-400">Sin movimiento</span>') +
          '</td>' +
        '</tr>';
      }).join('');
    }

    /* ------------------------------ Gráfica -------------------------------- */
    function pintarGrafica() {
      var canvas = document.getElementById('chart-ingresos');
      if (!canvas || typeof Chart === 'undefined') return;
      if (chart) { chart.destroy(); chart = null; }

      var out = [];
      for (var i = 13; i >= 0; i--) {
        var d = new Date(); d.setDate(d.getDate() - i);
        out.push(d.toISOString().slice(0, 10));
      }
      var ventas = out.map(function (f) {
        return cache.orders.filter(function (o) {
          return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === f;
        }).reduce(function (s, o) { return s + o.total; }, 0);
      });
      var gastos = out.map(function (f) {
        return cache.gastos.filter(function (g) { return g.fecha === f; })
          .reduce(function (s, g) { return s + g.monto; }, 0);
      });

      var dark = document.documentElement.classList.contains('dark');
      var p = { text: dark ? '#94a3b8' : '#64748b', grid: dark ? 'rgba(148,163,184,.14)' : 'rgba(100,116,139,.12)' };

      chart = new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
          labels: out.map(function (f) { return UI.fechaCorta(f); }),
          datasets: [
            { label: 'Ventas', data: ventas, borderColor: '#2789b0', backgroundColor: 'rgba(39,137,176,.12)', fill: true, tension: .35, borderWidth: 2.5, pointRadius: 3, pointBackgroundColor: '#2789b0' },
            { label: 'Gastos', data: gastos, borderColor: '#e0474c', backgroundColor: 'rgba(224,71,76,.08)', fill: true, tension: .35, borderWidth: 2, borderDash: [4, 3], pointRadius: 2, pointBackgroundColor: '#e0474c' }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { labels: { color: p.text, usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
            tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + UI.money(c.parsed.y); } } }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: p.text, font: { size: 10 } } },
            y: { beginAtZero: true, ticks: { color: p.text, callback: function (v) { return '$' + v; }, font: { size: 10 } }, grid: { color: p.grid } }
          }
        }
      });
    }

    /* ---------------------------- Exportar CSV ----------------------------- */
    function exportarCSV() {
      var fechas = fechasRango();
      var rows = [];
      var totalV = 0, totalG = 0, totalO = 0;
      fechas.forEach(function (f) {
        var cerradas = cache.orders.filter(function (o) {
          return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === f;
        });
        var ventas = cerradas.reduce(function (s, o) { return s + o.total; }, 0);
        var gastos = cache.gastos.filter(function (g) { return g.fecha === f; });
        var tg = gastos.reduce(function (s, g) { return s + g.monto; }, 0);
        totalV += ventas; totalG += tg; totalO += cerradas.length;
        rows.push([f, ventas.toFixed(2), tg.toFixed(2), (ventas - tg).toFixed(2), cerradas.length]);
      });
      rows.push(['', '', '', '', '']);
      rows.push(['TOTAL', totalV.toFixed(2), totalG.toFixed(2), (totalV - totalG).toFixed(2), totalO]);

      API.exportarCSV('reporte-financiero-' + UI.hoy() + '.csv',
        ['Fecha', 'Ventas', 'Gastos', 'Balance', 'Ordenes'], rows);
      UI.toast('Reporte exportado a CSV', 'success');
    }

    /* ------------------------------- Eventos ------------------------------- */
    var contRangos = document.getElementById('fin-rangos');
    if (contRangos) {
      var opts = [{ id: 'hoy', l: 'Hoy' }, { id: '7d', l: '7 días' }, { id: '30d', l: '30 días' }];
      contRangos.innerHTML = opts.map(function (o) {
        var act = o.id === rangoReporte;
        return '<button data-rango="' + o.id + '" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ' +
          (act ? 'bg-ocean-600 text-white' : 'bg-sand-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300') + '">' + o.l + '</button>';
      }).join('');
      contRangos.querySelectorAll('[data-rango]').forEach(function (b) {
        b.addEventListener('click', function () {
          rangoReporte = b.getAttribute('data-rango');
          pintarReporte();
          contRangos.querySelectorAll('[data-rango]').forEach(function (x) {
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
    }

    var btnGasto = document.getElementById('btn-nuevo-gasto');
    if (btnGasto) btnGasto.addEventListener('click', dialogoGasto);

    var btnCsv = document.getElementById('btn-export-csv');
    if (btnCsv) btnCsv.addEventListener('click', exportarCSV);

    cargar();
  }

  BC.Modules.finanzas = { render: render, mount: mount };
})(window.BC);
