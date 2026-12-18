/* ==========================================================================
   configuracion.js — Configuración del negocio y reportes PDF
   --------------------------------------------------------------------------
   - Cambio del nombre comercial (por defecto "Beach Club Laos")
   - Foto de perfil / logo (carga de imagen, recortada y guardada en data URL)
   - Datos fiscales, IVA, propina sugerida y pie de ticket
   - Descarga del reporte PDF administrativo completo
   ========================================================================== */
window.BC = window.BC || {};
BC.Modules = BC.Modules || {};

(function (BC) {
  'use strict';

  var UI = BC.UI, API = BC.API;

  var MAX_LOGO = 512;          // px máximos del lado mayor del logo
  var logoTemporal = null;     // logo leído pero todavía no guardado

  /* ------------------------- Marca en el layout --------------------------- */
  /**
   * Aplica el nombre y el logo configurados a la cabecera, el pie y el título
   * de la pestaña del navegador.
   */
  function aplicarMarca(cfg) {
    if (!cfg) return;
    var nombre = cfg.nombre || 'Beach Club Laos';

    var elName = document.getElementById('brand-name');
    if (elName) elName.textContent = nombre;

    var elLema = document.getElementById('brand-lema');
    if (elLema) elLema.textContent = cfg.lema || 'Resort & Beach Club';

    var elLogo = document.getElementById('brand-logo');
    if (elLogo) {
      if (cfg.logo) {
        elLogo.innerHTML = '<img src="' + UI.escapeHtml(cfg.logo) + '" alt="Logo" class="w-9 h-9 rounded-xl object-cover shadow-soft">';
      } else {
        elLogo.innerHTML =
          '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">' +
          '<path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M2.25 9c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M12 21.75V6.75M12 6.75L9 3.75m3 3l3-3"/>' +
          '</svg>';
      }
    }

    var elFoot = document.getElementById('footer-brand');
    if (elFoot) elFoot.textContent = nombre;
  }
  BC.aplicarMarca = aplicarMarca;

  /* ------------------------------ Render ---------------------------------- */
  function render() {
    return '' +
      '<div class="grid grid-cols-1 xl:grid-cols-3 gap-4">' +

        /* ------------------------- Identidad ------------------------- */
        '<div class="xl:col-span-2 space-y-4">' +
          '<div class="surface rounded-2xl p-5">' +
            '<div class="flex items-center gap-3 mb-5">' +
              '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mr-auto">Identidad del beach club</h2>' +
              '<span id="cfg-guardado" class="text-[11px] text-slate-400">—</span>' +
            '</div>' +

            '<div class="flex flex-col sm:flex-row gap-5 mb-6">' +
              /* Vista previa del logo */
              '<div class="shrink-0 text-center">' +
                '<div id="cfg-logo-preview" class="w-28 h-28 rounded-2xl overflow-hidden bg-gradient-to-br from-ocean-500 to-ocean-700 grid place-items-center text-white shadow-soft mx-auto">' +
                  '<svg class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">' +
                    '<path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M2.25 9c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M12 21.75V6.75M12 6.75L9 3.75m3 3l3-3"/>' +
                  '</svg>' +
                '</div>' +
                '<input type="file" id="cfg-logo-input" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="hidden">' +
                '<div class="flex gap-1.5 mt-3">' +
                  '<button id="cfg-logo-btn" class="px-3 py-1.5 rounded-lg bg-ocean-600 hover:bg-ocean-700 text-white text-xs font-bold transition">Subir foto</button>' +
                  '<button id="cfg-logo-clear" class="px-3 py-1.5 rounded-lg bg-sand-200 hover:bg-sand-300 text-slate-700 text-xs font-bold transition">Quitar</button>' +
                '</div>' +
                '<p class="text-[10px] text-slate-400 mt-2 max-w-[130px]">PNG o JPG. Se recorta a 512 px y se guarda en tu equipo.</p>' +
              '</div>' +

              /* Campos de marca */
              '<div class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">' +
                '<div><label class="field-label" for="f_nombre">Nombre comercial</label>' +
                  '<input id="f_nombre" name="nombre" type="text" class="field" placeholder="Beach Club Laos" required></div>' +
                '<div><label class="field-label" for="f_lema">Lema</label>' +
                  '<input id="f_lema" name="lema" type="text" class="field" placeholder="Resort & Beach Club"></div>' +
                '<div class="md:col-span-2"><label class="field-label" for="f_nombreLegal">Razón social</label>' +
                  '<input id="f_nombreLegal" name="nombreLegal" type="text" class="field" placeholder="Beach Club Laos S.A. de C.V."></div>' +
                '<div class="md:col-span-2"><label class="field-label" for="f_direccion">Dirección</label>' +
                  '<input id="f_direccion" name="direccion" type="text" class="field" placeholder="Av. Costera Km 12.5, Zona Turística, Laos"></div>' +
                '<div><label class="field-label" for="f_telefono">Teléfono</label>' +
                  '<input id="f_telefono" name="telefono" type="text" class="field" placeholder="(998) 000 0000"></div>' +
                '<div><label class="field-label" for="f_email">Correo electrónico</label>' +
                  '<input id="f_email" name="email" type="email" class="field" placeholder="contacto@beachclublaos.mx"></div>' +
                '<div><label class="field-label" for="f_rfc">RFC</label>' +
                  '<input id="f_rfc" name="rfc" type="text" class="field" placeholder="BCL250101ABC"></div>' +
                '<div><label class="field-label" for="f_moneda">Moneda</label>' +
                  '<input id="f_moneda" name="moneda" type="text" class="field" placeholder="MXN"></div>' +
              '</div>' +
            '</div>' +

            /* Aviso: los datos fiscales y de contacto son editables */
            '<p class="text-[11px] text-slate-500 dark:text-slate-400 bg-sand-100/60 dark:bg-slate-800/40 border border-sand-200 dark:border-slate-700 rounded-xl px-3 py-2 mb-4">' +
              'Los <strong>datos fiscales y de contacto</strong> (razón social, dirección, teléfono, <strong>correo</strong> y <strong>RFC</strong>) son editables: ' +
              'cámbialos aquí, guárdalos y aparecerán al instante en los tickets, en la vista previa y en el reporte PDF.' +
            '</p>' +

            '<div class="border-t border-sand-200 dark:border-slate-700 pt-4 grid grid-cols-1 md:grid-cols-3 gap-3">' +
              '<div><label class="field-label" for="f_ivaPct">IVA (%)</label>' +
                '<input id="f_ivaPct" name="ivaPct" type="number" min="0" max="100" step="0.01" class="field"></div>' +
              '<div><label class="field-label" for="f_propinaSugeridaPct">Propina sugerida (%)</label>' +
                '<input id="f_propinaSugeridaPct" name="propinaSugeridaPct" type="number" min="0" max="100" step="0.5" class="field"></div>' +
              '<div class="md:col-span-3"><label class="field-label" for="f_pieTicket">Pie del ticket</label>' +
                '<input id="f_pieTicket" name="pieTicket" type="text" class="field" placeholder="¡Gracias por su visita! Te esperamos en Beach Club Laos"></div>' +
            '</div>' +

            '<div class="flex flex-wrap gap-2 mt-5 pt-4 border-t border-sand-200 dark:border-slate-700">' +
              '<button id="cfg-guardar" class="px-4 py-2 rounded-xl bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-bold transition">Guardar cambios</button>' +
              '<button id="cfg-restablecer" class="px-4 py-2 rounded-xl bg-sand-200 hover:bg-sand-300 text-slate-700 text-sm font-semibold transition">Restablecer configuración</button>' +
              '<button id="cfg-preview-ticket" class="px-4 py-2 rounded-xl border border-sand-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-sand-100 dark:hover:bg-slate-800 transition">Vista previa del ticket</button>' +
            '</div>' +
          '</div>' +

          /* --------------------- Reportes PDF --------------------- */
          '<div class="surface rounded-2xl p-5">' +
            '<div class="flex items-center gap-3 mb-4">' +
              '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mr-auto">Reporte PDF de administración</h2>' +
              '<span class="text-[10px] uppercase tracking-wider font-bold text-slate-400">PDF</span>' +
            '</div>' +
            '<p class="text-xs text-slate-500 dark:text-slate-400 mb-4">' +
              'Genera un documento PDF con <strong>toda la información de la administración del negocio</strong>, listo para compartir o archivar:' +
            '</p>' +
            '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-5">' +
              [
                'Datos del negocio y portada con el logo',
                'KPIs del día (ingresos, ocupación, ticket, reservas)',
                'Ventas por método de pago',
                'Ocupación por zona',
                'Ventas por categoría (30 días)',
                'Top productos vendidos',
                'Detalle de comandas cerradas',
                'Inventario, valor y alertas de stock',
                'Gastos operativos',
                'Personal, propinas y comisiones',
                'Clientes y VIP con gasto acumulado',
                'Reservas registradas',
                'Historial de cortes de caja',
                'Numeración de páginas y pie institucional'
              ].map(function (t) {
                return '<div class="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 bg-sand-50 dark:bg-slate-800/40 rounded-lg px-3 py-2">' +
                  '<svg class="w-4 h-4 text-ocean-600 dark:text-ocean-300 shrink-0 mt-px" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>' +
                  '<span>' + UI.escapeHtml(t) + '</span></div>';
              }).join('') +
            '</div>' +
            '<div class="flex flex-wrap items-center gap-3">' +
              '<button id="cfg-pdf" class="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition flex items-center gap-2">' +
                '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 10.5v6m0 0l-3-3m3 3l3-3m2.25-6.75v11.25c0 1.034-.84 1.875-1.875 1.875H5.625c-1.035 0-1.875-.84-1.875-1.875V7.5m12 0V5.625c0-1.035-.84-1.875-1.875-1.875h-8.25c-1.035 0-1.875.84-1.875 1.875V7.5m12 0H3.75"/></svg>' +
                'Descargar PDF administrativo' +
              '</button>' +
              '<span id="cfg-pdf-estado" class="text-[11px] text-slate-400">El documento se genera en tu equipo, sin enviar datos a ningún servidor.</span>' +
            '</div>' +
          '</div>' +
        '</div>' +

        /* ----------------------- Panel lateral ----------------------- */
        '<div class="space-y-4">' +
          '<div class="surface rounded-2xl p-5">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Vista previa de marca</h2>' +
            '<div class="rounded-2xl overflow-hidden border border-sand-200 dark:border-slate-700">' +
              '<div class="h-24 bg-gradient-to-br from-ocean-600 to-ocean-800 flex items-center gap-3 px-5 text-white">' +
                '<div id="cfg-preview-logo" class="w-11 h-11 rounded-xl bg-white/15 grid place-items-center overflow-hidden shrink-0">' +
                  '<svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21.75V6.75M12 6.75L9 3.75m3 3l3-3"/></svg>' +
                '</div>' +
                '<div class="min-w-0">' +
                  '<p id="cfg-preview-nombre" class="font-display text-xl font-bold leading-tight truncate">—</p>' +
                  '<p id="cfg-preview-lema" class="text-[11px] uppercase tracking-[0.15em] text-ocean-100 truncate">—</p>' +
                '</div>' +
              '</div>' +
              '<div class="p-4 text-xs text-slate-500 dark:text-slate-400 space-y-1">' +
                '<p id="cfg-preview-legal">—</p>' +
                '<p id="cfg-preview-contacto">—</p>' +
                '<p id="cfg-preview-rfc">—</p>' +
              '</div>' +
            '</div>' +
            '<p class="text-[11px] text-slate-400 mt-3">Así se verá la marca en la barra lateral, los tickets y el reporte PDF.</p>' +
          '</div>' +

          '<div class="surface rounded-2xl p-5">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-3">Datos del sistema</h2>' +
            '<dl class="space-y-2.5 text-xs">' +
              '<div class="flex justify-between gap-3"><dt class="text-slate-500 dark:text-slate-400">Almacenamiento</dt>' +
                '<dd id="cfg-backend" class="font-semibold text-slate-700 dark:text-slate-200">—</dd></div>' +
              '<div class="flex justify-between gap-3"><dt class="text-slate-500 dark:text-slate-400">IVA aplicado</dt>' +
                '<dd id="cfg-iva-info" class="font-semibold text-slate-700 dark:text-slate-200">—</dd></div>' +
              '<div class="flex justify-between gap-3"><dt class="text-slate-500 dark:text-slate-400">Propina sugerida</dt>' +
                '<dd id="cfg-propina-info" class="font-semibold text-slate-700 dark:text-slate-200">—</dd></div>' +
              '<div class="flex justify-between gap-3"><dt class="text-slate-500 dark:text-slate-400">Última actualización</dt>' +
                '<dd id="cfg-actualizado" class="font-semibold text-slate-700 dark:text-slate-200">—</dd></div>' +
            '</dl>' +
          '</div>' +

          '<div class="surface rounded-2xl p-5 border-rose-200 dark:border-rose-900/40">' +
            '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mb-1">Zona de riesgo</h2>' +
            '<p class="text-[11px] text-slate-500 dark:text-slate-400 mb-3">Borra todos los datos y restaura la demo original.</p>' +
            '<button id="cfg-reset-demo" class="w-full px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold transition">Restaurar datos de demostración</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      /* --------------------- Nube y datos compartidos -------------------- */
      '<div class="surface rounded-2xl p-5 mt-4">' +
        '<div class="flex items-center gap-3 mb-4">' +
          '<h2 class="font-semibold text-slate-800 dark:text-slate-100 text-[15px] mr-auto">Nube y datos compartidos</h2>' +
          '<span id="cfg-nube-estado" class="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300">—</span>' +
        '</div>' +
        '<p id="cfg-nube-desc" class="text-xs text-slate-500 dark:text-slate-400 mb-4">—</p>' +
        '<div id="cfg-nube-info" class="text-[11px] text-slate-500 dark:text-slate-400 mb-4 hidden"></div>' +
        /* Formulario para conectar la nube sin editar código */
        '<div id="cfg-nube-form" class="hidden rounded-xl border border-sand-200 dark:border-slate-700 p-4 mb-4 bg-sand-50 dark:bg-slate-800/40">' +
          '<p class="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3">Conectar con Supabase</p>' +
          '<div class="space-y-3">' +
            '<div>' +
              '<label class="field-label" for="cfg-nube-url">Project URL</label>' +
              '<input id="cfg-nube-url" type="url" class="field" placeholder="https://tuecho.supabase.co" autocomplete="off">' +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="cfg-nube-key">Clave anon / publishable</label>' +
              '<input id="cfg-nube-key" type="password" class="field" placeholder="eyJhbGciOi…" autocomplete="off">' +
            '</div>' +
            '<div>' +
              '<label class="field-label" for="cfg-nube-modo">Modo de acceso</label>' +
              '<select id="cfg-nube-modo" class="field">' +
                '<option value="auth">Con usuarios (correo y contraseña) — recomendado</option>' +
                '<option value="anon">Kiosco (sin contraseña)</option>' +
              '</select>' +
            '</div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<button id="cfg-nube-guardar" class="px-4 py-2 rounded-xl bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-bold transition">Guardar y conectar</button>' +
              '<button id="cfg-nube-desconectar" class="px-4 py-2 rounded-xl border border-sand-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-sand-100 dark:hover:bg-slate-800 transition hidden">Desconectar de la nube</button>' +
            '</div>' +
            '<p class="text-[11px] text-slate-500 dark:text-slate-400">' +
              'Los datos se guardan sólo en este equipo. Si los pegas en todos los dispositivos, cada uno se conecta al mismo proyecto y todos ven lo mismo.' +
            '</p>' +
          '</div>' +
        '</div>' +
        '<div class="flex flex-wrap gap-2">' +
          '<button id="cfg-nube-sync" class="px-4 py-2 rounded-xl bg-ocean-600 hover:bg-ocean-700 text-white text-sm font-bold transition">Sincronizar ahora</button>' +
          '<button id="cfg-nube-subir" class="px-4 py-2 rounded-xl border border-sand-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-sand-100 dark:hover:bg-slate-800 transition">Subir los datos de este equipo</button>' +
          '<button id="cfg-nube-bajar" class="px-4 py-2 rounded-xl border border-sand-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-sand-100 dark:hover:bg-slate-800 transition">Traer los datos de la nube</button>' +
          '<button id="cfg-nube-salir" class="px-4 py-2 rounded-xl border border-sand-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-sand-100 dark:hover:bg-slate-800 transition hidden">Cerrar sesión</button>' +
          '<button id="cfg-nube-respaldo" class="px-4 py-2 rounded-xl border border-sand-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-sand-100 dark:hover:bg-slate-800 transition">Descargar respaldo (JSON)</button>' +
        '</div>' +
        '<p id="cfg-nube-msj" class="text-[11px] text-slate-400 mt-3"></p>' +
      '</div>';
  }

  /* ------------------------------ Montaje ---------------------------------- */
  function mount(view) {
    var cfg = null;

    function pintarPrevia(c) {
      cfg = c;
      ['nombre', 'lema', 'nombreLegal', 'direccion', 'telefono', 'email', 'rfc', 'moneda',
        'ivaPct', 'propinaSugeridaPct', 'pieTicket'].forEach(function (k) {
          var el = document.getElementById('f_' + k);
          if (el) el.value = c[k] != null ? c[k] : '';
        });

      var prevLogo = document.getElementById('cfg-logo-preview');
      if (prevLogo) {
        prevLogo.innerHTML = c.logo
          ? '<img src="' + UI.escapeHtml(c.logo) + '" alt="Logo" class="w-full h-full object-cover">'
          : '<svg class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">' +
            '<path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M2.25 9c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M12 21.75V6.75M12 6.75L9 3.75m3 3l3-3"/></svg>';
      }

      var pl = document.getElementById('cfg-preview-logo');
      if (pl) {
        pl.innerHTML = c.logo
          ? '<img src="' + UI.escapeHtml(c.logo) + '" alt="Logo" class="w-full h-full object-cover">'
          : '<svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21.75V6.75M12 6.75L9 3.75m3 3l3-3"/></svg>';
      }

      var pn = document.getElementById('cfg-preview-nombre');
      if (pn) pn.textContent = c.nombre || 'Beach Club Laos';
      var plm = document.getElementById('cfg-preview-lema');
      if (plm) plm.textContent = c.lema || 'Resort & Beach Club';
      var pLeg = document.getElementById('cfg-preview-legal');
      if (pLeg) pLeg.textContent = c.nombreLegal || '—';
      var pCon = document.getElementById('cfg-preview-contacto');
      if (pCon) pCon.textContent = [c.direccion, c.telefono, c.email].filter(Boolean).join(' · ') || '—';
      var pRfc = document.getElementById('cfg-preview-rfc');
      if (pRfc) pRfc.textContent = c.rfc ? 'RFC ' + c.rfc : '—';

      var backend = document.getElementById('cfg-backend');
      if (backend) {
        backend.textContent = (BC.NUBE && BC.NUBE.estado && BC.NUBE.estado.activo)
          ? BC.NUBE.estadoTexto()
          : (BC.DB.backend === 'indexeddb' ? 'IndexedDB (este equipo)' : 'LocalStorage (este equipo)');
      }
      var iva = document.getElementById('cfg-iva-info');
      if (iva) iva.textContent = (c.ivaPct != null ? c.ivaPct : API.IVA_RATE * 100) + '%';
      var prop = document.getElementById('cfg-propina-info');
      if (prop) prop.textContent = (c.propinaSugeridaPct != null ? c.propinaSugeridaPct : 15) + '%';
      var act = document.getElementById('cfg-actualizado');
      if (act) act.textContent = c.actualizadoEn ? UI.fechaHora(c.actualizadoEn) : '—';
      var g = document.getElementById('cfg-guardado');
      if (g) g.textContent = c.actualizadoEn ? 'Último cambio: ' + UI.relativo(c.actualizadoEn) : 'Sin cambios';
    }

    /* ---------------------------- Guardar ---------------------------- */
    function guardar() {
      var datos = UI.readForm(view);
      var patch = {
        nombre: (datos.nombre || '').trim() || 'Beach Club Laos',
        lema: (datos.lema || '').trim(),
        nombreLegal: (datos.nombreLegal || '').trim(),
        direccion: (datos.direccion || '').trim(),
        telefono: (datos.telefono || '').trim(),
        email: (datos.email || '').trim(),
        rfc: (datos.rfc || '').trim(),
        moneda: (datos.moneda || 'MXN').trim(),
        ivaPct: datos.ivaPct != null ? Number(datos.ivaPct) : 16,
        propinaSugeridaPct: datos.propinaSugeridaPct != null ? Number(datos.propinaSugeridaPct) : 15,
        pieTicket: (datos.pieTicket || '').trim(),
        logo: logoTemporal !== null ? logoTemporal : (cfg ? cfg.logo : null)
      };
      if (!patch.nombre) {
        UI.toast('El nombre comercial no puede quedar vacío', 'error');
        return Promise.reject(new Error('Nombre inválido'));
      }
      if (patch.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(patch.email)) {
        UI.toast('Revisa el correo electrónico', 'error');
        return Promise.reject(new Error('Correo inválido'));
      }

      return API.configuracion.guardar(patch).then(function (nuevo) {
        logoTemporal = null;
        pintarPrevia(nuevo);
        aplicarMarca(nuevo);
        UI.toast('Configuración guardada', 'success');
        window.dispatchEvent(new CustomEvent('bc:data-changed'));
        return nuevo;
      }).catch(function (err) {
        UI.toast('No se pudo guardar: ' + (err.message || err), 'error');
        throw err;
      });
    }

    /* ------------------------ Cargar logo --------------------------- */
    function procesarArchivo(file) {
      if (!file) return;
      if (!/^image\//.test(file.type)) {
        UI.toast('Selecciona un archivo de imagen', 'error');
        return;
      }
      if (file.size > 6 * 1024 * 1024) {
        UI.toast('La imagen es demasiado grande (máx. 6 MB)', 'error');
        return;
      }
      var lector = new FileReader();
      lector.onload = function (ev) {
        var dataUrl = ev.target.result;
        var img = new Image();
        img.onload = function () {
          try {
            var w = img.width, h = img.height;
            var escala = Math.min(1, MAX_LOGO / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * escala));
            var ch = Math.max(1, Math.round(h * escala));
            var canvas = document.createElement('canvas');
            canvas.width = cw; canvas.height = ch;
            var ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, cw, ch);
            logoTemporal = canvas.toDataURL('image/png');
          } catch (e) {
            logoTemporal = dataUrl;   // fallback: data URL original
          }
          var prev = document.getElementById('cfg-logo-preview');
          if (prev) prev.innerHTML = '<img src="' + UI.escapeHtml(logoTemporal) + '" alt="Logo" class="w-full h-full object-cover">';
          var pl = document.getElementById('cfg-preview-logo');
          if (pl) pl.innerHTML = '<img src="' + UI.escapeHtml(logoTemporal) + '" alt="Logo" class="w-full h-full object-cover">';
          UI.toast('Foto cargada. Pulsa "Guardar cambios" para aplicarla.', 'info');
        };
        img.onerror = function () {
          logoTemporal = dataUrl;
          var prev = document.getElementById('cfg-logo-preview');
          if (prev) prev.innerHTML = '<img src="' + UI.escapeHtml(logoTemporal) + '" alt="Logo" class="w-full h-full object-cover">';
        };
        img.src = dataUrl;
      };
      lector.onerror = function () { UI.toast('No se pudo leer la imagen', 'error'); };
      lector.readAsDataURL(file);
    }

    /* -------------------------- Eventos ----------------------------- */
    document.getElementById('cfg-guardar').onclick = function () { guardar().catch(function () {}); };

    document.getElementById('cfg-logo-btn').onclick = function () {
      document.getElementById('cfg-logo-input').click();
    };
    document.getElementById('cfg-logo-input').onchange = function (e) {
      procesarArchivo(e.target.files && e.target.files[0]);
      e.target.value = '';
    };
    document.getElementById('cfg-logo-clear').onclick = function () {
      logoTemporal = null;
      var prev = document.getElementById('cfg-logo-preview');
      if (prev) prev.innerHTML = '<svg class="w-12 h-12" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">' +
        '<path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M2.25 9c1.5 1.5 3 1.5 4.5 0s3-1.5 4.5 0 3 1.5 4.5 0 3-1.5 4.5 0M12 21.75V6.75M12 6.75L9 3.75m3 3l3-3"/></svg>';
      UI.toast('Se quitará el logo al guardar', 'info');
    };

    document.getElementById('cfg-restablecer').onclick = function () {
      UI.confirmar('¿Restablecer la configuración a los valores originales (nombre "Beach Club Laos", sin logo)?', {
        okText: 'Restablecer', danger: true
      }).then(function (ok) {
        if (!ok) return;
        API.configuracion.restablecer().then(function () {
          logoTemporal = null;
          return API.configuracion.obtener();
        }).then(function (nuevo) {
          pintarPrevia(nuevo);
          aplicarMarca(nuevo);
          UI.toast('Configuración restablecida', 'success');
          window.dispatchEvent(new CustomEvent('bc:data-changed'));
        });
      });
    };

    document.getElementById('cfg-reset-demo').onclick = function () {
      UI.confirmar('Se borrarán TODOS los datos (ventas, clientes, inventario, caja) y se restaurará la demostración. ¿Continuar?', {
        okText: 'Sí, restaurar', danger: true
      }).then(function (ok) {
        if (!ok) return;
        BC.resetToSeed().then(function () {
          logoTemporal = null;
          return API.configuracion.obtener();
        }).then(function (nuevo) {
          pintarPrevia(nuevo);
          aplicarMarca(nuevo);
          UI.toast('Datos de demostración restaurados', 'success');
          window.dispatchEvent(new CustomEvent('bc:data-changed'));
          BC.App.navigate();
        });
      });
    };

    /* --------------------- Vista previa del ticket ------------------- */
    document.getElementById('cfg-preview-ticket').onclick = function () {
      var d = UI.readForm(view);
      var nombre = (d.nombre || 'Beach Club Laos');
      var pie = d.pieTicket || ('¡Gracias por su visita! Te esperamos en ' + nombre);
      UI.imprimirTicket(
        '<div style="font-family:monospace;font-size:12px">' +
          '<div style="text-align:center;font-weight:bold;font-size:16px">' + UI.escapeHtml(nombre) + '</div>' +
          '<div style="text-align:center">' + UI.escapeHtml(d.lema || 'Resort & Beach Club') + '</div>' +
          '<div style="text-align:center;font-size:10px">' + UI.escapeHtml(d.direccion || '') + '</div>' +
          '<div style="text-align:center;font-size:10px">' + UI.escapeHtml(d.telefono || '') + '</div>' +
          '<div class="print-rule"></div>' +
          '<div class="print-row"><span>RFC</span><span>' + UI.escapeHtml(d.rfc || '-') + '</span></div>' +
          '<div class="print-rule"></div>' +
          '<div style="text-align:center">EJEMPLO DE TICKET</div>' +
          '<div class="print-rule"></div>' +
          '<div class="print-row"><span>Producto de ejemplo</span><span>$150.00</span></div>' +
          '<div class="print-row"><span>Otro producto</span><span>$98.00</span></div>' +
          '<div class="print-rule"></div>' +
          '<div class="print-row"><span>Subtotal</span><span>$248.00</span></div>' +
          '<div class="print-row"><span>IVA ' + (d.ivaPct != null ? d.ivaPct : 16) + '%</span><span>$39.68</span></div>' +
          '<div class="print-row"><span>Propina sugerida ' + (d.propinaSugeridaPct != null ? d.propinaSugeridaPct : 15) + '%</span><span>$37.20</span></div>' +
          '<div class="print-row" style="font-weight:bold"><span>TOTAL</span><span>$324.88</span></div>' +
          '<div class="print-rule"></div>' +
          '<div style="text-align:center;font-size:10px">' + UI.escapeHtml(pie) + '</div>' +
        '</div>'
      );
    };

    /* ------------------------- PDF administrativo -------------------- */
    document.getElementById('cfg-pdf').onclick = function () {
      var btn = document.getElementById('cfg-pdf');
      var estado = document.getElementById('cfg-pdf-estado');
      btn.disabled = true;
      btn.classList.add('opacity-60');
      estado.textContent = 'Generando PDF…';

      // Se guardan los cambios pendientes (incluido el logo) antes de exportar.
      guardar().then(function () {
        return new Promise(function (r) { setTimeout(r, 60); });
      }).then(function () {
        if (!BC.API.reportes) throw new Error('El módulo de reportes no está cargado');
        return BC.API.reportes.descargarPDF();
      }).then(function (archivo) {
        estado.textContent = 'Listo: ' + archivo;
        UI.toast('Reporte PDF descargado', 'success');
      }).catch(function (err) {
        estado.textContent = 'Error: ' + (err.message || err);
        UI.toast('No se pudo generar el PDF: ' + (err.message || err), 'error');
      }).then(function () {
        btn.disabled = false;
        btn.classList.remove('opacity-60');
      });
    };

    /* ------------------------- Nube de datos ------------------------- */
    function pintarNube() {
      var badge = document.getElementById('cfg-nube-estado');
      var desc = document.getElementById('cfg-nube-desc');
      var info = document.getElementById('cfg-nube-info');
      var btnSalir = document.getElementById('cfg-nube-salir');
      var btnSync = document.getElementById('cfg-nube-sync');
      var btnSubir = document.getElementById('cfg-nube-subir');
      var btnBajar = document.getElementById('cfg-nube-bajar');
      var form = document.getElementById('cfg-nube-form');
      var btnGuardar = document.getElementById('cfg-nube-guardar');
      var btnDesconectar = document.getElementById('cfg-nube-desconectar');
      var activo = BC.NUBE && BC.NUBE.estado && BC.NUBE.estado.activo;

      /* El formulario se muestra siempre: si ya hay nube, permite corregir
         los datos o cambiar de modo; si no, permite conectarla. */
      var cfg = BC.NUBE && BC.NUBE.config ? BC.NUBE.config() : { url: '', modo: 'anon' };
      var inUrl = document.getElementById('cfg-nube-url');
      var inKey = document.getElementById('cfg-nube-key');
      var inModo = document.getElementById('cfg-nube-modo');
      if (inUrl) inUrl.value = cfg.url || '';
      if (inKey) inKey.value = cfg.anonKey || '';
      if (inModo) inModo.value = cfg.modo || 'anon';
      if (form) form.classList.remove('hidden');
      if (btnGuardar) btnGuardar.textContent = activo ? 'Guardar cambios' : 'Guardar y conectar';
      if (btnDesconectar) btnDesconectar.classList.toggle('hidden', !activo);

      if (!activo) {
        badge.textContent = 'Sin configurar';
        badge.className = 'text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ' +
          'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300';
        desc.innerHTML = 'Hoy cada equipo guarda sus propios datos (en el navegador de ese celular o computadora). ' +
          'Para que todos vean lo mismo hay que conectar una nube <strong>Supabase</strong>: pega aquí tu ' +
          '<strong>Project URL</strong> y tu <strong>clave anon</strong> (se guardan sólo en este equipo, no se suben a Internet). ' +
          'Las tablas y las reglas de seguridad se crean una sola vez con el archivo <strong>supabase/schema.sql</strong> ' +
          '(en el <em>SQL Editor</em> de Supabase o en DBeaver).';
        [btnSync, btnSubir, btnBajar].forEach(function (b) { if (b) b.classList.add('hidden'); });
        if (info) info.classList.add('hidden');
        return;
      }

      var conectado = BC.NUBE.estado.conectado;
      badge.textContent = conectado ? 'Conectado' : 'Sin conexión';
      badge.className = 'text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ' +
        (conectado
          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400');
      desc.textContent = 'Los datos de este equipo se comparten en la nube: cualquier celular, tablet o computadora ' +
        'con el link ve lo mismo.' + (BC.NUBE.estado.modo === 'auth'
          ? ' Cada persona entra con su correo y contraseña.' : '');

      var p = BC.NUBE.perfil();
      if (info) {
        info.classList.remove('hidden');
        info.innerHTML =
          (p ? '<p><strong>Sesión:</strong> ' + UI.escapeHtml(p.email || '') + ' · ' + UI.escapeHtml(p.rol || '') + '</p>' : '') +
          '<p><strong>Proyecto:</strong> ' + UI.escapeHtml(cfg.url || '') + '</p>' +
          '<p><strong>Última sincronización:</strong> ' +
            (BC.NUBE.estado.ultimaSync ? UI.fechaHora(BC.NUBE.estado.ultimaSync) : '—') + '</p>' +
          '<p><strong>Cambios pendientes de subir:</strong> ' + BC.NUBE.pendientes() + '</p>';
      }
      if (btnSalir) btnSalir.classList.toggle('hidden', BC.NUBE.estado.modo !== 'auth');
    }

    /* Guardar la conexión con la nube (desde la propia app) */
    document.getElementById('cfg-nube-guardar').onclick = function () {
      var url = (document.getElementById('cfg-nube-url').value || '').trim();
      var key = (document.getElementById('cfg-nube-key').value || '').trim();
      var modo = document.getElementById('cfg-nube-modo').value;
      if (!url || !key) {
        mensajeNube('Falta el Project URL o la clave anon.');
        return;
      }
      if (!/^https?:\/\/.+\.supabase\.(co|in)$/i.test(url) && !/^https?:\/\//i.test(url)) {
        mensajeNube('El Project URL no parece válido.');
        return;
      }
      BC.NUBE.configurar({ url: url, anonKey: key, modo: modo });
      UI.toast('Conexión guardada. Recargando…', 'success');
      setTimeout(function () { location.reload(); }, 700);
    };

    document.getElementById('cfg-nube-desconectar').onclick = function () {
      UI.confirmar('¿Desconectar la nube de este equipo? Los datos que ya están en la nube no se borran; este equipo volverá a guardar los suyos aquí.', {
        okText: 'Sí, desconectar'
      }).then(function (ok) {
        if (!ok) return;
        BC.NUBE.configurar({ borrar: true });
        location.reload();
      });
    };

    function mensajeNube(texto) {
      var m = document.getElementById('cfg-nube-msj');
      if (m) m.textContent = texto || '';
    }

    document.getElementById('cfg-nube-sync').onclick = function () {
      mensajeNube('Sincronizando…');
      BC.NUBE.sincronizar().then(function (r) {
        if (!r.ok) { mensajeNube(r.error || r.motivo || 'No se pudo sincronizar'); return; }
        mensajeNube('Listo: ' + r.subidas + ' colecciones subidas, ' + r.bajadas + ' descargadas.');
        UI.toast('Datos sincronizados con la nube', 'success');
        pintarNube();
        BC.App.navigate();
      });
    };

    document.getElementById('cfg-nube-subir').onclick = function () {
      UI.confirmar('Se enviarán a la nube TODOS los datos de este equipo y quedarán como la versión buena para todos. ¿Continuar?', {
        okText: 'Sí, subir'
      }).then(function (ok) {
        if (!ok) return;
        mensajeNube('Subiendo…');
        BC.NUBE.sincronizar({ forzarSubida: true }).then(function (r) {
          if (!r.ok) { mensajeNube(r.error || r.motivo || 'No se pudo subir'); return; }
          mensajeNube('Datos de este equipo enviados a la nube.');
          UI.toast('Datos enviados a la nube', 'success');
          pintarNube();
        });
      });
    };

    document.getElementById('cfg-nube-bajar').onclick = function () {
      UI.confirmar('Se reemplazarán los datos de este equipo con los de la nube. ¿Continuar?', {
        okText: 'Sí, traer'
      }).then(function (ok) {
        if (!ok) return;
        mensajeNube('Descargando…');
        BC.NUBE.sincronizar({ forzarDescarga: true }).then(function (r) {
          if (!r.ok) { mensajeNube(r.error || r.motivo || 'No se pudo descargar'); return; }
          mensajeNube('Datos de la nube descargados.');
          UI.toast('Datos actualizados desde la nube', 'success');
          pintarNube();
          BC.App.navigate();
        });
      });
    };

    document.getElementById('cfg-nube-salir').onclick = function () {
      BC.NUBE.cerrarSesion().then(function () { location.reload(); });
    };

    document.getElementById('cfg-nube-respaldo').onclick = function () {
      BC.DB.dump().then(function (datos) {
        var blob = new Blob([JSON.stringify({ club: 'Beach Club Laos', fecha: new Date().toISOString(), datos: datos }, null, 2)],
          { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'beach-club-laos-respaldo-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a); a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        UI.toast('Respaldo descargado', 'success');
      });
    };

    /* ------------------------------ Carga ----------------------------- */
    pintarNube();
    API.configuracion.obtener().then(pintarPrevia).catch(function (err) {
      console.error(err);
      UI.toast('No se pudo cargar la configuración', 'error');
    });
  }

  BC.Modules.configuracion = { render: render, mount: mount };
})(window.BC);
