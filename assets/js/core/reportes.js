/* ==========================================================================
   reportes.js — Generación del reporte PDF administrativo completo
   --------------------------------------------------------------------------
   Genera un PDF con jsPDF (CDN) que contiene:
     · Datos del negocio y portada con el logo
     · KPIs del día, métodos de pago y ocupación por zona
     · Ventas por categoría, top de productos y detalle de comandas
     · Inventario con alertas, gastos, personal, clientes, reservas y caja
   ========================================================================== */
window.BC = window.BC || {};

(function (BC) {
  'use strict';

  var API = BC.API;

  function money(n) { return '$' + (Number(n) || 0).toFixed(2); }

  /**
   * Construye el documento PDF completo.
   * @returns {Promise<{doc:Object, nombre:String}>}
   */
  function pdfAdministracion() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      return Promise.reject(new Error('La librería PDF no está disponible. Revisa tu conexión a internet.'));
    }

    var JsPDF = window.jspdf.jsPDF;
    var doc = new JsPDF({ unit: 'pt', format: 'a4' });
    var W = doc.internal.pageSize.getWidth();
    var H = doc.internal.pageSize.getHeight();
    var M = 40;
    var y = 0;

    /* ---------------------------- Auxiliares ---------------------------- */
    function ensure(needed) {
      if (y + needed <= H - 50) return;
      doc.addPage();
      y = 50;
    }

    function titulo(txt) {
      ensure(26);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(29, 110, 149);
      doc.text(txt, M, y);
      y += 6;
      doc.setDrawColor(216, 204, 182);
      doc.setLineWidth(0.6);
      doc.line(M, y, W - M, y);
      y += 14;
    }

    function tabla(headers, rows, widths) {
      var lh = 13;
      var cols = headers.length;
      var totalW = W - 2 * M;
      var cw = widths || Array(cols).fill(totalW / cols);
      var sum = cw.reduce(function (a, b) { return a + b; }, 0);
      if (sum > totalW) {
        var factor = totalW / sum;
        cw = cw.map(function (v) { return v * factor; });
        sum = totalW;
      }
      ensure(lh * 2);

      doc.setFillColor(244, 237, 225);
      doc.rect(M, y - 9, sum, lh, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(60, 60, 60);
      var x = M;
      headers.forEach(function (h, i) { doc.text(String(h), x + 4, y); x += cw[i]; });
      y += lh;

      doc.setFont('helvetica', 'normal');
      rows.forEach(function (row, ri) {
        ensure(lh);
        if (ri % 2 === 1) {
          doc.setFillColor(250, 247, 242);
          doc.rect(M, y - 9, sum, lh, 'F');
        }
        doc.setTextColor(40, 40, 40);
        var cx = M;
        row.forEach(function (cell, i) {
          var txt = String(cell == null ? '' : cell);
          if (txt.length > 36) txt = txt.slice(0, 35) + '...';
          doc.text(txt, cx + 4, y);
          cx += cw[i];
        });
        y += lh;
      });
      y += 8;
    }

    function kpis(pares) {
      var ancho = (W - 2 * M - 12) / pares.length;
      var alto = 42;
      ensure(alto + 12);
      pares.forEach(function (k, i) {
        var x = M + i * (ancho + 4);
        doc.setFillColor(246, 243, 237);
        doc.roundedRect(x, y, ancho, alto, 4, 4, 'F');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(120, 120, 120);
        doc.text(String(k.l).toUpperCase(), x + 8, y + 14);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(29, 110, 149);
        doc.text(String(k.v), x + 8, y + 30);
      });
      y += alto + 16;
    }

    /* ----------------------------- Datos ---------------------------------- */
    return Promise.all([
      API.configuracion.obtener(),
      API.ingresosDelDia(),
      API.ocupacion(),
      API.alertasInventario(),
      API.reservasDelDia(),
      API.list('orders'),
      API.list('spaces'),
      API.list('zones'),
      API.list('categories'),
      API.list('employees'),
      API.list('clients'),
      API.list('expenses'),
      API.list('inventory'),
      API.list('cashSessions'),
      API.list('reservations')
    ]).then(function (r) {
      var cfg = r[0], ing = r[1], oc = r[2], alertas = r[3], reservasHoy = r[4];
      var orders = r[5], spaces = r[6], zones = r[7], cats = r[8];
      var emps = r[9], clients = r[10], expenses = r[11], inventory = r[12];
      var cash = r[13], reservations = r[14];

      /* --------------------------- Portada --------------------------- */
      /* Fondo negro de marca, con filete dorado. */
      doc.setFillColor(0, 0, 0);
      doc.rect(0, 0, W, 96, 'F');
      doc.setFillColor(200, 155, 74);
      doc.rect(0, 96, W, 2, 'F');

      var logoOk = false;
      if (cfg.logo && /^data:image\/(png|jpe?g);base64,/.test(cfg.logo)) {
        try {
          var parts = cfg.logo.split(',');
          var fmt = parts[0].indexOf('png') >= 0 ? 'PNG' : 'JPEG';
          doc.addImage(parts[1], fmt, M, 22, 52, 52);
          logoOk = true;
        } catch (e) { logoOk = false; }
      }
      var tx = logoOk ? M + 66 : M;
      doc.setFont('times', 'bold');
      doc.setFontSize(26);
      doc.setTextColor(255, 255, 255);
      doc.text(String(cfg.nombre || 'Beach Club Laos'), tx, 46);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(200, 155, 74);
      doc.text(String(cfg.lema || 'Resort & Beach Club'), tx, 62);
      doc.setFontSize(8);
      doc.setTextColor(190, 190, 190);
      doc.text('Reporte administrativo · ' + new Date().toLocaleDateString('es-MX', {
        day: '2-digit', month: 'long', year: 'numeric'
      }), tx, 78);
      y = 132;

      /* ---------------------- Datos del negocio ---------------------- */
      titulo('Datos del negocio');
      tabla(['Campo', 'Valor'], [
        ['Nombre comercial', cfg.nombre || ''],
        ['Razon social', cfg.nombreLegal || ''],
        ['Direccion', cfg.direccion || ''],
        ['Telefono', cfg.telefono || ''],
        ['Correo', cfg.email || ''],
        ['RFC', cfg.rfc || '']
      ], [130, W - 2 * M - 130]);

      /* -------------------------- KPIs del dia ------------------------ */
      titulo('Indicadores del dia');
      var ticket = ing.count ? ing.total / ing.count : 0;
      kpis([
        { l: 'Ingresos', v: money(ing.total) },
        { l: 'Ocupacion', v: oc.pct + '%' },
        { l: 'Ticket prom.', v: money(ticket) },
        { l: 'Reservas', v: reservasHoy.length },
        { l: 'Alertas stock', v: alertas.length }
      ]);

      /* --------------------- Metodos de pago ------------------------- */
      titulo('Ventas por metodo de pago (dia actual)');
      tabla(['Metodo', 'Importe'], [
        ['Efectivo', money(ing.efectivo)],
        ['Tarjeta', money(ing.tarjeta)],
        ['Transferencia', money(ing.transferencia)],
        ['Total', money(ing.total)]
      ], [180, W - 2 * M - 180]);

      /* --------------------- Ocupacion por zona ----------------------- */
      titulo('Ocupacion por zona');
      var zonasRows = zones.map(function (z) {
        var zs = spaces.filter(function (s) { return s.zona === z.id; });
        var ocu = zs.filter(function (s) { return s.estado === 'ocupado'; }).length;
        var res = zs.filter(function (s) { return s.estado === 'reservado'; }).length;
        var lib = zs.filter(function (s) { return s.estado === 'disponible'; }).length;
        var man = zs.filter(function (s) { return s.estado === 'mantenimiento'; }).length;
        return [z.nombre, zs.length, ocu, res, lib, man, zs.length ? Math.round(ocu / zs.length * 100) + '%' : '0%'];
      });
      tabla(['Zona', 'Total', 'Ocup.', 'Reserv.', 'Libres', 'Mto.', '% Ocup.'], zonasRows,
        [140, 48, 48, 55, 48, 42, 55]);

      /* -------------------- Ventas por categoria ----------------------- */
      titulo('Ventas por categoria (30 dias)');
      var acc = {};
      cats.forEach(function (c) { acc[c.id] = 0; });
      var desde = new Date(); desde.setDate(desde.getDate() - 30);
      orders.forEach(function (o) {
        if (o.estado !== 'cerrada' || !o.cerradoEn || new Date(o.cerradoEn) < desde) return;
        (o.items || []).forEach(function (it) { acc[it.categoria] = (acc[it.categoria] || 0) + it.importe; });
      });
      tabla(['Categoria', 'Ventas'], cats.map(function (c) { return [c.nombre, money(acc[c.id] || 0)]; }),
        [220, W - 2 * M - 220]);

      /* --------------------- Top productos ---------------------------- */
      titulo('Top productos vendidos (30 dias)');
      var prodAcc = {};
      orders.forEach(function (o) {
        if (o.estado !== 'cerrada' || !o.cerradoEn || new Date(o.cerradoEn) < desde) return;
        (o.items || []).forEach(function (it) {
          if (!prodAcc[it.nombre]) prodAcc[it.nombre] = { n: 0, imp: 0 };
          prodAcc[it.nombre].n += it.cantidad;
          prodAcc[it.nombre].imp += it.importe;
        });
      });
      var topProd = Object.keys(prodAcc).map(function (k) { return { k: k, v: prodAcc[k] }; })
        .sort(function (a, b) { return b.v.imp - a.v.imp; }).slice(0, 15);
      tabla(['Producto', 'Unidades', 'Importe'],
        topProd.map(function (p) { return [p.k, p.v.n, money(p.v.imp)]; }),
        [220, 80, W - 2 * M - 300]);

      /* ------------------- Detalle de comandas del dia ------------------ */
      titulo('Detalle de comandas cerradas (dia actual)');
      var spById = {}; spaces.forEach(function (s) { spById[s.id] = s.nombre; });
      var cliById = {}; clients.forEach(function (c) { cliById[c.id] = c.nombre; });
      var empById = {}; emps.forEach(function (e) { empById[e.id] = e.nombre; });
      var hoy = new Date().toISOString().slice(0, 10);
      var delDia = orders.filter(function (o) {
        return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === hoy;
      });
      tabla(['Folio', 'Espacio', 'Cliente', 'Mesero', 'Pago', 'Total'],
        delDia.map(function (o) {
          return [o.folio, spById[o.espacio] || '-', cliById[o.clienteId] || 'Walk-in',
            empById[o.meseroId] || '-', o.metodoPago || '-', money(o.total)];
        }), [55, 68, 100, 92, 65, 68]);

      /* --------------------------- Inventario -------------------------- */
      titulo('Inventario y alertas');
      tabla(['Insumo', 'Categoria', 'Stock', 'Min.', 'Valor', 'Estado'],
        inventory.map(function (i) {
          return [i.nombre, i.categoria, i.stock + ' ' + i.unidad, i.stockMin,
            money(i.stock * i.costo), i.stock <= i.stockMin ? 'BAJO/AGOTADO' : 'OK'];
        }), [135, 78, 68, 42, 78, 92]);

      /* ----------------------------- Gastos ----------------------------- */
      titulo('Gastos operativos');
      tabla(['Fecha', 'Concepto', 'Categoria', 'Proveedor', 'Monto'],
        expenses.map(function (g) {
          return [g.fecha, g.concepto, g.categoria, g.proveedor || '-', money(g.monto)];
        }), [58, 160, 68, 118, 65]);

      /* ---------------------------- Personal ---------------------------- */
      titulo('Personal y comisiones del mes');
      tabla(['Empleado', 'Rol', 'Turno', 'Propinas', '% Com.'],
        emps.map(function (e) {
          return [e.nombre, e.rol, e.turno || '-', money(e.propinas || 0), (e.comisionPct || 0) + '%'];
        }), [140, 82, 68, 78, 58]);

      /* ---------------------------- Clientes ---------------------------- */
      titulo('Clientes y VIP');
      var topCli = clients.slice().sort(function (a, b) { return (b.gastoAcumulado || 0) - (a.gastoAcumulado || 0); }).slice(0, 20);
      tabla(['Cliente', 'Telefono', 'Visitas', 'Gasto acumulado', 'VIP'],
        topCli.map(function (c) {
          return [c.nombre, c.telefono || '-', c.visitas || 0, money(c.gastoAcumulado), c.vip ? 'Si' : 'No'];
        }), [150, 88, 48, 90, 38]);

      /* ---------------------------- Reservas ---------------------------- */
      titulo('Reservas registradas');
      var resRows = reservations.slice()
        .sort(function (a, b) { return (a.fecha + a.hora).localeCompare(b.fecha + b.hora); })
        .map(function (res) {
          return [res.fecha, res.hora, res.personas, spById[res.espacio] || '-',
            cliById[res.clienteId] || 'Walk-in', res.estado, money(res.anticipo || 0)];
        });
      tabla(['Fecha', 'Hora', 'Pers.', 'Espacio', 'Cliente', 'Estado', 'Anticipo'],
        resRows, [58, 44, 38, 72, 105, 62, 58]);

      /* ----------------------------- Cajas ------------------------------ */
      titulo('Historial de caja');
      var cerradas = cash.filter(function (c) { return c.estado === 'cerrada'; });
      tabla(['Fecha', 'Fondo inicial', 'Efectivo contado', 'Esperado', 'Diferencia'],
        cerradas.map(function (c) {
          return [c.fecha, money(c.fondoInicial), money(c.arqueoEfectivo), money(c.esperadoEfectivo), money(c.diferencia)];
        }), [68, 88, 94, 82, 78]);

      /* ------------------------------ Pie ------------------------------- */
      var totalPag = doc.internal.getNumberOfPages();
      for (var pg = 1; pg <= totalPag; pg++) {
        doc.setPage(pg);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(150, 150, 150);
        doc.text(String(cfg.nombre || 'Beach Club Laos') + ' · Reporte generado el ' + new Date().toLocaleString('es-MX'), M, H - 24);
        doc.text('Pagina ' + pg + ' de ' + totalPag, W - M, H - 24, { align: 'right' });
      }

      return { doc: doc, nombre: cfg.nombre || 'Beach Club Laos' };
    });
  }

  /** Descarga el reporte como archivo PDF. */
  function descargarPDF() {
    return pdfAdministracion().then(function (res) {
      var nombreArchivo = 'reporte-administracion-' + res.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' +
        new Date().toISOString().slice(0, 10) + '.pdf';
      res.doc.save(nombreArchivo);
      return nombreArchivo;
    });
  }

  BC.API.reportes = { pdfAdministracion: pdfAdministracion, descargarPDF: descargarPDF };
})(window.BC);
