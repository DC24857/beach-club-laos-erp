/* ==========================================================================
   inventario.js — Control de Inventarios, Recetas y Almacén
   --------------------------------------------------------------------------
   - Insumos con stock, mínimo y costo
   - Alertas visuales automáticas cuando el stock cae al mínimo
   - Entradas (compras a proveedores), mermas/desperdicios y ajustes
   - Recetas: qué insumos consume cada producto del menú
   ========================================================================== */
window.BC = window.BC || {};
BC.Modules = BC.Modules || {};

(function (BC) {
  'use strict';

  var UI = BC.UI, API = BC.API;

  var filtroCat = 'todas';
  var busqueda = '';

  /* --------------------------------- Render -------------------------------- */
  function render() {
    return '' +
      '<div class="grid grid-cols-1 xl:grid-cols-4 gap-4">' +
        '<div class="xl:col-span-3 space-y-4">' +
          /* Métricas */
          '<div id="inv-metrics" class="grid grid-cols-2 sm:grid-cols-4 gap-3">' +
            '<div class="surface rounded-2xl p-4 animate-pulse"><div class="h-3 w-20 bg-sand-200 rounded"></div></div>'.repeat(4) +
          '</div>' +

          /* Tabla de insumos */
          '<div class="surface rounded-2xl p-4">' +
            '<div class="flex flex-wrap items-center gap-3 mb-4">' +
              '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mr-auto">Insumos y existencias</h2>' +
              '<div class="relative min-w-[160px]">' +
                '<svg class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>' +
                '<input id="inv-buscar" type="search" placeholder="Buscar insumo…" class="field pl-9">' +
              '</div>' +
              '<select id="inv-categoria" class="field w-auto min-w-[140px]"><option value="todas">Todas</option></select>' +
              '<button id="btn-nuevo-insumo" class="px-3.5 py-2 rounded-xl bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-bold transition">+ Insumo</button>' +
            '</div>' +
            '<div class="overflow-x-auto scroll-thin -mx-4 px-4">' +
              '<table class="w-full text-sm min-w-[720px]">' +
                '<thead><tr class="text-left text-[10px] uppercase tracking-wider text-slate-400 font-bold border-b border-sand-200 dark:border-slate-700">' +
                  '<th class="pb-2 pr-3">Insumo</th><th class="pb-2 pr-3">Categoría</th>' +
                  '<th class="pb-2 pr-3">Stock</th><th class="pb-2 pr-3">Mínimo</th>' +
                  '<th class="pb-2 pr-3">Costo unit.</th><th class="pb-2 pr-3">Valor</th>' +
                  '<th class="pb-2 text-right">Acciones</th>' +
                '</tr></thead>' +
                '<tbody id="inv-tbody"></tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +

          /* Movimientos */
          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Kardex · movimientos recientes</h2>' +
            '<div id="inv-movimientos" class="space-y-1.5 max-h-[320px] overflow-y-auto scroll-thin pr-1"></div>' +
          '</div>' +
        '</div>' +

        /* ----------------------- Panel lateral: recetas --------------------- */
        '<div class="space-y-4">' +
          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-1">Recetas del menú</h2>' +
            '<p class="text-[11px] text-slate-400 mb-3">Insumos consumidos por producto</p>' +
            '<div id="inv-recetas" class="space-y-2 max-h-[420px] overflow-y-auto scroll-thin pr-1"></div>' +
          '</div>' +
          '<div class="surface rounded-2xl p-4">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Proveedores</h2>' +
            '<div id="inv-proveedores" class="space-y-1.5"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* -------------------------------- Montaje -------------------------------- */
  function mount(root) {
    var cache = { inventory: [], movements: [], products: [], categories: [] };

    function cargar() {
      Promise.all([API.inventario.listar(), API.inventario.movimientos(), API.list('products'), API.list('categories')])
        .then(function (r) {
          cache.inventory = r[0]; cache.movements = r[1];
          cache.products = r[2]; cache.categories = r[3];
          pintarMetricas();
          pintarCategoriasSelect();
          pintarTabla();
          pintarMovimientos();
          pintarRecetas();
          pintarProveedores();
        });
    }

    /* ------------------------------ Métricas ------------------------------- */
    function pintarMetricas() {
      var cont = document.getElementById('inv-metrics');
      if (!cont) return;
      var total = cache.inventory.length;
      var bajos = cache.inventory.filter(function (i) { return i.stock <= i.stockMin; });
      var agotados = cache.inventory.filter(function (i) { return i.stock === 0; });
      var valor = cache.inventory.reduce(function (s, i) { return s + i.stock * i.costo; }, 0);
      var mermaMes = cache.movements.filter(function (m) {
        return m.tipo === 'merma' && m.fecha.slice(0, 7) === new Date().toISOString().slice(0, 7);
      }).reduce(function (s, m) { return s + m.cantidad; }, 0);

      cont.innerHTML = [
        { l: 'Insumos activos', v: total, c: 'text-slate-800 dark:text-slate-100', s: 'en almacén' },
        { l: 'Stock bajo', v: bajos.length, c: bajos.length ? 'text-amber-600 dark:text-amber-400' : 'text-slate-800 dark:text-slate-100', s: 'en o bajo el mínimo' },
        { l: 'Agotados', v: agotados.length, c: agotados.length ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-100', s: 'sin existencias' },
        { l: 'Valor del inventario', v: UI.money(valor), c: 'text-ocean-600 dark:text-ocean-300', s: mermaMes + ' merma(s) este mes' }
      ].map(function (m, i) {
        return '<div class="surface rounded-2xl p-4 bc-fade-up" style="animation-delay:' + (i * 60) + 'ms">' +
          '<p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">' + m.l + '</p>' +
          '<p class="mt-1 text-xl font-extrabold ' + m.c + ' tabular-nums leading-none">' + m.v + '</p>' +
          '<p class="mt-1.5 text-[11px] text-slate-400">' + m.s + '</p></div>';
      }).join('');
    }

    /* -------------------------- Filtro de categorías ----------------------- */
    function pintarCategoriasSelect() {
      var sel = document.getElementById('inv-categoria');
      if (!sel || sel.options.length > 1) return;
      var cats = {};
      cache.inventory.forEach(function (i) { cats[i.categoria] = (cats[i.categoria] || 0) + 1; });
      Object.keys(cats).forEach(function (c) {
        var o = document.createElement('option');
        o.value = c; o.textContent = c + ' (' + cats[c] + ')';
        sel.appendChild(o);
      });
    }

    /* -------------------------------- Tabla -------------------------------- */
    function pintarTabla() {
      var tb = document.getElementById('inv-tbody');
      if (!tb) return;
      var filas = cache.inventory.filter(function (i) {
        if (filtroCat !== 'todas' && i.categoria !== filtroCat) return false;
        if (busqueda && i.nombre.toLowerCase().indexOf(busqueda.toLowerCase()) < 0) return false;
        return true;
      });

      if (!filas.length) {
        tb.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-slate-400 text-xs">Sin insumos que coincidan</td></tr>';
        return;
      }

      tb.innerHTML = filas.map(function (i) {
        var bajo = i.stock <= i.stockMin;
        var cero = i.stock === 0;
        var ratio = i.stockMin ? Math.min(100, Math.round((i.stock / (i.stockMin * 2)) * 100)) : 100;
        var color = cero ? '#e0474c' : bajo ? '#e2a33c' : '#22a06b';
        return '<tr class="border-b border-sand-100 dark:border-slate-800/60 hover:bg-sand-50 dark:hover:bg-slate-800/40 transition">' +
          '<td class="py-2.5 pr-3">' +
            '<div class="flex items-center gap-2">' +
              '<span class="w-2 h-2 rounded-full shrink-0" style="background:' + color + '"></span>' +
              '<div class="min-w-0">' +
                '<p class="font-semibold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(i.nombre) + '</p>' +
                (cero ? '<p class="text-[10px] font-bold text-rose-600 dark:text-rose-400">AGOTADO</p>'
                  : bajo ? '<p class="text-[10px] font-bold text-amber-600 dark:text-amber-400">STOCK BAJO</p>' : '') +
              '</div>' +
            '</div>' +
          '</td>' +
          '<td class="py-2.5 pr-3 text-xs text-slate-500 dark:text-slate-400">' + UI.escapeHtml(i.categoria) + '</td>' +
          '<td class="py-2.5 pr-3">' +
            '<p class="font-bold text-slate-700 dark:text-slate-200 tabular-nums">' + i.stock + ' <span class="text-[10px] font-normal text-slate-400">' + UI.escapeHtml(i.unidad) + '</span></p>' +
            '<div class="h-1 w-20 rounded-full bg-sand-100 dark:bg-slate-800 mt-1 overflow-hidden">' +
              '<div class="h-full rounded-full" style="width:' + ratio + '%;background:' + color + '"></div>' +
            '</div>' +
          '</td>' +
          '<td class="py-2.5 pr-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">' + i.stockMin + '</td>' +
          '<td class="py-2.5 pr-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">' + UI.money(i.costo) + '</td>' +
          '<td class="py-2.5 pr-3 text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">' + UI.money(i.stock * i.costo) + '</td>' +
          '<td class="py-2.5 text-right whitespace-nowrap">' +
            '<div class="inline-flex gap-1">' +
              '<button data-entrada="' + i.id + '" title="Entrada (compra)" class="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 grid place-items-center transition">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg></button>' +
              '<button data-merma="' + i.id + '" title="Merma / desperdicio" class="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 grid place-items-center transition">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"/></svg></button>' +
              '<button data-ajuste="' + i.id + '" title="Ajuste de inventario" class="w-7 h-7 rounded-lg bg-sand-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-sand-200 dark:hover:bg-slate-700 grid place-items-center transition">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 000 3m-3 0h1.5m-9.75 0h9.75"/></svg></button>' +
              '<button data-editar="' + i.id + '" title="Editar" class="w-7 h-7 rounded-lg bg-sand-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-sand-200 dark:hover:bg-slate-700 grid place-items-center transition">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z"/></svg></button>' +
            '</div>' +
          '</td>' +
        '</tr>';
      }).join('');

      tb.querySelectorAll('[data-entrada]').forEach(function (b) {
        b.addEventListener('click', function () { dialogoMovimiento(b.getAttribute('data-entrada'), 'entrada'); });
      });
      tb.querySelectorAll('[data-merma]').forEach(function (b) {
        b.addEventListener('click', function () { dialogoMovimiento(b.getAttribute('data-merma'), 'merma'); });
      });
      tb.querySelectorAll('[data-ajuste]').forEach(function (b) {
        b.addEventListener('click', function () { dialogoAjuste(b.getAttribute('data-ajuste')); });
      });
      tb.querySelectorAll('[data-editar]').forEach(function (b) {
        b.addEventListener('click', function () { dialogoInsumo(b.getAttribute('data-editar')); });
      });
    }

    /* --------------------- Modal: entrada / merma ------------------------- */
    function dialogoMovimiento(insumoId, tipo) {
      var ins = cache.inventory.filter(function (i) { return i.id === insumoId; })[0];
      if (!ins) return;
      var esEntrada = tipo === 'entrada';

      UI.modal({
        title: (esEntrada ? 'Entrada de mercancía' : 'Registrar merma') + ' · ' + ins.nombre,
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'cantidad', label: 'Cantidad (' + ins.unidad + ')', type: 'number', min: 1, step: 1, value: 1 },
          esEntrada ? { name: 'proveedor', label: 'Proveedor', type: 'text', value: ins.proveedor || '', placeholder: 'Nombre del proveedor' }
                   : { name: 'motivo', label: 'Motivo de la merma', type: 'select', value: 'Caducado',
                       options: ['Caducado', 'Ruptura / breakage', 'Sobrante de preparación', 'Devolución', 'Otro'] }
        ]) + '</div>' +
        '<p class="mt-3 text-[11px] text-slate-400">Stock actual: <strong>' + ins.stock + ' ' + UI.escapeHtml(ins.unidad) + '</strong></p>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg ' + (esEntrada ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-500 hover:bg-amber-600') + ' text-white text-sm font-semibold transition">Registrar</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            var cant = Number(d.cantidad) || 0;
            if (cant <= 0) { UI.toast('Cantidad inválida', 'error'); return; }
            var nota = esEntrada ? ('Compra a ' + (d.proveedor || 'proveedor no especificado')) : (d.motivo || 'Merma');
            API.inventario.registrarMovimiento(insumoId, tipo, cant, nota)
              .then(function () {
                closeFn();
                UI.toast((esEntrada ? 'Entrada' : 'Merma') + ' registrada: ' + cant + ' ' + ins.unidad, 'success');
                cargar();
                window.dispatchEvent(new CustomEvent('bc:data-changed'));
              })
              .catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    /* --------------------------- Modal: ajuste ----------------------------- */
    function dialogoAjuste(insumoId) {
      var ins = cache.inventory.filter(function (i) { return i.id === insumoId; })[0];
      if (!ins) return;
      UI.modal({
        title: 'Ajuste de inventario · ' + ins.nombre,
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'stock', label: 'Stock real contado (' + ins.unidad + ')', type: 'number', min: 0, step: 1, value: ins.stock },
          { name: 'motivo', label: 'Motivo', type: 'select', value: 'Conteo físico',
            options: ['Conteo físico', 'Corrección de captura', 'Devolución a proveedor', 'Pérdida'] }
        ]) + '</div>' +
        '<p class="mt-3 text-[11px] text-slate-400">Stock en sistema: <strong>' + ins.stock + '</strong></p>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Aplicar ajuste</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            var real = Math.max(0, Number(d.stock) || 0);
            var diff = real - ins.stock;
            if (diff === 0) { closeFn(); UI.toast('Sin cambios', 'info'); return; }
            API.inventario.registrarMovimiento(insumoId, diff > 0 ? 'entrada' : 'merma', Math.abs(diff), (d.motivo || 'Ajuste') + ' · diferencia ' + diff)
              .then(function () {
                closeFn(); UI.toast('Ajuste aplicado (' + (diff > 0 ? '+' : '') + diff + ')', 'success');
                cargar();
              });
          };
        }
      });
    }

    /* --------------------- Modal: crear/editar insumo ---------------------- */
    function dialogoInsumo(insumoId) {
      var ins = insumoId ? cache.inventory.filter(function (i) { return i.id === insumoId; })[0] : null;
      var cats = {};
      cache.inventory.forEach(function (i) { cats[i.categoria] = 1; });
      var opcionesCat = Object.keys(cats).map(function (c) { return { value: c, label: c }; });
      if (!opcionesCat.length) opcionesCat = ['Bebidas', 'Alimentos', 'Amenidades'].map(function (c) { return { value: c, label: c }; });

      UI.modal({
        title: ins ? 'Editar insumo' : 'Nuevo insumo',
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'nombre', label: 'Nombre', type: 'text', value: ins ? ins.nombre : '', required: true },
          { name: 'categoria', label: 'Categoría', type: 'select', options: opcionesCat, value: ins ? ins.categoria : (opcionesCat[0] ? opcionesCat[0].value : 'Bebidas') },
          { name: 'unidad', label: 'Unidad', type: 'select', value: ins ? ins.unidad : 'botella',
            options: ['botella', 'kg', 'pieza', 'caja', 'paquete', 'litro', 'unidad'].map(function (u) { return { value: u, label: u }; }) },
          { name: 'stock', label: 'Stock actual', type: 'number', min: 0, step: 1, value: ins ? ins.stock : 0 },
          { name: 'stockMin', label: 'Stock mínimo', type: 'number', min: 0, step: 1, value: ins ? ins.stockMin : 5 },
          { name: 'costo', label: 'Costo unitario', type: 'money', value: ins ? ins.costo : 0 },
          { name: 'proveedor', label: 'Proveedor', type: 'text', value: ins ? ins.proveedor : '', col: 2 }
        ]) + '</div>',
        footer: (ins ? '<button data-del class="px-3.5 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/30 text-rose-600 text-sm font-semibold transition mr-auto">Eliminar</button>' : '') +
          '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
          '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Guardar</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          if (ins) {
            mroot.querySelector('[data-del]').onclick = function () {
              UI.confirm('¿Eliminar el insumo "' + ins.nombre + '"?', { danger: true, okText: 'Eliminar' }).then(function (ok) {
                if (!ok) return;
                API.inventario.eliminar(ins.id).then(function () {
                  closeFn(); UI.toast('Insumo eliminado', 'success'); cargar();
                });
              });
            };
          }
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            if (!d.nombre) { UI.toast('El nombre es obligatorio', 'error'); return; }
            d.stock = Number(d.stock) || 0;
            d.stockMin = Number(d.stockMin) || 0;
            d.costo = Number(d.costo) || 0;
            var p = ins ? API.inventario.actualizar(ins.id, d) : API.inventario.crear(d);
            p.then(function () {
              closeFn(); UI.toast(ins ? 'Insumo actualizado' : 'Insumo creado', 'success'); cargar();
            }).catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    /* ----------------------------- Movimientos ------------------------------ */
    function pintarMovimientos() {
      var cont = document.getElementById('inv-movimientos');
      if (!cont) return;
      var porId = {};
      cache.inventory.forEach(function (i) { porId[i.id] = i; });

      if (!cache.movements.length) {
        cont.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">Sin movimientos registrados</p>';
        return;
      }

      cont.innerHTML = cache.movements.slice(0, 60).map(function (m) {
        var ins = porId[m.insumoId] || {};
        var entrada = m.tipo === 'entrada';
        return '<div class="flex items-center gap-3 py-2 px-1 rounded-lg hover:bg-sand-50 dark:hover:bg-slate-800/40 transition">' +
          '<span class="w-7 h-7 rounded-lg grid place-items-center shrink-0 ' + (entrada ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400' : 'bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400') + '">' +
            '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">' +
            (entrada ? '<path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/>' : '<path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"/>') +
            '</svg></span>' +
          '<div class="min-w-0 flex-1">' +
            '<p class="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(ins.nombre || 'Insumo') + '</p>' +
            '<p class="text-[10px] text-slate-400 truncate">' + UI.escapeHtml(m.nota || m.tipo) + '</p>' +
          '</div>' +
          '<div class="text-right shrink-0">' +
            '<p class="text-xs font-bold tabular-nums ' + (entrada ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400') + '">' +
              (entrada ? '+' : '−') + m.cantidad + '</p>' +
            '<p class="text-[10px] text-slate-400">' + UI.fechaCorta(m.fecha) + '</p>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    /* ------------------------------- Recetas ------------------------------- */
    function pintarRecetas() {
      var cont = document.getElementById('inv-recetas');
      if (!cont) return;

      /* Receta estimada por producto del menú según insumos con nombre similar.
         En producción, este bloque se alimenta de la tabla `recipes`. */
      var recetas = [
        { prod: 'Margarita Clásica', ins: ['Tequila Silver', 'Triple Sec', 'Limón'], },
        { prod: 'Piña Colada', ins: ['Ron Blanco', 'Jugo de Piña'] },
        { prod: 'Ceviche de Pescado', ins: ['Pescado fresco', 'Limón', 'Cebolla'] },
        { prod: 'Tostadas de Camarón', ins: ['Camarón Uva', 'Masa de tortilla'] },
        { prod: 'Michelada', ins: ['Cerveza Premium Lager', 'Clavo', 'Limón'] }
      ];
      var porNombre = {};
      cache.inventory.forEach(function (i) { porNombre[i.nombre] = i; });

      cont.innerHTML = recetas.map(function (r) {
        return '<div class="p-2.5 rounded-xl border border-sand-200/70 dark:border-slate-700/70">' +
          '<p class="text-xs font-bold text-slate-700 dark:text-slate-200">' + UI.escapeHtml(r.prod) + '</p>' +
          '<div class="mt-1.5 space-y-0.5">' + r.ins.map(function (n) {
            var ins = porNombre[n];
            var bajo = ins && ins.stock <= ins.stockMin;
            return '<div class="flex items-center gap-1.5 text-[10px]">' +
              '<span class="w-1.5 h-1.5 rounded-full" style="background:' + (ins ? (bajo ? '#e2a33c' : '#22a06b') : '#94a3b8') + '"></span>' +
              '<span class="text-slate-500 dark:text-slate-400">' + UI.escapeHtml(n) + '</span>' +
              '<span class="ml-auto font-semibold text-slate-400">' + (ins ? ins.stock + ' ' + UI.escapeHtml(ins.unidad) : 'n/d') + '</span>' +
            '</div>';
          }).join('') + '</div>' +
        '</div>';
      }).join('');
    }

    /* ----------------------------- Proveedores ----------------------------- */
    function pintarProveedores() {
      var cont = document.getElementById('inv-proveedores');
      if (!cont) return;
      var porProv = {};
      cache.inventory.forEach(function (i) {
        if (!i.proveedor) return;
        if (!porProv[i.proveedor]) porProv[i.proveedor] = { total: 0, items: 0, bajo: 0 };
        porProv[i.proveedor].total += i.stock * i.costo;
        porProv[i.proveedor].items++;
        if (i.stock <= i.stockMin) porProv[i.proveedor].bajo++;
      });
      var keys = Object.keys(porProv);
      if (!keys.length) { cont.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">Sin proveedores</p>'; return; }
      cont.innerHTML = keys.map(function (k) {
        var p = porProv[k];
        return '<div class="flex items-center gap-2 py-1.5 px-1 rounded-lg hover:bg-sand-50 dark:hover:bg-slate-800/40 transition">' +
          '<div class="min-w-0 flex-1">' +
            '<p class="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(k) + '</p>' +
            '<p class="text-[10px] text-slate-400">' + p.items + ' insumo(s)' + (p.bajo ? ' · ' + p.bajo + ' bajo mínimo' : '') + '</p>' +
          '</div>' +
          '<span class="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">' + UI.money(p.total) + '</span>' +
        '</div>';
      }).join('');
    }

    /* ------------------------------- Eventos ------------------------------- */
    var busq = document.getElementById('inv-buscar');
    if (busq) busq.addEventListener('input', function () { busqueda = busq.value.trim(); pintarTabla(); });

    var sel = document.getElementById('inv-categoria');
    if (sel) sel.addEventListener('change', function () { filtroCat = sel.value; pintarTabla(); });

    var btn = document.getElementById('btn-nuevo-insumo');
    if (btn) btn.addEventListener('click', function () { dialogoInsumo(null); });

    cargar();
  }

  BC.Modules.inventario = { render: render, mount: mount };
})(window.BC);
