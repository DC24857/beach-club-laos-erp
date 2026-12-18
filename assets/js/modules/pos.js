/* ==========================================================================
   pos.js — Punto de Venta (POS) y Comandas
   --------------------------------------------------------------------------
   - Catálogo por categorías, búsqueda y asignación a espacio/cliente
   - Comanda abierta por espacio con artículos, notas y cantidades
   - Subtotal, IVA, propina sugerida, descuentos y división de cuenta
   - Cobro por efectivo/tarjeta/transferencia y ticket imprimible
   ========================================================================== */
window.BC = window.BC || {};
BC.Modules = BC.Modules || {};

(function (BC) {
  'use strict';

  var UI = BC.UI, API = BC.API;

  var catActual = 'todas';
  var busqueda = '';
  var cmdActualId = null;   // comanda abierta seleccionada
  /* Configuración operativa: se sincroniza con los ajustes del negocio
     (nombre, IVA y propina sugerida) al montar el módulo. */
  var config = { IVA: 0.16, propina: 0.15, club: 'Beach Club Laos', pie: '', ivaPct: 16 };

  /* --------------------------------- Render -------------------------------- */
  function render() {
    return '' +
      '<div class="grid grid-cols-1 xl:grid-cols-5 gap-4">' +
        /* ----------------------- Catálogo (columna 1-3) -------------------- */
        '<div class="xl:col-span-3 space-y-3">' +
          '<div class="surface rounded-2xl p-4">' +
            '<div class="flex flex-wrap items-center gap-3 mb-3">' +
              '<div class="relative flex-1 min-w-[180px]">' +
                '<svg class="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>' +
                '<input id="pos-buscar" type="search" placeholder="Buscar producto…" class="field pl-9">' +
              '</div>' +
              '<button id="btn-nuevo-producto" class="px-3.5 py-2 rounded-xl bg-sand-100 dark:bg-slate-800 hover:bg-sand-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-sm font-bold transition flex items-center gap-1.5">' +
                '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>' +
                'Producto</button>' +
              '<button id="btn-nueva-comanda" class="px-3.5 py-2 rounded-xl bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-bold transition flex items-center gap-1.5">' +
                '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>' +
                'Nueva comanda</button>' +
            '</div>' +
            '<div id="pos-categorias" class="flex flex-wrap gap-1.5"></div>' +
          '</div>' +
          /* Barra fija (sólo móvil): mantiene visible la comanda mientras
             se recorre el catálogo. */
          '<div id="pos-sticky-cmd" class="xl:hidden sticky top-16 z-10 hidden -mx-4 sm:-mx-6 px-4 sm:px-6 py-2 bg-[#0a0a0c]/90 backdrop-blur border-y border-slate-800">' +
            '<div class="flex items-center gap-2">' +
              '<span class="text-[11px] font-bold text-slate-400">Comanda <span id="sticky-folio" class="text-slate-200">—</span></span>' +
              '<span id="sticky-items" class="text-[10px] text-slate-500"></span>' +
              '<span id="sticky-total" class="ml-auto text-sm font-extrabold text-ocean-300 tabular-nums">—</span>' +
              '<button id="sticky-ver" class="px-2.5 py-1.5 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-[10px] font-bold transition">Ver comanda</button>' +
            '</div>' +
          '</div>' +
          '<div id="pos-catalogo" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">' +
            '<div class="col-span-full h-40 animate-pulse bg-sand-100 dark:bg-slate-800 rounded-xl"></div>' +
          '</div>' +
        '</div>' +

        /* --------------------- Comanda / ticket (columna 4-5) -------------- */
        '<div class="xl:col-span-2" id="cmd-panel">' +
          '<div class="surface rounded-2xl p-4 flex flex-col xl:sticky xl:top-20" style="max-height:calc(100vh - 6rem)">' +
            '<div class="flex items-center justify-between mb-3">' +
              '<div class="min-w-0">' +
                '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">Comanda</h2>' +
                '<p id="cmd-meta" class="text-[11px] text-slate-400 truncate">Sin comanda seleccionada</p>' +
              '</div>' +
              '<span id="cmd-folio" class="px-2 py-0.5 rounded-md bg-sand-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">—</span>' +
            '</div>' +

            '<select id="cmd-selector" class="field mb-3"></select>' +

            '<div id="cmd-items" class="flex-1 overflow-y-auto scroll-thin space-y-1.5 min-h-[140px] max-h-[42vh] xl:max-h-none">' +
              '<p class="text-xs text-slate-400 text-center py-8">Selecciona o crea una comanda para empezar</p>' +
            '</div>' +

            '<div id="cmd-totales" class="mt-3 pt-3 border-t border-sand-200 dark:border-slate-700 space-y-1.5 text-sm"></div>' +

            '<div class="grid grid-cols-2 gap-2 mt-3">' +
              '<button id="btn-dividir" class="px-3 py-2 rounded-xl bg-sand-100 dark:bg-slate-800 hover:bg-sand-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition">Dividir cuenta</button>' +
              '<button id="btn-ticket" class="px-3 py-2 rounded-xl bg-sand-100 dark:bg-slate-800 hover:bg-sand-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition">Ver ticket</button>' +
              '<button id="btn-descuento" class="px-3 py-2 rounded-xl bg-sand-100 dark:bg-slate-800 hover:bg-sand-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition">Descuento</button>' +
              '<button id="btn-cobrar" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition">Cobrar</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* -------------------------------- Montaje -------------------------------- */
  function mount(root) {
    var cache = { products: [], categories: [], spaces: [], clients: [], employees: [], orders: [] };

    function cargar() {
      Promise.all([
        API.pos.catalogo(), API.list('spaces'), API.list('clients'),
        API.list('employees'), API.list('orders'),
        API.configuracion.obtener().catch(function () { return null; })
      ]).then(function (r) {
        cache.products = r[0].products;
        cache.categories = r[0].categories;
        cache.spaces = r[1];
        cache.clients = r[2];
        cache.employees = r[3];
        cache.orders = r[4];
        var cfg = r[5];
        if (cfg) {
          config.club = cfg.nombre || 'Beach Club Laos';
          config.pie = cfg.pieTicket || '';
          config.ivaPct = cfg.ivaPct != null ? cfg.ivaPct : 16;
          config.IVA = config.ivaPct / 100;
          config.propina = (cfg.propinaSugeridaPct != null ? cfg.propinaSugeridaPct : 15) / 100;
        }
        pintarCategorias();
        pintarCatalogo();
        pintarSelector();
        pintarComanda();
      });
    }

    /* ----------------------------- Categorías ------------------------------ */
    function pintarCategorias() {
      var cont = document.getElementById('pos-categorias');
      if (!cont) return;
      var cats = [{ id: 'todas', nombre: 'Todos', color: '#64748b' }].concat(cache.categories);
      cont.innerHTML = cats.map(function (c) {
        var act = c.id === catActual;
        return '<button data-cat="' + c.id + '" class="cat-chip px-3 py-1.5 rounded-lg text-[11px] font-bold transition" ' +
          'style="' + (act ? 'background:' + c.color + ';color:#fff' : 'color:' + c.color + ';background:' + c.color + '1a') + '">' +
          UI.escapeHtml(c.nombre) + '</button>';
      }).join('');
      cont.querySelectorAll('[data-cat]').forEach(function (b) {
        b.addEventListener('click', function () { catActual = b.getAttribute('data-cat'); pintarCategorias(); pintarCatalogo(); });
      });
    }

    /* ------------------------------ Catálogo ------------------------------- */
    function pintarCatalogo() {
      var cont = document.getElementById('pos-catalogo');
      if (!cont) return;
      var prods = cache.products.filter(function (p) {
        if (catActual !== 'todas' && p.categoria !== catActual) return false;
        if (busqueda && p.nombre.toLowerCase().indexOf(busqueda.toLowerCase()) < 0) return false;
        return true;
      });
      if (!prods.length) {
        cont.innerHTML = '<p class="col-span-full text-sm text-slate-400 text-center py-10">Sin productos que coincidan</p>';
        return;
      }
      var catColor = {};
      cache.categories.forEach(function (c) { catColor[c.id] = c.color; });

      cont.innerHTML = prods.map(function (p) {
        var col = catColor[p.categoria] || '#64748b';
        var inactivo = p.activo === false;
        return '<div class="pos-tile flex flex-col gap-1.5' + (inactivo ? ' opacity-60' : '') + '" data-prod="' + p.id + '">' +
          '<div class="flex items-start gap-2 cursor-pointer" data-agg="' + p.id + '">' +
            '<span class="w-7 h-7 rounded-lg grid place-items-center text-white shrink-0" style="background:' + col + '">' +
              '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v12m6-6H6"/></svg>' +
            '</span>' +
            '<span class="min-w-0 flex-1">' +
              '<span class="block text-[11px] font-bold text-slate-700 dark:text-slate-200 leading-tight line-clamp-2">' + UI.escapeHtml(p.nombre) + '</span>' +
              '<span class="block text-xs font-extrabold text-ocean-600 dark:text-ocean-300">' + UI.money(p.precio) + '</span>' +
            '</span>' +
            (inactivo ? '<span class="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[9px] font-bold shrink-0">Inactivo</span>' : '') +
          '</div>' +
          '<div class="flex items-center gap-1">' +
            '<button data-add="' + p.id + '" class="flex-1 px-2 py-1.5 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-[10px] font-bold transition">Agregar</button>' +
            '<button data-edit="' + p.id + '" title="Editar producto" aria-label="Editar ' + UI.escapeHtml(p.nombre) + '" class="w-8 h-8 rounded-lg bg-sand-100 dark:bg-slate-800 hover:bg-ocean-100 dark:hover:bg-ocean-900/40 text-slate-500 dark:text-slate-400 hover:text-ocean-600 grid place-items-center transition shrink-0">' +
              '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487z"/></svg>' +
            '</button>' +
            '<button data-del="' + p.id + '" title="Quitar del catálogo" aria-label="Quitar ' + UI.escapeHtml(p.nombre) + ' del catálogo" class="w-8 h-8 rounded-lg bg-sand-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/40 text-slate-500 dark:text-slate-400 hover:text-rose-600 grid place-items-center transition shrink-0">' +
              '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>' +
            '</button>' +
          '</div>' +
        '</div>';
      }).join('');

      /* Agregar a la comanda (clic en la ficha o botón "Agregar"). */
      cont.querySelectorAll('[data-agg], [data-add]').forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var id = b.getAttribute('data-agg') || b.getAttribute('data-add');
          var p = cache.products.filter(function (x) { return x.id === id; })[0];
          if (p) agregarProducto(p);
        });
      });
      /* Editar producto del catálogo. */
      cont.querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var p = cache.products.filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0];
          if (p) dialogoProducto(p);
        });
      });
      /* Quitar producto del catálogo. */
      cont.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var p = cache.products.filter(function (x) { return x.id === b.getAttribute('data-del'); })[0];
          if (p) confirmarQuitarProducto(p);
        });
      });
    }

    /* --------------------- Alta / edición de un producto ------------------ */
    function dialogoProducto(producto) {
      var esNuevo = !producto;
      var p = producto || { nombre: '', categoria: (cache.categories[0] || {}).id || '', precio: 0, costo: 0, unidad: 'servicio', activo: true };
      var opcionesCat = cache.categories.map(function (c) { return { value: c.id, label: c.nombre }; });
      if (opcionesCat.length && !opcionesCat.some(function (o) { return o.value === p.categoria; })) {
        opcionesCat.unshift({ value: p.categoria, label: p.categoria || 'Sin categoría' });
      }

      UI.modal({
        title: esNuevo ? 'Nuevo producto del catálogo' : 'Editar producto',
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'nombre', label: 'Nombre del producto', type: 'text', value: p.nombre, col: 2, required: true, placeholder: 'Ej. Margarita de fresa' },
          { name: 'categoria', label: 'Categoría', type: 'select', value: p.categoria, options: opcionesCat },
          { name: 'precio', label: 'Precio de venta', type: 'money', value: p.precio },
          { name: 'costo', label: 'Costo', type: 'money', value: p.costo },
          { name: 'unidad', label: 'Unidad', type: 'text', value: p.unidad, placeholder: 'servicio, botella...' },
          { name: 'activo', label: 'Activo en el menú', type: 'checkbox', value: p.activo !== false, col: 2 }
        ]) + '</div>' +
        (esNuevo ? '' : '<p class="mt-3 text-[11px] text-slate-400">Las comandas ya cobradas conservan su propio nombre y precio, por lo que este cambio no altera tickets anteriores.</p>'),
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">' +
                (esNuevo ? 'Agregar al catálogo' : 'Guardar cambios') + '</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            if (!d.nombre || !String(d.nombre).trim()) { UI.toast('Escribe el nombre del producto', 'error'); return; }
            var data = {
              nombre: String(d.nombre).trim(),
              categoria: d.categoria || '',
              precio: d.precio || 0,
              costo: d.costo || 0,
              unidad: d.unidad || 'servicio',
              activo: !!d.activo
            };
            var promesa = esNuevo
              ? API.pos.crearProducto(data)
              : API.pos.actualizarProducto(p.id, data);
            promesa.then(function (prod) {
              closeFn();
              UI.toast(esNuevo ? prod.nombre + ' agregado al catálogo' : prod.nombre + ' actualizado', 'success');
              cargar();
            }).catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    function confirmarQuitarProducto(p) {
      UI.confirm('¿Quitar "' + p.nombre + '" del catálogo de productos? Las comandas ya cobradas conservan su copia.', { okText: 'Quitar del catálogo', danger: true })
        .then(function (ok) {
          if (!ok) return;
          API.pos.eliminarProducto(p.id).then(function () {
            UI.toast(p.nombre + ' quitado del catálogo', 'success');
            cargar();
          }).catch(function (e) { UI.toast(e.message, 'error'); });
        });
    }

    /* --------------------- Selector de comandas abiertas ------------------- */
    function pintarSelector() {
      var sel = document.getElementById('cmd-selector');
      if (!sel) return;
      var abiertas = cache.orders.filter(function (o) { return o.estado === 'abierta'; });
      sel.innerHTML = '<option value="">— Comandas abiertas (' + abiertas.length + ') —</option>' +
        abiertas.map(function (o) {
          var sp = cache.spaces.filter(function (s) { return s.id === o.espacio; })[0];
          return '<option value="' + o.id + '"' + (o.id === cmdActualId ? ' selected' : '') + '>' +
            UI.escapeHtml(o.folio + ' · ' + (sp ? sp.nombre : 'Sin espacio') + ' · ' + UI.money(o.total)) + '</option>';
        }).join('');
      if (cmdActualId && !abiertas.some(function (o) { return o.id === cmdActualId; })) cmdActualId = null;
    }

    /* ---------------------------- Pintar comanda --------------------------- */
    function pintarComanda() {
      var itemsCont = document.getElementById('cmd-items');
      var totCont = document.getElementById('cmd-totales');
      var meta = document.getElementById('cmd-meta');
      var folio = document.getElementById('cmd-folio');
      if (!itemsCont) return;

      var cmd = cache.orders.filter(function (o) { return o.id === cmdActualId && o.estado === 'abierta'; })[0];

      if (!cmd) {
        itemsCont.innerHTML = '<p class="text-xs text-slate-400 text-center py-8">Selecciona o crea una comanda para empezar</p>';
        totCont.innerHTML = '';
        meta.textContent = 'Sin comanda seleccionada';
        folio.textContent = '—';
        var barra = document.getElementById('pos-sticky-cmd');
        if (barra) barra.classList.add('hidden');
        return;
      }

      /* Barra fija de móvil: comanda activa, artículos y total. */
      var barra = document.getElementById('pos-sticky-cmd');
      if (barra) {
        barra.classList.remove('hidden');
        var fSticky = document.getElementById('sticky-folio');
        var iSticky = document.getElementById('sticky-items');
        var tSticky = document.getElementById('sticky-total');
        if (fSticky) fSticky.textContent = cmd.folio;
        if (iSticky) iSticky.textContent = '· ' + cmd.items.length + (cmd.items.length === 1 ? ' artículo' : ' artículos');
        if (tSticky) tSticky.textContent = UI.money(cmd.total);
      }

      var sp = cache.spaces.filter(function (s) { return s.id === cmd.espacio; })[0];
      var cli = cmd.clienteId ? cache.clients.filter(function (c) { return c.id === cmd.clienteId; })[0] : null;
      var emp = cmd.meseroId ? cache.employees.filter(function (e) { return e.id === cmd.meseroId; })[0] : null;

      meta.textContent = (sp ? sp.nombre : 'Sin espacio') + ' · ' + (cli ? cli.nombre : 'Walk-in') + (emp ? ' · ' + emp.nombre : '');
      folio.textContent = cmd.folio;

      if (!cmd.items.length) {
        itemsCont.innerHTML = '<p class="text-xs text-slate-400 text-center py-8">Agrega productos del catálogo</p>';
      } else {
        itemsCont.innerHTML = cmd.items.map(function (it) {
          var clave = API.pos.claveItem(it);
          return '<div class="p-2 rounded-xl bg-sand-50 dark:bg-slate-800/60 border border-sand-200/60 dark:border-slate-700/70">' +
            '<div class="flex items-center gap-2">' +
              '<div class="min-w-0 flex-1">' +
                '<p class="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">' + UI.escapeHtml(it.nombre) + '</p>' +
                '<p class="text-[10px] text-slate-400">' + UI.money(it.precioUnitario) + ' c/u</p>' +
              '</div>' +
              '<div class="flex items-center gap-1 shrink-0">' +
                '<button data-menos="' + UI.escapeHtml(clave) + '" class="w-7 h-7 rounded-md bg-white dark:bg-slate-700 border border-sand-200 dark:border-slate-600 grid place-items-center text-slate-500 hover:text-rose-600 transition">−</button>' +
                '<span class="w-6 text-center text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">' + it.cantidad + '</span>' +
                '<button data-mas="' + UI.escapeHtml(clave) + '" class="w-7 h-7 rounded-md bg-white dark:bg-slate-700 border border-sand-200 dark:border-slate-600 grid place-items-center text-slate-500 hover:text-emerald-600 transition">+</button>' +
              '</div>' +
              '<p class="text-xs font-extrabold text-slate-700 dark:text-slate-200 tabular-nums w-[68px] text-right shrink-0">' + UI.money(it.importe) + '</p>' +
              '<button data-quitar="' + UI.escapeHtml(clave) + '" title="Quitar de la comanda" class="w-7 h-7 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 grid place-items-center transition shrink-0">' +
                '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>' +
              '</button>' +
            '</div>' +
            '<div class="flex items-center gap-1.5 mt-1.5">' +
              '<button data-duplicar="' + UI.escapeHtml(clave) + '" class="flex-1 px-2 py-1.5 rounded-lg bg-ocean-50 dark:bg-ocean-900/30 hover:bg-ocean-100 dark:hover:bg-ocean-900/50 text-[10px] font-bold text-ocean-700 dark:text-ocean-300 transition">+ Agregar de nuevo</button>' +
              '<button data-quitar="' + UI.escapeHtml(clave) + '" class="flex-1 px-2 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/30 text-[10px] font-bold text-rose-600 dark:text-rose-400 transition">− Quitar de la comanda</button>' +
            '</div>' +
          '</div>';
        }).join('');
      }

      // Totales
      var t = API.calcularTotales(cmd.items, cmd.descuento, cmd.propinaPct || 0);
      totCont.innerHTML =
        linea('Subtotal', UI.money(t.subtotal)) +
        (t.descuento ? linea('Descuento', '−' + UI.money(t.descuento), 'text-rose-600 dark:text-rose-400') : '') +
        linea('IVA (' + config.ivaPct + '%)', UI.money(t.iva)) +
        linea('Propina sugerida (' + Math.round(config.propina * 100) + '%)', UI.money(cmd.propinaPct ? t.propina : API.calcularTotales(cmd.items, cmd.descuento, config.propina).propina), 'text-gold-600 dark:text-gold-400') +
        '<div class="flex items-center justify-between pt-2 mt-1 border-t border-sand-200 dark:border-slate-700">' +
          '<span class="font-bold text-slate-800 dark:text-slate-100 text-sm">Total</span>' +
          '<span class="text-xl font-extrabold text-ocean-600 dark:text-ocean-300 tabular-nums">' + UI.money(cmd.total) + '</span>' +
        '</div>';

      itemsCont.querySelectorAll('[data-mas]').forEach(function (b) {
        b.addEventListener('click', function () {
          var clave = b.getAttribute('data-mas');
          var it = cmd.items.filter(function (x) { return API.pos.coincideItem(x, clave); })[0];
          if (!it) return;
          API.pos.modificarCantidad(cmd.id, clave, it.cantidad + 1)
            .then(function () { cargar(); });
        });
      });
      itemsCont.querySelectorAll('[data-menos]').forEach(function (b) {
        b.addEventListener('click', function () {
          var clave = b.getAttribute('data-menos');
          var it = cmd.items.filter(function (x) { return API.pos.coincideItem(x, clave); })[0];
          if (!it) return;
          API.pos.modificarCantidad(cmd.id, clave, it.cantidad - 1)
            .then(function () { cargar(); });
        });
      });
      /* Agrega el mismo producto como un renglón independiente. */
      itemsCont.querySelectorAll('[data-duplicar]').forEach(function (b) {
        b.addEventListener('click', function () {
          var clave = b.getAttribute('data-duplicar');
          var it = cmd.items.filter(function (x) { return API.pos.coincideItem(x, clave); })[0];
          if (!it) return;
          var p = cache.products.filter(function (x) { return x.id === it.productoId; })[0];
          if (!p) { UI.toast('El producto ya no está en el catálogo', 'warn'); return; }
          API.pos.agregarLinea(cmd.id, p, 1).then(function () {
            UI.toast(it.nombre + ' agregado como renglón nuevo', 'success');
            cargar();
          }).catch(function (e) { UI.toast(e.message, 'error'); });
        });
      });
      itemsCont.querySelectorAll('[data-quitar]').forEach(function (b) {
        b.addEventListener('click', function () {
          API.pos.quitarItem(cmd.id, b.getAttribute('data-quitar')).then(function () { cargar(); });
        });
      });
    }

    function linea(label, valor, cls) {
      return '<div class="flex items-center justify-between text-xs"><span class="text-slate-500 dark:text-slate-400">' + label + '</span>' +
        '<span class="font-semibold tabular-nums ' + (cls || 'text-slate-700 dark:text-slate-200') + '">' + valor + '</span></div>';
    }

    /* ---------------------- Agregar producto a comanda --------------------- */
    function agregarProducto(p) {
      if (!p) return;
      if (p.activo === false) {
        UI.toast(p.nombre + ' está inactivo: actívalo para venderlo', 'warn');
        return;
      }
      if (!cmdActualId) {
        dialogoNuevaComanda(function (nueva) {
          cmdActualId = nueva.id;
          API.pos.agregarItem(nueva.id, p, 1).then(function () {
            UI.toast(p.nombre + ' agregado a ' + nueva.folio, 'success'); cargar();
          });
        });
        return;
      }
      API.pos.agregarItem(cmdActualId, p, 1).then(function () {
        UI.toast(p.nombre + ' agregado', 'success');
        cargar();
      });
    }

    /* ------------------------ Nueva comanda (modal) ------------------------ */
    function dialogoNuevaComanda(after) {
      var opcionesEspacio = cache.spaces.filter(function (s) { return s.estado !== 'mantenimiento'; })
        .map(function (s) { return { value: s.id, label: s.nombre + ' · ' + s.tipo + ' · ' + s.estado }; });
      opcionesEspacio.unshift({ value: '', label: '— Sin espacio (barra / para llevar) —' });

      UI.modal({
        title: 'Abrir comanda',
        body: '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
          { name: 'espacio', label: 'Espacio / Mesa', type: 'select', options: opcionesEspacio },
          { name: 'clienteId', label: 'Cliente', type: 'select',
            options: [{ value: '', label: '— Walk-in —' }].concat(cache.clients.map(function (c) { return { value: c.id, label: c.nombre + (c.vip ? '  ★' : '') }; })) },
          { name: 'meseroId', label: 'Mesero', type: 'select',
            options: [{ value: '', label: '— Sin asignar —' }].concat(
              cache.employees.filter(function (e) { return e.rol === 'Mesero' || e.rol === 'Bartender'; })
                .map(function (e) { return { value: e.id, label: e.nombre }; })) },
          { name: 'notas', label: 'Notas de la comanda', type: 'textarea', col: 2, placeholder: 'Indicaciones especiales, número de personas...' }
        ]) + '</div>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Abrir comanda</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            API.pos.crearComanda({
              espacio: d.espacio || null, clienteId: d.clienteId || null,
              meseroId: d.meseroId || null, notas: d.notas || ''
            }).then(function (nueva) {
              closeFn();
              /* La comanda recién abierta queda seleccionada para poder
                 agregarle productos de inmediato. */
              cmdActualId = nueva.id;
              UI.toast('Comanda ' + nueva.folio + ' abierta', 'success');
              cargar();
              if (after) after(nueva);
            }).catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    /* ---------------------------- Dividir cuenta --------------------------- */
    function dialogoDividir() {
      var cmd = cache.orders.filter(function (o) { return o.id === cmdActualId; })[0];
      if (!cmd) { UI.toast('Selecciona una comanda abierta', 'warn'); return; }
      if (!cmd.items.length) { UI.toast('La comanda no tiene productos', 'warn'); return; }

      UI.modal({
        title: 'Dividir cuenta · ' + cmd.folio,
        body: '<p class="text-sm text-slate-600 dark:text-slate-300 mb-3">Indica el número de personas. El total de <strong>' + UI.money(cmd.total) + '</strong> se repartirá en partes iguales.</p>' +
          '<div class="grid grid-cols-1 mb-3">' + UI.formFields([
            { name: 'split-personas', label: 'Número de personas', type: 'number', min: 1, max: 30, value: 2 }
          ]) + '</div>' +
          '<div id="split-preview" class="space-y-1.5 max-h-52 overflow-y-auto scroll-thin"></div>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Generar división</button>',
        onMount: function (mroot, closeFn) {
          var inp = mroot.querySelector('#split-personas');
          var prev = mroot.querySelector('#split-preview');
          function render(n) {
            var base = Math.floor((cmd.total / n) * 100) / 100;
            var rest = Math.round((cmd.total - base * n) * 100) / 100;
            prev.innerHTML = Array.from({ length: n }, function (_, i) {
              var monto = i === 0 ? Math.round((base + rest) * 100) / 100 : base;
              return '<div class="flex items-center justify-between p-2 rounded-lg bg-sand-50 dark:bg-slate-800/60 text-xs">' +
                '<span class="font-semibold text-slate-600 dark:text-slate-300">Persona ' + (i + 1) + '</span>' +
                '<span class="font-bold text-ocean-600 dark:text-ocean-300 tabular-nums">' + UI.money(monto) + '</span></div>';
            }).join('');
          }
          render(2);
          inp.addEventListener('input', function () { render(Math.max(1, parseInt(inp.value, 10) || 1)); });
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var n = Math.max(1, parseInt(inp.value, 10) || 1);
            API.pos.dividirCuenta(cmd.id, n).then(function () {
              closeFn();
              UI.toast('Cuenta dividida en ' + n + ' partes', 'success');
              cargar();
              mostrarDivision(cmd);
            });
          };
        }
      });
    }

    function mostrarDivision(cmd) {
      if (!cmd.division) return;
      var d = cmd.division;
      UI.modal({
        title: 'División de cuenta · ' + cmd.folio,
        body: '<div class="space-y-1.5">' + d.partes.map(function (p) {
          return '<div class="flex items-center justify-between p-2.5 rounded-xl bg-sand-50 dark:bg-slate-800/60 border border-sand-200/60 dark:border-slate-700/70">' +
            '<span class="text-sm font-semibold text-slate-700 dark:text-slate-200">Persona ' + p.indice + '</span>' +
            '<span class="font-bold text-ocean-600 dark:text-ocean-300 tabular-nums">' + UI.money(p.monto) + '</span></div>';
        }).join('') + '</div>',
        footer: '<button data-print class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Imprimir divisiones</button>'
      });
    }

    /* ------------------------------ Descuento ------------------------------ */
    function dialogoDescuento() {
      var cmd = cache.orders.filter(function (o) { return o.id === cmdActualId; })[0];
      if (!cmd) { UI.toast('Selecciona una comanda abierta', 'warn'); return; }
      UI.modal({
        title: 'Aplicar descuento · ' + cmd.folio,
        body: '<div class="grid grid-cols-1 gap-3">' + UI.formFields([
          { name: 'descuento', label: 'Descuento en pesos', type: 'money', value: cmd.descuento || 0, help: 'Máximo sugerido: 20% del subtotal (' + UI.money(cmd.subtotal * 0.2) + ')' }
        ]) + '</div>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-semibold transition">Aplicar</button>',
        onMount: function (mroot, closeFn) {
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            var desc = Math.min(d.descuento || 0, cmd.subtotal);
            API.update('orders', cmd.id, { descuento: desc }).then(function () {
              var t = API.calcularTotales(cmd.items, desc, cmd.propinaPct || 0);
              return API.update('orders', cmd.id, { subtotal: t.subtotal, iva: t.iva, propina: t.propina, total: t.total });
            }).then(function () {
              closeFn(); UI.toast('Descuento aplicado', 'success'); cargar();
            });
          };
        }
      });
    }

    /* -------------------------------- Cobrar -------------------------------- */
    function dialogoCobrar() {
      var cmd = cache.orders.filter(function (o) { return o.id === cmdActualId; })[0];
      if (!cmd) { UI.toast('Selecciona una comanda abierta', 'warn'); return; }
      if (!cmd.items.length) { UI.toast('La comanda no tiene productos', 'warn'); return; }

      var sugerido = API.calcularTotales(cmd.items, cmd.descuento, config.propina).total;
      UI.modal({
        title: 'Cobrar · ' + cmd.folio,
        body:
          '<div class="p-3 rounded-xl bg-ocean-50 dark:bg-ocean-900/25 mb-4 flex items-center justify-between">' +
            '<span class="text-sm font-semibold text-slate-600 dark:text-slate-300">Total a cobrar</span>' +
            '<span id="cobro-total" class="text-2xl font-extrabold text-ocean-700 dark:text-ocean-300 tabular-nums">' + UI.money(sugerido) + '</span>' +
          '</div>' +
          '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">' + UI.formFields([
            { name: 'propinaPct', label: 'Propina', type: 'select', value: String(config.propina),
              options: [
                { value: '0', label: 'Sin propina' },
                { value: '0.10', label: '10%' },
                { value: String(config.propina), label: Math.round(config.propina * 100) + '% (sugerida)' },
                { value: '0.20', label: '20%' }
              ] },
            { name: 'descuento', label: 'Descuento', type: 'money', value: cmd.descuento || 0 },
            { name: 'metodoPago', label: 'Método de pago', type: 'select', value: 'efectivo',
              options: [{ value: 'efectivo', label: 'Efectivo' }, { value: 'tarjeta', label: 'Tarjeta' }, { value: 'transferencia', label: 'Transferencia' }] },
            { name: 'recibido', label: 'Efectivo recibido', type: 'money', value: '' }
          ]) + '</div>' +
          '<div id="cobro-cambio" class="mt-3 p-2.5 rounded-lg text-sm font-semibold hidden"></div>',
        footer: '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
                '<button data-save class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition">Confirmar cobro</button>',
        onMount: function (mroot, closeFn) {
          function recalc() {
            var d = UI.readForm(mroot);
            var t = API.calcularTotales(cmd.items, d.descuento || 0, parseFloat(d.propinaPct) || 0);
            mroot.querySelector('#cobro-total').textContent = UI.money(t.total);
            var box = mroot.querySelector('#cobro-cambio');
            if (d.metodoPago === 'efectivo' && d.recibido) {
              var cambio = d.recibido - t.total;
              box.classList.remove('hidden');
              box.className = 'mt-3 p-2.5 rounded-lg text-sm font-semibold ' + (cambio >= 0
                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400');
              box.textContent = cambio >= 0 ? 'Cambio: ' + UI.money(cambio) : 'Faltan ' + UI.money(Math.abs(cambio));
            } else { box.classList.add('hidden'); }
          }
          mroot.querySelectorAll('input, select').forEach(function (el) { el.addEventListener('input', recalc); el.addEventListener('change', recalc); });
          recalc();
          mroot.querySelector('[data-cancel]').onclick = closeFn;
          mroot.querySelector('[data-save]').onclick = function () {
            var d = UI.readForm(mroot);
            var t = API.calcularTotales(cmd.items, d.descuento || 0, parseFloat(d.propinaPct) || 0);
            if (d.metodoPago === 'efectivo' && d.recibido && d.recibido < t.total) {
              UI.toast('El efectivo recibido es menor al total', 'error');
              return;
            }
            API.pos.cerrarComanda(cmd.id, d.metodoPago, parseFloat(d.propinaPct) || 0, d.descuento || 0)
              .then(function () {
                // Acumula consumo en el espacio y registra visita del cliente
                var sp = cache.spaces.filter(function (s) { return s.id === cmd.espacio; })[0];
                var chain = Promise.resolve();
                if (sp) chain = chain.then(function () { return API.update('spaces', sp.id, { consumoAcumulado: (sp.consumoAcumulado || 0) + t.total }); });
                if (cmd.clienteId) chain = chain.then(function () { return API.crm.registrarVisita(cmd.clienteId, t.total); });
                return chain;
              })
              .then(function () {
                cmdActualId = null;
                closeFn();
                UI.toast('Cobro registrado: ' + UI.money(t.total), 'success');
                cargar();
                window.dispatchEvent(new CustomEvent('bc:data-changed'));
              })
              .catch(function (e) { UI.toast(e.message, 'error'); });
          };
        }
      });
    }

    /* -------------------------------- Ticket -------------------------------- */
    function verTicket() {
      var cmd = cache.orders.filter(function (o) { return o.id === cmdActualId; })[0];
      if (!cmd) { UI.toast('Selecciona una comanda', 'warn'); return; }
      var sp = cache.spaces.filter(function (s) { return s.id === cmd.espacio; })[0];
      var cli = cmd.clienteId ? cache.clients.filter(function (c) { return c.id === cmd.clienteId; })[0] : null;
      var emp = cmd.meseroId ? cache.employees.filter(function (e) { return e.id === cmd.meseroId; })[0] : null;

      var html =
        '<div class="text-center mb-3">' +
          '<p class="font-display text-lg font-bold">' + UI.escapeHtml(config.club) + '</p>' +
          '<p class="text-[10px] uppercase tracking-widest">Beach Club · Punto de Venta</p>' +
        '</div>' +
        '<div class="print-rule"></div>' +
        '<div class="print-row"><span>Ticket</span><span>' + UI.escapeHtml(cmd.folio) + '</span></div>' +
        '<div class="print-row"><span>Fecha</span><span>' + UI.fechaHora(cmd.cerradoEn || cmd.abiertoEn) + '</span></div>' +
        '<div class="print-row"><span>Espacio</span><span>' + UI.escapeHtml(sp ? sp.nombre : 'Barra') + '</span></div>' +
        '<div class="print-row"><span>Cliente</span><span>' + UI.escapeHtml(cli ? cli.nombre : 'Walk-in') + '</span></div>' +
        '<div class="print-row"><span>Atendió</span><span>' + UI.escapeHtml(emp ? emp.nombre : '—') + '</span></div>' +
        '<div class="print-rule"></div>' +
        cmd.items.map(function (it) {
          return '<div class="print-row"><span>' + it.cantidad + ' x ' + UI.escapeHtml(it.nombre) + '</span><span>' + UI.money(it.importe) + '</span></div>';
        }).join('') +
        '<div class="print-rule"></div>' +
        '<div class="print-row"><span>Subtotal</span><span>' + UI.money(cmd.subtotal) + '</span></div>' +
        (cmd.descuento ? '<div class="print-row"><span>Descuento</span><span>-' + UI.money(cmd.descuento) + '</span></div>' : '') +
        '<div class="print-row"><span>IVA ' + config.ivaPct + '%</span><span>' + UI.money(cmd.iva) + '</span></div>' +
        '<div class="print-row"><span>Propina</span><span>' + UI.money(cmd.propina) + '</span></div>' +
        '<div class="print-row font-bold" style="font-size:13px"><span>TOTAL</span><span>' + UI.money(cmd.total) + '</span></div>' +
        '<div class="print-rule"></div>' +
        '<div class="text-center" style="font-size:10px"><p>' + UI.escapeHtml(config.pie || ('¡Gracias por su visita! Te esperamos en ' + config.club)) + '</p></div>';

      UI.imprimirTicket(html);
    }

    /* -------------------------------- Eventos ------------------------------- */
    var busq = document.getElementById('pos-buscar');
    if (busq) busq.addEventListener('input', function () { busqueda = busq.value.trim(); pintarCatalogo(); });

    var sel = document.getElementById('cmd-selector');
    if (sel) sel.addEventListener('change', function () { cmdActualId = sel.value || null; pintarComanda(); });

    var btnNueva = document.getElementById('btn-nueva-comanda');
    if (btnNueva) btnNueva.addEventListener('click', function () { dialogoNuevaComanda(); });

    var btnNuevoProducto = document.getElementById('btn-nuevo-producto');
    if (btnNuevoProducto) btnNuevoProducto.addEventListener('click', function () { dialogoProducto(null); });

    var btnSticky = document.getElementById('sticky-ver');
    if (btnSticky) {
      btnSticky.addEventListener('click', function () {
        var panel = document.getElementById('cmd-panel');
        if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    var btnCobrar = document.getElementById('btn-cobrar');
    if (btnCobrar) btnCobrar.addEventListener('click', dialogoCobrar);

    var btnDiv = document.getElementById('btn-dividir');
    if (btnDiv) btnDiv.addEventListener('click', dialogoDividir);

    var btnDesc = document.getElementById('btn-descuento');
    if (btnDesc) btnDesc.addEventListener('click', dialogoDescuento);

    var btnTick = document.getElementById('btn-ticket');
    if (btnTick) btnTick.addEventListener('click', verTicket);

    cargar();
  }

  BC.Modules.pos = { render: render, mount: mount };
})(window.BC);
