/* ==========================================================================
   ui.js — Utilidades de interfaz: formateo, toasts, modales, confirmaciones
   ========================================================================== */
window.BC = window.BC || {};

(function (BC) {
  'use strict';

  /* ------------------------------- Formato -------------------------------- */
  var fmtMXN = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2 });
  var fmtNum = new Intl.NumberFormat('es-MX');

  function money(n) { return fmtMXN.format(Number(n) || 0); }
  function num(n) { return fmtNum.format(Number(n) || 0); }
  function pct(n) { return (Number(n) || 0).toFixed(1) + '%'; }

  function fecha(iso) {
    if (!iso) return '—';
    var d = new Date(iso.length <= 10 ? iso + 'T12:00:00' : iso);
    if (isNaN(d)) return '—';
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function fechaCorta(iso) {
    if (!iso) return '—';
    var d = new Date(iso.length <= 10 ? iso + 'T12:00:00' : iso);
    if (isNaN(d)) return '—';
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
  }
  function hora(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d)) return '—';
    return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  }
  function fechaHora(iso) {
    if (!iso) return '—';
    return fecha(iso) + ' · ' + hora(iso);
  }
  function relativo(iso) {
    if (!iso) return '—';
    var diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (diff < 60) return 'hace instantes';
    if (diff < 3600) return 'hace ' + Math.floor(diff / 60) + ' min';
    if (diff < 86400) return 'hace ' + Math.floor(diff / 3600) + ' h';
    return 'hace ' + Math.floor(diff / 86400) + ' d';
  }
  function hoy() { return new Date().toISOString().slice(0, 10); }

  /* Construye las entidades HTML en tiempo de ejecucion (evita literales que
     algunos editores alteran al copiar). */
  var AMP = String.fromCharCode(38);
  var HTML_ENTITIES = {
    '&': AMP + 'amp;',
    '<': AMP + 'lt;',
    '>': AMP + 'gt;',
    '"': AMP + 'quot;',
    '\'': AMP + '#39;'
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return HTML_ENTITIES[c];
    });
  }

  /* -------------------------------- Toast --------------------------------- */
  var toastHost = null;
  function toast(mensaje, tipo) {
    toastHost = toastHost || document.getElementById('toast-host');
    if (!toastHost) return;
    var tipo = tipo || 'info';
    var colores = {
      success: 'bg-emerald-600 text-white',
      error: 'bg-rose-600 text-white',
      warn: 'bg-amber-500 text-white',
      info: 'bg-slate-800 text-white dark:bg-slate-700'
    };
    var iconos = {
      success: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>',
      error: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>',
      warn: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v4m0 4h.01M10.3 3.9L2.4 17.5A2 2 0 004.1 20.5h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/></svg>',
      info: '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>'
    };
    var el = document.createElement('div');
    el.className = 'bc-toast flex items-center gap-2.5 px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium ' + (colores[tipo] || colores.info);
    el.innerHTML = (iconos[tipo] || '') + '<span>' + escapeHtml(mensaje) + '</span>';
    toastHost.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .25s, transform .25s';
      el.style.opacity = '0'; el.style.transform = 'translateX(12px)';
      setTimeout(function () { el.remove(); }, 260);
    }, 2800);
  }

  /* -------------------------------- Modal --------------------------------- */
  /**
   * Abre un modal genérico.
   * @param {Object} opts {title, body(HTML string), size, footer(HTML), onMount(root, close)}
   * @returns {Function} close()
   */
  function modal(opts) {
    opts = opts || {};
    var overlay = document.createElement('div');
    overlay.className = 'bc-overlay flex items-center justify-center p-4 bc-scale-in';
    var sizeCls = opts.size === 'lg' ? 'max-w-3xl' : opts.size === 'sm' ? 'max-w-sm' : 'max-w-lg';
    overlay.innerHTML =
      '<div class="bc-panel w-full ' + sizeCls + ' surface-solid rounded-2xl shadow-2xl overflow-hidden">' +
        '<div class="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-sand-200 dark:border-slate-700">' +
          '<h3 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px]">' + (opts.title || '') + '</h3>' +
          '<button data-close class="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition p-1 rounded-lg hover:bg-sand-100 dark:hover:bg-slate-700" aria-label="Cerrar">' +
            '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>' +
          '</button>' +
        '</div>' +
        '<div data-body class="px-5 py-4 overflow-y-auto scroll-thin text-sm text-slate-700 dark:text-slate-300">' + (opts.body || '') + '</div>' +
        (opts.footer ? '<div data-footer class="px-5 py-3.5 border-t border-sand-200 dark:border-slate-700 bg-sand-50 dark:bg-slate-800/40 flex flex-wrap justify-end gap-2">' + opts.footer + '</div>' : '') +
      '</div>';

    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    function close() {
      if (!overlay.parentNode) return;
      overlay.remove();
      /* Sólo se restaura el scroll cuando no queda ningún modal abierto
         (los modales anidados se cierran de dentro hacia fuera). */
      if (!document.querySelector('.bc-overlay')) document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      if (opts.onClose) opts.onClose();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.hasAttribute('data-close')) close();
    });

    if (opts.onMount) opts.onMount(overlay, close);
    return close;
  }

  /** Confirmación con promesa booleana. Resuelve false al cerrar con ESC o clic en el overlay. */
  function confirmar(mensaje, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var settled = false;
      var cleanupKey = null;
      var aceptado = false;   // distingue "OK" de un cierre por ESC / overlay
      function done(value) {
        if (settled) return;
        settled = true;
        resolve(value);
      }
      var close = modal({
        title: opts.title || 'Confirmar acción',
        size: 'sm',
        body: '<p class="text-slate-600 dark:text-slate-300 leading-relaxed">' + escapeHtml(mensaje) + '</p>',
        footer:
          '<button data-cancel class="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-sand-100 dark:hover:bg-slate-700 transition">Cancelar</button>' +
          '<button data-ok class="px-3.5 py-2 rounded-lg text-sm font-semibold text-white ' + (opts.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-ocean-600 hover:bg-ocean-700') + ' transition">' +
          escapeHtml(opts.okText || 'Confirmar') + '</button>',
        onClose: function () {
          if (cleanupKey) cleanupKey();
          /* Si el cierre lo provoca el botón OK, ya se resolvió con true. */
          done(aceptado ? true : false);
        },
        onMount: function (root, closeFn) {
          root.querySelector('[data-cancel]').onclick = function () { closeFn(); };
          root.querySelector('[data-ok]').onclick = function () {
            aceptado = true;
            done(true);
            closeFn();
          };
          /* Cerrar con ESC o clic fuera resuelve como cancelado. */
          var onKey = function (e) {
            if (e.key === 'Escape') { closeFn(); }
          };
          document.addEventListener('keydown', onKey);
          cleanupKey = function () { document.removeEventListener('keydown', onKey); };
        }
      });
      void close;
    });
  }

  /* --------------------- Generador de formularios HTML -------------------- */
  /**
   * Genera HTML de formulario a partir de una lista de campos.
   * Campos: {name, label, type, value, options, required, min, max, step, placeholder, col}
   * type: text|number|money|date|time|select|textarea|checkbox|hidden|color
   */
  function formFields(campos) {
    return campos.map(function (c) {
      if (c.type === 'hidden') return '<input type="hidden" name="' + c.name + '" value="' + escapeHtml(c.value || '') + '">';
      var col = c.col || 1;
      var wrap = 'col-span-' + (col === 2 ? 'md:col-span-2' : col === 3 ? 'md:col-span-3' : '');
      var req = c.required ? ' required' : '';
      var id = 'f_' + c.name;
      var input = '';

      switch (c.type) {
        case 'select':
          input = '<select id="' + id + '" name="' + c.name + '"' + req + ' class="field">' +
            (c.options || []).map(function (o) {
              var val = o.value != null ? o.value : o;
              var lbl = o.label != null ? o.label : o;
              var sel = String(val) === String(c.value) ? ' selected' : '';
              return '<option value="' + escapeHtml(val) + '"' + sel + '>' + escapeHtml(lbl) + '</option>';
            }).join('') + '</select>';
          break;
        case 'textarea':
          input = '<textarea id="' + id + '" name="' + c.name + '" rows="' + (c.rows || 3) + '"' + req +
            ' class="field" placeholder="' + escapeHtml(c.placeholder || '') + '">' + escapeHtml(c.value || '') + '</textarea>';
          break;
        case 'checkbox':
          return '<label class="flex items-center gap-2.5 cursor-pointer select-none ' + wrap + '">' +
            '<input type="checkbox" id="' + id + '" name="' + c.name + '"' + (c.value ? ' checked' : '') +
            ' class="w-4 h-4 rounded border-sand-300 text-ocean-600 focus:ring-ocean-400">' +
            '<span class="text-sm text-slate-700 dark:text-slate-300">' + escapeHtml(c.label) + '</span></label>';
        case 'money':
          input = '<div class="relative"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>' +
            '<input type="number" step="0.01" min="' + (c.min != null ? c.min : 0) + '" id="' + id + '" name="' + c.name + '"' + req +
            ' value="' + (c.value != null ? c.value : '') + '" class="field pl-7" placeholder="' + escapeHtml(c.placeholder || '0.00') + '"></div>';
          break;
        case 'color':
          input = '<div class="flex items-center gap-2">' +
            '<input type="color" id="' + id + '" name="' + c.name + '" value="' + escapeHtml(c.value || '#2789b0') +
            '" class="field h-10 p-1 w-14 shrink-0 cursor-pointer">' +
            '<input type="text" data-color-text="' + c.name + '" value="' + escapeHtml(c.value || '#2789b0') +
            '" class="field font-mono uppercase" placeholder="#2789b0"></div>';
          break;
        default:
          input = '<input type="' + (c.type || 'text') + '"' + (c.min != null ? ' min="' + c.min + '"' : '') +
            (c.max != null ? ' max="' + c.max + '"' : '') + (c.step != null ? ' step="' + c.step + '"' : '') +
            ' id="' + id + '" name="' + c.name + '"' + req +
            ' value="' + escapeHtml(c.value != null ? c.value : '') + '" class="field" placeholder="' + escapeHtml(c.placeholder || '') + '">';
      }
      return '<div class="' + wrap + '"><label for="' + id + '" class="field-label">' + escapeHtml(c.label) + '</label>' + input +
        (c.help ? '<p class="mt-1 text-[11px] text-slate-400">' + escapeHtml(c.help) + '</p>' : '') + '</div>';
    }).join('');
  }

  /** Lee un formulario y devuelve objeto con los valores. */
  function readForm(root) {
    var data = {};
    root.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox') data[el.name] = el.checked;
      else if (el.type === 'number' || el.type === 'money') data[el.name] = el.value === '' ? null : Number(el.value);
      else data[el.name] = el.value;
    });
    return data;
  }

  /** Mantiene sincronizados los campos de color (selector + texto hex). */
  function sincronizarColores(root) {
    (root || document).querySelectorAll('input[type="color"]').forEach(function (picker) {
      var espejo = root.querySelector('[data-color-text="' + picker.name + '"]');
      if (!espejo) return;
      picker.addEventListener('input', function () { espejo.value = picker.value; });
      espejo.addEventListener('input', function () {
        var v = espejo.value.trim();
        if (/^#[0-9a-fA-F]{6}$/.test(v)) picker.value = v;
      });
    });
  }

  /* --------------------------- Impresión de ticket ------------------------ */
  function imprimirTicket(html) {
    var area = document.getElementById('print-area');
    if (!area) {
      area = document.createElement('div');
      area.id = 'print-area';
      document.body.appendChild(area);
    }
    area.innerHTML = html;
    setTimeout(function () { window.print(); }, 60);
  }

  BC.UI = {
    money: money, num: num, pct: pct,
    fecha: fecha, fechaCorta: fechaCorta, hora: hora, fechaHora: fechaHora, relativo: relativo, hoy: hoy,
    escapeHtml: escapeHtml,
    toast: toast, modal: modal, confirmar: confirmar,
    /* Alias en inglés: los módulos lo invocan como UI.confirm(...) */
    confirm: confirmar,
    formFields: formFields, readForm: readForm, sincronizarColores: sincronizarColores,
    imprimirTicket: imprimirTicket
  };
})(window.BC);
