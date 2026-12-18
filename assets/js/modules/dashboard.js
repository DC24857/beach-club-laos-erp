/* ==========================================================================
   dashboard.js — Dashboard Ejecutivo: KPIs en vivo + gráficas
   ========================================================================== */
window.BC = window.BC || {};
BC.Modules = BC.Modules || {};

(function (BC) {
  'use strict';

  var UI = BC.UI, API = BC.API;

  /* ------------------------- Tarjeta KPI reutilizable --------------------- */
  function kpiCard(o) {
    var tones = {
      ocean: 'from-ocean-500 to-ocean-700',
      gold:  'from-gold-400 to-gold-600',
      green: 'from-emerald-500 to-emerald-700',
      rose:  'from-rose-500 to-rose-700'
    };
    return '' +
      '<div class="surface rounded-2xl p-4 sm:p-5 bc-fade-up">' +
        '<div class="flex items-start justify-between gap-3">' +
          '<div class="min-w-0">' +
            '<p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">' + UI.escapeHtml(o.label) + '</p>' +
            '<p class="mt-1.5 text-2xl sm:text-[26px] font-extrabold text-slate-800 dark:text-slate-100 leading-none tabular-nums">' + o.value + '</p>' +
            (o.sub ? '<p class="mt-2 text-[11px] text-slate-500 dark:text-slate-400">' + o.sub + '</p>' : '') +
          '</div>' +
          '<div class="w-10 h-10 rounded-xl bg-gradient-to-br ' + (tones[o.tone] || tones.ocean) + ' grid place-items-center text-white shrink-0 shadow-soft">' + o.icon + '</div>' +
        '</div>' +
      '</div>';
  }

  var ICONS = {
    money: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
    bed:   '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 18.75V9.75m0 0V6.75A1.5 1.5 0 013.75 5.25h16.5a1.5 1.5 0 011.5 1.5v12M2.25 9.75h19.5M6.75 5.25v4.5m4.5-4.5v4.5"/></svg>',
    ticket:'<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-12h9a2.25 2.25 0 012.25 2.25v1.5a.75.75 0 001.5 0V8.25A3.75 3.75 0 007.5 4.5h-1.5m0 0h-.75A2.25 2.25 0 002 6.75v1.5a.75.75 0 01-1.5 0V6.75A2.25 2.25 0 002.75 4.5H2m0 0V3m3 15v-1.5a.75.75 0 00-.75-.75H2.25m0 0h9"/></svg>',
    cal:   '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"/></svg>',
    alert: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"/></svg>'
  };

  /* ------------------------------ Render ---------------------------------- */
  function render() {
    return '' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 sm:gap-4" id="kpi-grid">' +
        '<div class="surface rounded-2xl p-5 animate-pulse"><div class="h-3 w-24 bg-sand-200 rounded"></div><div class="h-7 w-32 bg-sand-200 rounded mt-3"></div></div>'.repeat(5) +
      '</div>' +
      '<div class="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">' +
        '<div class="surface rounded-2xl p-5 xl:col-span-2">' +
          '<div class="flex items-center justify-between mb-4">' +
            '<div><h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Ventas por categoría</h2>' +
            '<p class="text-[11px] text-slate-400">Acumulado de los últimos 30 días</p></div>' +
          '</div>' +
          '<div class="chart-box h-[260px]"><canvas id="chart-categorias"></canvas></div>' +
        '</div>' +
        '<div class="surface rounded-2xl p-5">' +
          '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Ocupación actual</h2>' +
          '<p class="text-[11px] text-slate-400 mb-4">Espacios por estado</p>' +
          '<div id="ocupacion-panel"><div class="h-40 animate-pulse bg-sand-100 dark:bg-slate-800 rounded-xl"></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">' +
        '<div class="surface rounded-2xl p-5 xl:col-span-2">' +
          '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Flujo de clientes por hora</h2>' +
          '<p class="text-[11px] text-slate-400 mb-4">Comandas cerradas hoy, por hora</p>' +
          '<div class="chart-box h-[240px]"><canvas id="chart-flujo"></canvas></div>' +
        '</div>' +
        '<div class="surface rounded-2xl p-5">' +
          '<div class="flex items-center justify-between mb-3">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Alertas de inventario</h2>' +
            '<a href="#/inventario" class="text-[11px] font-semibold text-ocean-600 dark:text-ocean-300 hover:underline">Ver todo</a>' +
          '</div>' +
          '<div id="alertas-panel" class="space-y-2 max-h-[220px] overflow-y-auto scroll-thin pr-1">' +
            '<div class="h-20 animate-pulse bg-sand-100 dark:bg-slate-800 rounded-xl"></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">' +
        '<div class="surface rounded-2xl p-5">' +
          '<div class="flex items-center justify-between mb-3">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Reservas de hoy</h2>' +
            '<a href="#/playa" class="text-[11px] font-semibold text-ocean-600 dark:text-ocean-300 hover:underline">Ver mapa</a>' +
          '</div>' +
          '<div id="reservas-panel" class="space-y-2"></div>' +
        '</div>' +
        '<div class="surface rounded-2xl p-5">' +
          '<div class="flex items-center justify-between mb-3">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Últimas comandas</h2>' +
            '<a href="#/pos" class="text-[11px] font-semibold text-ocean-600 dark:text-ocean-300 hover:underline">Ir a POS</a>' +
          '</div>' +
          '<div id="comandas-panel" class="space-y-1.5"></div>' +
        '</div>' +
      '</div>';
  }

  /* ------------------------------- Montaje -------------------------------- */
  function mount(root) {
    var charts = [];

    function palette() {
      var dark = document.documentElement.classList.contains('dark');
      var midnight = document.documentElement.classList.contains('theme-midnight');
      return {
        text: dark ? '#94a3b8' : '#64748b',
        grid: dark ? 'rgba(148,163,184,.14)' : 'rgba(100,116,139,.12)',
        surface: !dark ? '#ffffff' : (midnight ? '#0f2129' : '#0b0b0d')
      };
    }

    function loadKPIs() {
      Promise.all([API.ingresosDelDia(), API.ocupacion(), API.alertasInventario(), API.reservasDelDia()])
        .then(function (r) {
          var ing = r[0], oc = r[1], alertas = r[2], reservas = r[3];
          var ticket = ing.count ? ing.total / ing.count : 0;
          var grid = document.getElementById('kpi-grid');
          if (!grid) return;
          grid.innerHTML =
            kpiCard({
              label: 'Ingresos del día', value: UI.money(ing.total), tone: 'ocean', icon: ICONS.money,
              sub: ing.count + ' comandas cerradas · propinas ' + UI.money(ing.propinas)
            }) +
            kpiCard({
              label: 'Ocupación', value: oc.pct + '<span class="text-base text-slate-400 font-semibold">%</span>', tone: 'green', icon: ICONS.bed,
              sub: oc.ocupados + ' ocupados · ' + oc.libres + ' libres · ' + oc.reservados + ' reservados'
            }) +
            kpiCard({
              label: 'Ticket promedio', value: UI.money(ticket), tone: 'gold', icon: ICONS.ticket,
              sub: ing.count ? 'Por comanda cerrada' : 'Sin comandas cerradas aún'
            }) +
            kpiCard({
              label: 'Reservas activas', value: String(reservas.length), tone: 'ocean', icon: ICONS.cal,
              sub: reservas.filter(function (x) { return x.estado === 'confirmada'; }).length + ' confirmadas · ' +
                   reservas.filter(function (x) { return x.estado === 'pendiente'; }).length + ' pendientes'
            }) +
            kpiCard({
              label: 'Alertas de stock', value: String(alertas.length), tone: alertas.length ? 'rose' : 'green', icon: ICONS.alert,
              sub: alertas.length ? 'Insumos en o por debajo del mínimo' : 'Todo el inventario en orden'
            });
          grid.className = 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 sm:gap-4';
          Array.prototype.forEach.call(grid.children, function (c, i) {
            c.style.animationDelay = (i * 60) + 'ms';
            c.classList.add('bc-fade-up');
          });

          // Panel de ocupación
          var op = document.getElementById('ocupacion-panel');
          if (op) {
            var donut = [
              { label: 'Ocupados', v: oc.ocupados, c: '#e0474c' },
              { label: 'Reservados', v: oc.reservados, c: '#e2a33c' },
              { label: 'Libres', v: oc.libres, c: '#22a06b' },
              { label: 'Mantenimiento', v: oc.mantenimiento, c: '#94a3b8' }
            ];
            op.innerHTML =
              '<div class="relative mx-auto w-[150px] h-[150px]">' +
                '<svg viewBox="0 0 100 100" class="w-full h-full -rotate-90">' +
                  '<circle cx="50" cy="50" r="42" fill="none" stroke="' + (document.documentElement.classList.contains('dark') ? '#1c3a49' : '#eef2f5') + '" stroke-width="13"/>' +
                  donut.map(function (d) {
                    if (!d.v || !oc.total) return '';
                    var circ = 2 * Math.PI * 42;
                    var len = (d.v / oc.total) * circ;
                    var off = donut.slice(0, donut.indexOf(d)).reduce(function (s, x) {
                      return s + (x.v / oc.total) * circ;
                    }, 0);
                    return '<circle cx="50" cy="50" r="42" fill="none" stroke="' + d.c + '" stroke-width="13" ' +
                      'stroke-dasharray="' + len + ' ' + (circ - len) + '" stroke-dashoffset="' + (-off) + '" stroke-linecap="butt"/>';
                  }).join('') +
                '</svg>' +
                '<div class="absolute inset-0 grid place-items-center text-center">' +
                  '<div><p class="text-2xl font-extrabold text-slate-800 dark:text-slate-100">' + oc.pct + '%</p>' +
                  '<p class="text-[10px] uppercase tracking-wider text-slate-400">ocupado</p></div>' +
                '</div>' +
              '</div>' +
              '<div class="mt-4 grid grid-cols-2 gap-x-3 gap-y-2">' +
                donut.map(function (d) {
                  return '<div class="flex items-center gap-2 text-xs">' +
                    '<span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:' + d.c + '"></span>' +
                    '<span class="text-slate-500 dark:text-slate-400">' + d.label + '</span>' +
                    '<span class="ml-auto font-bold text-slate-700 dark:text-slate-200 tabular-nums">' + d.v + '</span>' +
                  '</div>';
                }).join('') +
              '</div>';
          }

          // Alertas de inventario
          var ap = document.getElementById('alertas-panel');
          if (ap) {
            ap.innerHTML = alertas.length ? alertas.map(function (i) {
              var critico = i.stock === 0;
              return '<div class="flex items-center gap-3 p-2.5 rounded-xl border ' +
                (critico ? 'border-rose-200 bg-rose-50 dark:border-rose-900/40 dark:bg-rose-950/30' : 'border-amber-200 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/20') + '">' +
                '<div class="w-8 h-8 rounded-lg grid place-items-center shrink-0 ' + (critico ? 'bg-rose-500' : 'bg-amber-500') + ' text-white">' +
                  '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v4m0 4h.01M10.3 3.9L2.4 17.5A2 2 0 004.1 20.5h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>' +
                '</div>' +
                '<div class="min-w-0 flex-1">' +
                  '<p class="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(i.nombre) + '</p>' +
                  '<p class="text-[11px] ' + (critico ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400') + '">' +
                    (critico ? 'Sin existencias' : 'Stock ' + i.stock + ' / mínimo ' + i.stockMin) + '</p>' +
                '</div>' +
                '<span class="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">' + i.stock + ' ' + UI.escapeHtml(i.unidad) + '</span>' +
              '</div>';
            }).join('') : '<div class="py-8 text-center"><p class="text-sm text-slate-400">Sin alertas de inventario</p></div>';
          }
        });
    }

    /* ---------------------- Gráfica: ventas por categoría ------------------ */
    function loadCategorias() {
      Promise.all([API.list('orders'), API.list('categories')]).then(function (r) {
        var orders = r[0], cats = r[1];
        var desde = new Date(); desde.setDate(desde.getDate() - 30);
        var acc = {};
        cats.forEach(function (c) { acc[c.id] = 0; });
        orders.forEach(function (o) {
          if (o.estado !== 'cerrada' || !o.cerradoEn) return;
          if (new Date(o.cerradoEn) < desde) return;
          (o.items || []).forEach(function (it) {
            acc[it.categoria] = (acc[it.categoria] || 0) + it.importe;
          });
        });
        var labels = cats.map(function (c) { return c.nombre; });
        var data = cats.map(function (c) { return Math.round(acc[c.id] || 0); });
        var colors = cats.map(function (c) { return c.color; });
        var p = palette();
        var canvas = document.getElementById('chart-categorias');
        if (!canvas || typeof Chart === 'undefined') return;
        charts.push(new Chart(canvas.getContext('2d'), {
          type: 'doughnut',
          data: { labels: labels, datasets: [{ data: data, backgroundColor: colors, borderWidth: 2, borderColor: p.surface, hoverOffset: 6 }] },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
              legend: { position: 'right', labels: { color: p.text, boxWidth: 12, boxHeight: 12, usePointStyle: true, padding: 12, font: { size: 11 } } },
              tooltip: {
                callbacks: {
                  label: function (ctx) {
                    var total = ctx.dataset.data.reduce(function (s, v) { return s + v; }, 0);
                    var p2 = total ? ((ctx.parsed / total) * 100).toFixed(1) : 0;
                    return ctx.label + ': ' + UI.money(ctx.parsed) + ' (' + p2 + '%)';
                  }
                }
              }
            }
          }
        }));
      });
    }

    /* --------------------- Gráfica: flujo de clientes --------------------- */
    function loadFlujo() {
      API.list('orders').then(function (orders) {
        var hoy = UI.hoy();
        var porHora = {};
        for (var h = 9; h <= 22; h++) porHora[h] = 0;
        orders.forEach(function (o) {
          if (o.estado !== 'cerrada' || !o.cerradoEn || o.cerradoEn.slice(0, 10) !== hoy) return;
          var h = new Date(o.cerradoEn).getHours();
          porHora[h] = (porHora[h] || 0) + 1;
        });
        var labels = Object.keys(porHora).map(function (h) { return h + ':00'; });
        var data = Object.keys(porHora).map(function (h) { return porHora[h]; });
        var p = palette();
        var canvas = document.getElementById('chart-flujo');
        if (!canvas || typeof Chart === 'undefined') return;
        charts.push(new Chart(canvas.getContext('2d'), {
          type: 'bar',
          data: {
            labels: labels,
            datasets: [{
              label: 'Comandas', data: data,
              backgroundColor: function (ctx) {
                var g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 260);
                g.addColorStop(0, 'rgba(39,137,176,.95)');
                g.addColorStop(1, 'rgba(27,89,121,.65)');
                return g;
              },
              borderRadius: 6, maxBarThickness: 34
            }]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.parsed.y + ' comanda(s)'; } } } },
            scales: {
              x: { grid: { display: false }, ticks: { color: p.text, font: { size: 10 } } },
              y: { beginAtZero: true, ticks: { color: p.text, precision: 0, font: { size: 10 } }, grid: { color: p.grid } }
            }
          }
        }));
      });
    }

    /* --------------------- Listas: reservas y comandas -------------------- */
    function loadListas() {
      Promise.all([API.reservasDelDia(), API.list('spaces'), API.list('clients'), API.list('orders'), API.list('employees')])
        .then(function (r) {
          var reservas = r[0], spaces = r[1], clients = r[2], orders = r[3], emps = r[4];
          var byId = {};
          spaces.forEach(function (s) { byId[s.id] = s; });
          var cById = {};
          clients.forEach(function (c) { cById[c.id] = c; });

          var rp = document.getElementById('reservas-panel');
          if (rp) {
            rp.innerHTML = reservas.length ? reservas.map(function (res) {
              var sp = byId[res.espacio] || {};
              var cli = cById[res.clienteId] || {};
              return '<div class="flex items-center gap-3 p-2.5 rounded-xl border border-sand-200/70 dark:border-slate-700/70">' +
                '<div class="w-9 h-9 rounded-lg bg-ocean-100 dark:bg-ocean-900/40 text-ocean-700 dark:text-ocean-300 grid place-items-center font-bold text-xs shrink-0">' +
                  UI.escapeHtml((sp.nombre || '?').slice(0, 3)) + '</div>' +
                '<div class="min-w-0 flex-1">' +
                  '<p class="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(cli.nombre || 'Cliente') + '</p>' +
                  '<p class="text-[11px] text-slate-400">' + UI.escapeHtml(res.hora) + ' · ' + res.personas + ' pers. · ' + UI.escapeHtml(sp.nombre || '') + '</p>' +
                '</div>' +
                '<span class="state-chip ' + (res.estado === 'confirmada' ? 'data-estado="disponible"' : 'data-estado="reservado"') + '">' +
                  (res.estado === 'confirmada' ? 'Confirmada' : 'Pendiente') + '</span>' +
              '</div>';
            }).join('') : '<p class="text-sm text-slate-400 text-center py-6">Sin reservas para hoy</p>';
          }

          var cp = document.getElementById('comandas-panel');
          if (cp) {
            var ultimas = orders.slice().sort(function (a, b) {
              return new Date(b.cerradoEn || b.abiertoEn) - new Date(a.cerradoEn || a.abiertoEn);
            }).slice(0, 6);
            var eById = {};
            emps.forEach(function (e) { eById[e.id] = e; });
            cp.innerHTML = ultimas.length ? ultimas.map(function (o) {
              var sp = byId[o.espacio] || {};
              var em = eById[o.meseroId] || {};
              return '<div class="flex items-center gap-3 py-2 px-1 rounded-lg hover:bg-sand-100/60 dark:hover:bg-slate-800/40 transition">' +
                '<div class="w-8 h-8 rounded-lg bg-sand-200/70 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 grid place-items-center shrink-0">' +
                  '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25"/></svg>' +
                '</div>' +
                '<div class="min-w-0 flex-1">' +
                  '<p class="text-xs font-bold text-slate-700 dark:text-slate-200">' + UI.escapeHtml(o.folio) + ' · ' + UI.escapeHtml(sp.nombre || 'Sin espacio') + '</p>' +
                  '<p class="text-[11px] text-slate-400 truncate">' + (o.items || []).map(function (i) { return i.nombre + ' x' + i.cantidad; }).join(', ') + '</p>' +
                '</div>' +
                '<div class="text-right shrink-0">' +
                  '<p class="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">' + UI.money(o.total) + '</p>' +
                  '<p class="text-[10px] text-slate-400">' + UI.escapeHtml(em.nombre ? em.nombre.split(' ')[0] : '') + '</p>' +
                '</div>' +
              '</div>';
            }).join('') : '<p class="text-sm text-slate-400 text-center py-6">Sin comandas</p>';
          }
        });
    }

    loadKPIs();
    loadCategorias();
    loadFlujo();
    loadListas();

    // Recalcula KPIs al volver de otro módulo (datos frescos)
    window.addEventListener('bc:data-changed', function () {
      if (charts.length) { charts.forEach(function (c) { c.destroy(); }); charts = []; }
      loadKPIs(); loadCategorias(); loadFlujo(); loadListas();
    });
  }

  BC.Modules.dashboard = { render: render, mount: mount };
})(window.BC);
