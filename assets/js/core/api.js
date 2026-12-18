/* ==========================================================================
   api.js — Capa de servicios (Service Layer)
   --------------------------------------------------------------------------
   Toda la UI habla exclusivamente con este módulo. Hoy la implementación
   usa BC.DB (IndexedDB/localStorage); para migrar a un backend real basta
   con reemplazar los métodos de `remote()` por llamadas fetch() a una API
   REST / Supabase / Firebase, sin tocar los módulos de interfaz.
   ========================================================================== */
window.BC = window.BC || {};

(function (BC) {
  'use strict';

  var DB = BC.DB;

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  /* ======================================================================
     CRUD genérico
     ==================================================================== */
  function list(collection, filterFn) {
    return DB.all(collection).then(function (rows) {
      return filterFn ? rows.filter(filterFn) : rows;
    });
  }
  function get(collection, id) { return DB.get(collection, id); }
  function create(collection, data) {
    var obj = Object.assign({ id: uid(collection.slice(0, 2)), creadoEn: new Date().toISOString() }, data);
    return DB.put(collection, obj).then(function () { return obj; });
  }
  function update(collection, id, patch) {
    return DB.get(collection, id).then(function (cur) {
      if (!cur) throw new Error('Registro no encontrado: ' + id);
      var next = Object.assign({}, cur, patch, { actualizadoEn: new Date().toISOString() });
      return DB.put(collection, next).then(function () { return next; });
    });
  }
  function remove(collection, id) { return DB.remove(collection, id); }
  function saveAll(collection, rows) { return DB.save(collection, rows); }

  /* ======================================================================
     Cálculos de negocio compartidos
     ==================================================================== */
  var IVA_RATE = 0.16;

  function calcularTotales(items, descuento, propinaPct) {
    var subtotal = items.reduce(function (s, it) { return s + (it.precioUnitario * it.cantidad); }, 0);
    var desc = descuento || 0;
    var base = Math.max(subtotal - desc, 0);
    var iva = Math.round(base * IVA_RATE * 100) / 100;
    var propina = Math.round(base * (propinaPct || 0) * 100) / 100;
    return {
      subtotal: subtotal,
      descuento: desc,
      iva: iva,
      propina: propina,
      total: Math.round((base + iva + propina) * 100) / 100
    };
  }

  /** Totales de ingresos reales del día (sólo comandas cerradas). */
  function ingresosDelDia(dateStr) {
    var hoy = dateStr || new Date().toISOString().slice(0, 10);
    return list('orders').then(function (orders) {
      var cerradas = orders.filter(function (o) {
        return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === hoy;
      });
      return cerradas.reduce(function (acc, o) {
        acc.total += o.total;
        acc.subtotal += o.subtotal;
        acc.propinas += o.propina;
        if (o.metodoPago === 'efectivo') acc.efectivo += o.total;
        else if (o.metodoPago === 'tarjeta') acc.tarjeta += o.total;
        else acc.transferencia += o.total;
        return acc;
      }, { total: 0, subtotal: 0, propinas: 0, efectivo: 0, tarjeta: 0, transferencia: 0, count: cerradas.length });
    });
  }

  /** Porcentaje de ocupación: espacios ocupados / total de espacios. */
  function ocupacion() {
    return list('spaces').then(function (spaces) {
      var total = spaces.length;
      var ocupados = spaces.filter(function (s) { return s.estado === 'ocupado'; }).length;
      var reservados = spaces.filter(function (s) { return s.estado === 'reservado'; }).length;
      var mant = spaces.filter(function (s) { return s.estado === 'mantenimiento'; }).length;
      return {
        total: total, ocupados: ocupados, reservados: reservados, mantenimiento: mant,
        libres: total - ocupados - reservados - mant,
        pct: total ? Math.round((ocupados / total) * 100) : 0
      };
    });
  }

  /** Insumos por debajo del stock mínimo (alertas de almacén). */
  function alertasInventario() {
    return list('inventory').then(function (inv) {
      return inv.filter(function (i) { return i.stock <= i.stockMin; });
    });
  }

  /** Reservas del día (confirmadas + pendientes). */
  function reservasDelDia(dateStr) {
    var hoy = dateStr || new Date().toISOString().slice(0, 10);
    return list('reservations').then(function (rs) {
      return rs.filter(function (r) { return r.fecha === hoy && r.estado !== 'cancelada'; });
    });
  }

  /* ======================================================================
     Comandas / POS
     ==================================================================== */
  var pos = {
    catalogo: function () {
      return Promise.all([list('products'), list('categories')]).then(function (res) {
        return { products: res[0], categories: res[1] };
      });
    },
    crearComanda: function (data) {
      var base = Object.assign({
        folio: '', estado: 'abierta', items: [], descuento: 0,
        subtotal: 0, iva: 0, propina: 0, total: 0, metodoPago: null
      }, data);
      base.id = uid('o');
      base.folio = 'BC-' + String(Math.floor(Math.random() * 9000) + 1000);
      base.abiertoEn = new Date().toISOString();
      var t = calcularTotales(base.items, base.descuento, base.propinaPct || 0);
      base.subtotal = t.subtotal; base.iva = t.iva; base.propina = t.propina; base.total = t.total;
      return DB.put('orders', base).then(function () { return base; });
    },
    /** Identificador de un renglón de la comanda. Las comandas antiguas
        (sin `lineaId`) se identifican por producto, para no romperlas. */
    claveItem: function (it) {
      return it.lineaId || ('prod:' + it.productoId);
    },
    /** True cuando el renglón corresponde a la clave indicada. */
    coincideItem: function (it, clave) {
      if (!clave) return false;
      if (pos.claveItem(it) === clave) return true;
      if (String(clave).indexOf('prod:') === 0) return it.productoId === String(clave).slice(5);
      return it.productoId === clave;
    },
    /** Agrega un producto a la comanda. Por defecto fusiona con el renglón
        existente del mismo producto; con `nuevaLinea` crea un renglón aparte
        (útil cuando el mismo producto se pide dos veces con notas distintas). */
    agregarItem: function (comandaId, producto, cantidad, opciones) {
      opciones = opciones || {};
      return DB.get('orders', comandaId).then(function (cmd) {
        if (!cmd) throw new Error('Comanda no encontrada');
        var items = cmd.items.slice();
        var existe = opciones.nuevaLinea ? null :
          items.filter(function (it) { return it.productoId === producto.id; })[0];
        if (existe) {
          existe.cantidad += cantidad;
          existe.importe = existe.precioUnitario * existe.cantidad;
        } else {
          items.push({
            lineaId: uid('li'),
            productoId: producto.id, nombre: producto.nombre, categoria: producto.categoria,
            precioUnitario: producto.precio, cantidad: cantidad,
            importe: producto.precio * cantidad
          });
        }
        cmd.items = items;
        var t = calcularTotales(items, cmd.descuento, cmd.propinaPct || 0);
        cmd.subtotal = t.subtotal; cmd.iva = t.iva; cmd.propina = t.propina; cmd.total = t.total;
        return DB.put('orders', cmd);
      });
    },
    /** Agrega el mismo producto como un renglón independiente. */
    agregarLinea: function (comandaId, producto, cantidad) {
      return pos.agregarItem(comandaId, producto, cantidad || 1, { nuevaLinea: true });
    },
    /** Fija la cantidad exacta de un renglón (por `lineaId` o por producto). */
    modificarCantidad: function (comandaId, clave, cantidad) {
      return DB.get('orders', comandaId).then(function (cmd) {
        if (!cmd) throw new Error('Comanda no encontrada');
        var items = cmd.items.slice();
        var it = items.filter(function (x) { return pos.coincideItem(x, clave); })[0];
        if (cantidad <= 0) {
          cmd.items = items.filter(function (x) { return x !== it; });
        } else if (it) {
          it.cantidad = cantidad;
          it.importe = it.precioUnitario * cantidad;
          cmd.items = items;
        }
        var t = calcularTotales(cmd.items, cmd.descuento, cmd.propinaPct || 0);
        cmd.subtotal = t.subtotal; cmd.iva = t.iva; cmd.propina = t.propina; cmd.total = t.total;
        return DB.put('orders', cmd);
      });
    },
    /** Quita un renglón (por `lineaId` o por producto) de la comanda. */
    quitarItem: function (comandaId, clave) {
      return DB.get('orders', comandaId).then(function (cmd) {
        if (!cmd) throw new Error('Comanda no encontrada');
        cmd.items = cmd.items.filter(function (it) { return !pos.coincideItem(it, clave); });
        var t = calcularTotales(cmd.items, cmd.descuento, cmd.propinaPct || 0);
        cmd.subtotal = t.subtotal; cmd.iva = t.iva; cmd.propina = t.propina; cmd.total = t.total;
        return DB.put('orders', cmd);
      });
    },
    cerrarComanda: function (comandaId, metodoPago, propinaPct, descuento) {
      return DB.get('orders', comandaId).then(function (cmd) {
        if (!cmd) throw new Error('Comanda no encontrada');
        cmd.metodoPago = metodoPago;
        cmd.descuento = descuento || 0;
        cmd.propinaPct = propinaPct || 0;
        var t = calcularTotales(cmd.items, cmd.descuento, cmd.propinaPct);
        cmd.subtotal = t.subtotal; cmd.iva = t.iva; cmd.propina = t.propina; cmd.total = t.total;
        cmd.estado = 'cerrada';
        cmd.cerradoEn = new Date().toISOString();
        return DB.put('orders', cmd);
      });
    },
    /** Divide la cuenta de una comanda en N partes iguales por persona. */
    dividirCuenta: function (comandaId, personas) {
      return DB.get('orders', comandaId).then(function (cmd) {
        if (!cmd) throw new Error('Comanda no encontrada');
        var n = Math.max(1, parseInt(personas, 10) || 1);
        var total = cmd.total;
        var base = Math.floor((total / n) * 100) / 100;
        var partes = [];
        var restante = Math.round((total - base * n) * 100) / 100;
        for (var i = 0; i < n; i++) {
          partes.push({
            indice: i + 1,
            monto: i === 0 ? Math.round((base + restante) * 100) / 100 : base,
            items: cmd.items
          });
        }
        cmd.division = { personas: n, total: total, partes: partes, creadaEn: new Date().toISOString() };
        return DB.put('orders', cmd).then(function () { return cmd; });
      });
    },
    comandasAbiertas: function () {
      return list('orders', function (o) { return o.estado === 'abierta'; });
    },

    /* ------------------------- Catálogo editable -------------------------- */
    /** Crea un producto del catálogo (lo usa también el módulo de inventario). */
    crearProducto: function (data) {
      var base = Object.assign({
        nombre: '', categoria: '', precio: 0, costo: 0, stock: 0, unidad: 'servicio', activo: true
      }, data);
      base.id = uid('p');
      base.precio = Number(base.precio) || 0;
      base.costo = Number(base.costo) || 0;
      return DB.put('products', base).then(function () { return base; });
    },
    actualizarProducto: function (id, patch) {
      return DB.get('products', id).then(function (p) {
        if (!p) throw new Error('Producto no encontrado');
        var next = Object.assign({}, p, patch, { actualizadoEn: new Date().toISOString() });
        next.precio = Number(next.precio) || 0;
        next.costo = Number(next.costo) || 0;
        return DB.put('products', next).then(function () { return next; });
      });
    },
    /** Elimina un producto del catálogo. Las comandas ya cobradas conservan
        su copia histórica (nombre y precio) dentro de `items`. */
    eliminarProducto: function (id) {
      return DB.remove('products', id);
    },
    crearCategoria: function (data) {
      var base = Object.assign({ nombre: '', color: '#64748b', icono: 'tag' }, data);
      base.id = uid('c');
      return DB.put('categories', base).then(function () { return base; });
    },
    actualizarCategoria: function (id, patch) {
      return DB.get('categories', id).then(function (c) {
        if (!c) throw new Error('Categoría no encontrada');
        var next = Object.assign({}, c, patch, { actualizadoEn: new Date().toISOString() });
        return DB.put('categories', next).then(function () { return next; });
      });
    },
    /** Elimina una categoría. Los productos que pertenecían a ella se
        reasignan a la categoría indicada (o quedan sin categoría). */
    eliminarCategoria: function (id, destinoId) {
      return list('categories').then(function (cats) {
        if (cats.length <= 1) throw new Error('Debe quedar al menos una categoría en el catálogo.');
        return list('products').then(function (prods) {
          var afectados = prods.filter(function (p) { return p.categoria === id; });
          var destino = destinoId || '';
          return Promise.all(afectados.map(function (p) {
            var next = Object.assign({}, p, { categoria: destino });
            return DB.put('products', next);
          })).then(function () { return DB.remove('categories', id); });
        });
      });
    }
  };

  /* ======================================================================
     Mapa de mesas / reservas / check-in
     ==================================================================== */
  var playa = {
    espaciosPorZona: function () {
      return Promise.all([list('zones'), list('spaces')]).then(function (res) {
        var zones = res[0].sort(function (a, b) { return a.orden - b.orden; });
        var spaces = res[1];
        return zones.map(function (z) {
          return {
            zona: z,
            espacios: spaces.filter(function (s) { return s.zona === z.id; })
          };
        });
      });
    },
    checkIn: function (spaceId, opts) {
      opts = opts || {};
      return DB.get('spaces', spaceId).then(function (sp) {
        if (!sp) throw new Error('Espacio no encontrado');
        sp.estado = 'ocupado';
        sp.clienteId = opts.clienteId || null;
        sp.comandaId = opts.comandaId || null;
        sp.horaEntrada = new Date().toISOString();
        sp.consumoAcumulado = opts.consumo || 0;
        return DB.put('spaces', sp).then(function () { return sp; });
      });
    },
    checkOut: function (spaceId) {
      return DB.get('spaces', spaceId).then(function (sp) {
        if (!sp) throw new Error('Espacio no encontrado');
        sp.estado = 'disponible';
        sp.clienteId = null;
        sp.comandaId = null;
        sp.horaEntrada = null;
        sp.consumoAcumulado = 0;
        return DB.put('spaces', sp).then(function () { return sp; });
      });
    },
    cambiarEstado: function (spaceId, estado) {
      return DB.get('spaces', spaceId).then(function (sp) {
        if (!sp) throw new Error('Espacio no encontrado');
        sp.estado = estado;
        if (estado === 'disponible') { sp.clienteId = null; sp.horaEntrada = null; }
        return DB.put('spaces', sp);
      });
    },
    crearReserva: function (data) { return create('reservations', data); },
    actualizarReserva: function (id, patch) { return update('reservations', id, patch); },
    eliminarReserva: function (id) { return remove('reservations', id); },

    /* ------------------------- Zonas y mesas editables -------------------- */
    listarZonas: function () {
      return list('zones').then(function (zs) {
        return zs.sort(function (a, b) { return (a.orden || 0) - (b.orden || 0); });
      });
    },
    crearZona: function (data) {
      var base = Object.assign({
        nombre: '', descripcion: '', color: '#2789b0', icono: 'palm', orden: 0
      }, data);
      base.id = uid('z');
      return BC.DB.all('zones').then(function (zs) {
        if (!base.orden) base.orden = zs.length + 1;
        return DB.put('zones', base).then(function () { return base; });
      });
    },
    actualizarZona: function (id, patch) {
      return DB.get('zones', id).then(function (z) {
        if (!z) throw new Error('Zona no encontrada');
        var next = Object.assign({}, z, patch, { actualizadoEn: new Date().toISOString() });
        return DB.put('zones', next).then(function () { return next; });
      });
    },
    /** Elimina una zona junto con sus mesas, reservas y comandas abiertas. */
    eliminarZona: function (id) {
      return Promise.all([list('spaces'), list('reservations'), list('orders')]).then(function (res) {
        var spaces = res[0], reservas = res[1], ordenes = res[2];
        var idsMesa = spaces.filter(function (s) { return s.zona === id; }).map(function (s) { return s.id; });
        var reservasBorrar = reservas.filter(function (r) { return idsMesa.indexOf(r.espacio) >= 0; });
        var ordenesBorrar = ordenes.filter(function (o) {
          return o.estado === 'abierta' && idsMesa.indexOf(o.espacio) >= 0;
        });
        return Promise.all([
          DB.remove('zones', id),
          Promise.all(idsMesa.map(function (sid) { return DB.remove('spaces', sid); })),
          Promise.all(reservasBorrar.map(function (r) { return DB.remove('reservations', r.id); })),
          Promise.all(ordenesBorrar.map(function (o) { return DB.remove('orders', o.id); }))
        ]).then(function () { return { mesas: idsMesa.length }; });
      });
    },

    listarEspacios: function () { return list('spaces'); },
    /** Crea una mesa dentro de una zona. */
    crearEspacio: function (data) {
      var base = Object.assign({
        zona: '', nombre: '', tipo: 'mesa', capacidad: 4, tarifa: 0,
        estado: 'disponible', minConsumo: 0, consumoAcumulado: 0,
        amenidades: [], notas: '', clienteId: null, comandaId: null, horaEntrada: null
      }, data);
      base.id = uid('sp');
      base.capacidad = Number(base.capacidad) || 1;
      base.tarifa = Number(base.tarifa) || 0;
      base.minConsumo = Number(base.minConsumo) || 0;
      if (typeof base.amenidades === 'string') {
        base.amenidades = base.amenidades.split(',').map(function (a) { return a.trim(); }).filter(Boolean);
      }
      return DB.all('spaces').then(function (sps) {
        if (!base.orden) {
          var enZona = sps.filter(function (s) { return s.zona === base.zona; });
          base.orden = enZona.length + 1;
        }
        return DB.put('spaces', base).then(function () { return base; });
      });
    },
    actualizarEspacio: function (id, patch) {
      return DB.get('spaces', id).then(function (sp) {
        if (!sp) throw new Error('Mesa no encontrada');
        var next = Object.assign({}, sp, patch, { actualizadoEn: new Date().toISOString() });
        next.capacidad = Number(next.capacidad) || 1;
        next.tarifa = Number(next.tarifa) || 0;
        next.minConsumo = Number(next.minConsumo) || 0;
        if (typeof next.amenidades === 'string') {
          next.amenidades = next.amenidades.split(',').map(function (a) { return a.trim(); }).filter(Boolean);
        }
        return DB.put('spaces', next).then(function () { return next; });
      });
    },
    /** Elimina una mesa y limpia reservas y comandas abiertas que la usan. */
    eliminarEspacio: function (id) {
      return Promise.all([list('reservations'), list('orders')]).then(function (res) {
        var reservas = res[0].filter(function (r) { return r.espacio === id; });
        var ordenes = res[1].filter(function (o) {
          return o.estado === 'abierta' && o.espacio === id;
        });
        return Promise.all([
          DB.remove('spaces', id),
          Promise.all(reservas.map(function (r) { return DB.remove('reservations', r.id); })),
          Promise.all(ordenes.map(function (o) { return DB.remove('orders', o.id); }))
        ]).then(function () { return true; });
      });
    },
    /** Guarda el orden visual de las mesas de una zona (arrastrar y soltar). */
    reordenarEspacios: function (ids) {
      return list('spaces').then(function (sps) {
        var cambios = ids.map(function (sid, i) {
          var sp = sps.filter(function (s) { return s.id === sid; })[0];
          if (!sp) return null;
          sp.orden = i + 1;
          return DB.put('spaces', sp);
        }).filter(Boolean);
        return Promise.all(cambios);
      });
    }
  };

  /* ======================================================================
     Inventario
     ==================================================================== */
  var inventario = {
    listar: function () { return list('inventory'); },
    crear: function (data) { return create('inventory', data); },
    actualizar: function (id, patch) { return update('inventory', id, patch); },
    eliminar: function (id) { return remove('inventory', id); },
    /** Registra entrada/salida/merma y ajusta el stock del insumo. */
    registrarMovimiento: function (insumoId, tipo, cantidad, nota) {
      return DB.get('inventory', insumoId).then(function (ins) {
        if (!ins) throw new Error('Insumo no encontrado');
        var delta = tipo === 'entrada' ? cantidad : -cantidad;
        ins.stock = Math.max(0, (ins.stock || 0) + delta);
        ins.ultimoMovimiento = { tipo: tipo, cantidad: cantidad, fecha: new Date().toISOString() };
        var mov = {
          id: uid('sm'), insumoId: insumoId, tipo: tipo, cantidad: cantidad,
          fecha: new Date().toISOString().slice(0, 10), nota: nota || '', usuario: 'e_01'
        };
        return DB.put('inventory', ins).then(function () {
          return DB.put('stockMovements', mov).then(function () { return { insumo: ins, movimiento: mov }; });
        });
      });
    },
    movimientos: function () {
      return list('stockMovements').then(function (m) {
        return m.sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
      });
    }
  };

  /* ======================================================================
     Personal / RRHH
     ==================================================================== */
  var personal = {
    listar: function () { return list('employees'); },
    crear: function (data) { return create('employees', data); },
    actualizar: function (id, patch) { return update('employees', id, patch); },
    eliminar: function (id) { return remove('employees', id); },
    registrarEntrada: function (empleadoId) {
      return DB.get('employees', empleadoId).then(function (emp) {
        if (!emp) throw new Error('Empleado no encontrado');
        emp.enTurno = true;
        emp.entradaHoy = new Date().toISOString();
        return DB.put('employees', emp);
      });
    },
    registrarSalida: function (empleadoId, propinas) {
      return DB.get('employees', empleadoId).then(function (emp) {
        if (!emp) throw new Error('Empleado no encontrado');
        emp.enTurno = false;
        emp.salidaHoy = new Date().toISOString();
        if (propinas) emp.propinas = (emp.propinas || 0) + propinas;
        return DB.put('employees', emp);
      });
    },
    /** Propinas y comisiones del mes, calculadas desde las comandas cerradas. */
    comisionesDelMes: function () {
      var mesActual = new Date().toISOString().slice(0, 7);
      return Promise.all([list('employees'), list('orders')]).then(function (res) {
        var emps = res[0], orders = res[1];
        return emps.map(function (e) {
          var ventas = 0, propinas = 0;
          orders.forEach(function (o) {
            if (o.meseroId === e.id && o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 7) === mesActual) {
              ventas += o.subtotal; propinas += o.propina;
            }
          });
          return {
            empleado: e, ventas: ventas, propinas: propinas,
            comision: Math.round(ventas * ((e.comisionPct || 0) / 100) * 100) / 100
          };
        });
      });
    }
  };

  /* ======================================================================
     Finanzas / caja
     ==================================================================== */
  var finanzas = {
    cajaAbierta: function () {
      return list('cashSessions', function (c) { return c.estado === 'abierta'; });
    },
    abrirCaja: function (fondoInicial) {
      var hoy = new Date().toISOString().slice(0, 10);
      return list('cashSessions').then(function (cs) {
        var abierta = cs.filter(function (c) { return c.estado === 'abierta'; })[0];
        if (abierta) throw new Error('Ya existe una caja abierta. Ciérrala antes de abrir otra.');
        var nueva = {
          id: 'cs_' + hoy + '_' + Date.now().toString(36),
          fecha: hoy, abiertoEn: new Date().toISOString(), cerradoEn: null,
          fondoInicial: fondoInicial || 0,
          arqueoEfectivo: null, arqueoTarjeta: null, arqueoTransferencia: null,
          esperadoEfectivo: null, esperadoTarjeta: null, esperadoTransferencia: null,
          diferencia: null, estado: 'abierta', notas: ''
        };
        return DB.put('cashSessions', nueva).then(function () { return nueva; });
      });
    },
    /** Calcula el esperado del corte y lo registra; cierra la caja. */
    cerrarCaja: function (cajaId, arqueo) {
      return DB.get('cashSessions', cajaId).then(function (caja) {
        if (!caja) throw new Error('Caja no encontrada');
        var hoy = caja.fecha;
        return list('orders').then(function (orders) {
          var cerradas = orders.filter(function (o) {
            return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === hoy;
          });
          var ef = 0, tar = 0, tra = 0;
          cerradas.forEach(function (o) {
            if (o.metodoPago === 'efectivo') ef += o.total;
            else if (o.metodoPago === 'tarjeta') tar += o.total;
            else tra += o.total;
          });
          caja.esperadoEfectivo = Math.round((ef + (caja.fondoInicial || 0)) * 100) / 100;
          caja.esperadoTarjeta = Math.round(tar * 100) / 100;
          caja.esperadoTransferencia = Math.round(tra * 100) / 100;
          caja.arqueoEfectivo = arqueo.efectivo || 0;
          caja.arqueoTarjeta = arqueo.tarjeta || 0;
          caja.arqueoTransferencia = arqueo.transferencia || 0;
          caja.diferencia = Math.round((caja.arqueoEfectivo - caja.esperadoEfectivo) * 100) / 100;
          caja.cerradoEn = new Date().toISOString();
          caja.estado = 'cerrada';
          caja.notas = arqueo.notas || '';
          return DB.put('cashSessions', caja);
        });
      });
    },
    gastos: function () {
      return list('expenses').then(function (g) {
        return g.sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
      });
    },
    crearGasto: function (data) { return create('expenses', data); },
    eliminarGasto: function (id) { return remove('expenses', id); },
    /** Reporte diario: ventas por método de pago + gastos + balance. */
    reporteDiario: function (fecha) {
      var f = fecha || new Date().toISOString().slice(0, 10);
      return Promise.all([list('orders'), list('expenses')]).then(function (res) {
        var orders = res[0], gastos = res[1];
        var delDia = orders.filter(function (o) {
          return o.estado === 'cerrada' && o.cerradoEn && o.cerradoEn.slice(0, 10) === f;
        });
        var ventas = delDia.reduce(function (s, o) { return s + o.total; }, 0);
        var subtotal = delDia.reduce(function (s, o) { return s + o.subtotal; }, 0);
        var propinas = delDia.reduce(function (s, o) { return s + o.propina; }, 0);
        var gDelDia = gastos.filter(function (g) { return g.fecha === f; });
        var totalGastos = gDelDia.reduce(function (s, g) { return s + g.monto; }, 0);
        return {
          fecha: f, ventas: ventas, subtotal: subtotal, propinas: propinas,
          ordenes: delDia.length, gastos: gDelDia, totalGastos: totalGastos,
          balance: Math.round((ventas - totalGastos) * 100) / 100
        };
      });
    }
  };

  /* ======================================================================
     CRM
   ==================================================================== */
  var crm = {
    listar: function () { return list('clients'); },
    crear: function (data) {
      return create('clients', Object.assign({ visitas: 0, gastoAcumulado: 0, vip: false, preferencias: [] }, data));
    },
    actualizar: function (id, patch) { return update('clients', id, patch); },
    eliminar: function (id) { return remove('clients', id); },
    alternarVip: function (id) {
      return DB.get('clients', id).then(function (c) {
        if (!c) throw new Error('Cliente no encontrado');
        c.vip = !c.vip;
        return DB.put('clients', c);
      });
    },
    /** Registra una visita y actualiza el gasto acumulado. */
    registrarVisita: function (id, monto) {
      return DB.get('clients', id).then(function (c) {
        if (!c) throw new Error('Cliente no encontrado');
        c.visitas = (c.visitas || 0) + 1;
        c.gastoAcumulado = Math.round(((c.gastoAcumulado || 0) + (monto || 0)) * 100) / 100;
        c.ultimaVisita = new Date().toISOString().slice(0, 10);
        return DB.put('clients', c);
      });
    }
  };

  /* ======================================================================
     Configuración del negocio (nombre, logo, datos fiscales)
     ==================================================================== */
  var configuracion = {
    obtener: function () {
      return DB.get('settings', 'settings').then(function (s) {
        if (!s) {
          var base = { id: 'settings', nombre: 'Beach Club Laos', logo: null, moneda: 'MXN', ivaPct: 16, propinaSugeridaPct: 15 };
          return DB.put('settings', base);
        }
        return s;
      });
    },
    guardar: function (patch) {
      return configuracion.obtener().then(function (cur) {
        var next = Object.assign({}, cur, patch, { actualizadoEn: new Date().toISOString() });
        return DB.put('settings', next);
      });
    },
    restablecer: function () {
      return DB.save('settings', [BC.SEED.settings]);
    }
  };
  /* ======================================================================
     Exportaciones
     ==================================================================== */
  function exportarCSV(filename, headers, rows) {
    var csv = headers.map(function (h) { return '"' + String(h).replace(/"/g, '""') + '"'; }).join(',');
    rows.forEach(function (r) {
      csv += '\n' + r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
    });
    var blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /* ======================================================================
     API pública
     ==================================================================== */
  BC.API = {
    IVA_RATE: IVA_RATE,
    uid: uid,
    list: list, get: get, create: create, update: update, remove: remove, saveAll: saveAll,
    calcularTotales: calcularTotales,
    ingresosDelDia: ingresosDelDia,
    ocupacion: ocupacion,
    alertasInventario: alertasInventario,
    reservasDelDia: reservasDelDia,
    exportarCSV: exportarCSV,
    pos: pos,
    playa: playa,
    inventario: inventario,
    personal: personal,
    finanzas: finanzas,
    crm: crm,
    configuracion: configuracion
  };
})(window.BC);
