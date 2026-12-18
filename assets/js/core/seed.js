/* ==========================================================================
   seed.js — Datos de prueba (mock data) precargados
   --------------------------------------------------------------------------
   Genera un estado inicial realista para un club de playa: zonas, espacios,
   catálogo, personal, clientes VIP, comandas abiertas/cerradas, reservas,
   caja del día, gastos e inventario con mermas.
   ========================================================================== */
window.BC = window.BC || {};

(function (BC) {
  'use strict';

  /* --------------------------- Utilidades de seed -------------------------- */
  var _seq = 0;
  function uid(prefix) { _seq += 1; return prefix + '_' + Date.now().toString(36) + '_' + _seq.toString(36); }

  function isoDay(offset) {
    var d = new Date();
    d.setDate(d.getDate() + (offset || 0));
    return d.toISOString().slice(0, 10);
  }
  function isoTime(h, m) {
    return String(h).padStart(2, '0') + ':' + String(m || 0).padStart(2, '0');
  }
  function hoursAgo(h) {
    return new Date(Date.now() - h * 3600000).toISOString();
  }

  /* -------------------------------- Zonas -------------------------------- */
  var zones = [
    { id: 'z_vip',    nombre: 'Zona VIP / Camas Balinesas', descripcion: 'Camas balinesasyd demás con vista premium al mar', color: '#c89b4a', icono: 'palm', orden: 1 },
    { id: 'z_mar',    nombre: 'Camastros Frente al Mar',    descripcion: 'Primea fila de camastros con vista al mar', color: '#2789b0', icono: 'wave', orden: 2 },
    { id: 'z_palapa', nombre: 'Restaurante / Palapa',       descripcion: 'Mesas bajo palapa con servicio de restaurante', color: '#22a06b', icono: 'palapa', orden: 3 }
  ];

  /* ------------------------------- Espacios ------------------------------- */
  // tipo: 'cama' | 'mesa' | 'vip' | 'bar'
  var spaces = [];
  var vipNames = ['Bali 01', 'Bali 02', 'Bali 03', 'Bali 04', 'Bali 05', 'Bali 06', 'Bali 07', 'Bali 08'];
  var vipPos = [
    { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 },
    { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }
  ];
  vipNames.forEach(function (n, i) {
    spaces.push({
      id: 'sp_vip_' + (i + 1), zona: 'z_vip', nombre: n, tipo: 'vip',
      capacidad: 4, tarifa: 1800, estado: 'disponible',
      minConsumo: 2500, pos: vipPos[i], amenidades: ['Hamaca', 'Minibar', 'Servicio en playa']
    });
  });

  var marNames = ['C-01', 'C-02', 'C-03', 'C-04', 'C-05', 'C-06', 'C-07', 'C-08', 'C-09', 'C-10',
    'C-11', 'C-12', 'C-13', 'C-14', 'C-15', 'C-16', 'C-17', 'C-18', 'C-19', 'C-20'];
  var marPos = [];
  for (var r = 0; r < 4; r++) {
    for (var c = 0; c < 5; c++) marPos.push({ x: c + 1, y: r + 1 });
  }
  marNames.forEach(function (n, i) {
    spaces.push({
      id: 'sp_mar_' + (i + 1), zona: 'z_mar', nombre: n, tipo: 'cama',
      capacidad: 2, tarifa: 600, estado: 'disponible',
      minConsumo: 800, pos: marPos[i], amenidades: ['Sombra', 'Toalla']
    });
  });

  var palapaNames = ['M-01', 'M-02', 'M-03', 'M-04', 'M-05', 'M-06', 'M-07', 'M-08',
    'M-09', 'M-10', 'M-11', 'M-12'];
  var palapaPos = [];
  for (var pr = 0; pr < 3; pr++) {
    for (var pc = 0; pc < 4; pc++) palapaPos.push({ x: pc + 1, y: pr + 1 });
  }
  palapaNames.forEach(function (n, i) {
    spaces.push({
      id: 'sp_pal_' + (i + 1), zona: 'z_palapa', nombre: n, tipo: 'mesa',
      capacidad: 6, tarifa: 0, estado: 'disponible',
      minConsumo: 0, pos: palapaPos[i], amenidades: ['Bajo palapa', 'Aire acondicionado']
    });
  });

  /* ----------------------- Estado real de la playa ------------------------ */
  /* La demo arranca con la playa en operación: hay gente instalada, mesas
     reservadas para más tarde y un par de espacios en mantenimiento. */
  var espacioCliente = [
    ['sp_vip_1', 'c_01', 3200], ['sp_vip_3', 'c_03', 1850], ['sp_vip_6', 'c_02', 4100],
    ['sp_mar_2', 'c_06', 1450], ['sp_mar_5', 'c_05', 980], ['sp_mar_9', 'c_04', 2100],
    ['sp_mar_14', 'c_07', 760], ['sp_pal_2', 'c_08', 2650], ['sp_pal_5', 'c_04', 1540]
  ];
  espacioCliente.forEach(function (e) {
    var sp = spaces.filter(function (s) { return s.id === e[0]; })[0];
    if (!sp) return;
    sp.estado = 'ocupado';
    sp.clienteId = e[1];
    sp.horaEntrada = hoursAgo(1 + Math.floor(Math.random() * 4));
    sp.consumoAcumulado = e[2];
  });

  // Reservados para esta tarde / mañana
  ['sp_vip_2', 'sp_mar_3', 'sp_mar_11', 'sp_pal_3', 'sp_pal_8'].forEach(function (id) {
    var sp = spaces.filter(function (s) { return s.id === id; })[0];
    if (sp) sp.estado = 'reservado';
  });

  // En limpieza / mantenimiento
  ['sp_mar_18', 'sp_pal_11'].forEach(function (id) {
    var sp = spaces.filter(function (s) { return s.id === id; })[0];
    if (sp) sp.estado = 'mantenimiento';
  });

  /* -------------------------------- Catálogo ------------------------------ */
  var categories = [
    { id: 'c_coct',    nombre: 'Coctelería',    color: '#c89b4a', icono: 'cocktail' },
    { id: 'c_cerveza', nombre: 'Cervezas',      color: '#a1744b', icono: 'beer' },
    { id: 'c_entradas',nombre: 'Entradas',      color: '#22a06b', icono: 'appetizer' },
    { id: 'c_mariscos',nombre: 'Mariscos',      color: '#2789b0', icono: 'fish' },
    { id: 'c_comidas', nombre: 'Comidas',       color: '#e0474c', icono: 'food' },
    { id: 'c_renta',   nombre: 'Renta & Amenidades', color: '#7c5cbf', icono: 'towel' }
  ];

  var products = [
    // Coctelería
    { id: 'p_01', nombre: 'Margarita Clásica',   categoria: 'c_coct',   precio: 180, costo: 62,  stock: 0,  unidad: 'servicio' },
    { id: 'p_02', nombre: 'Margarita de Frutos Rojos', categoria: 'c_coct', precio: 195, costo: 70, stock: 0, unidad: 'servicio' },
    { id: 'p_03', nombre: 'Piña Colada',         categoria: 'c_coct',   precio: 175, costo: 58,  stock: 0,  unidad: 'servicio' },
    { id: 'p_04', nombre: 'Mojito Clásico',      categoria: 'c_coct',   precio: 170, costo: 55,  stock: 0,  unidad: 'servicio' },
    { id: 'p_05', nombre: 'Sex on the Beach',    categoria: 'c_coct',   precio: 190, costo: 66,  stock: 0,  unidad: 'servicio' },
    { id: 'p_06', nombre: 'Tequila Sunset',      categoria: 'c_coct',   precio: 185, costo: 64,  stock: 0,  unidad: 'servicio' },
    { id: 'p_07', nombre: 'Carajillo',           categoria: 'c_coct',   precio: 165, costo: 52,  stock: 0,  unidad: 'servicio' },
    // Cervezas
    { id: 'p_10', nombre: 'Cerveza Artesanal IPA', categoria: 'c_cerveza', precio: 130, costo: 58, stock: 48, unidad: 'botella', stockMin: 24 },
    { id: 'p_11', nombre: 'Cerveza Premium Lager', categoria: 'c_cerveza', precio: 110, costo: 45, stock: 62, unidad: 'botella', stockMin: 30 },
    { id: 'p_12', nombre: 'Michelada',              categoria: 'c_cerveza', precio: 160, costo: 72, stock: 0,  unidad: 'servicio' },
    { id: 'p_13', nombre: 'Cerveza Sin Alcohol',   categoria: 'c_cerveza', precio: 105, costo: 42, stock: 18, unidad: 'botella', stockMin: 24 },
    // Entradas
    { id: 'p_20', nombre: 'Tostadas de Camarón',   categoria: 'c_entradas', precio: 265, costo: 118, stock: 0, unidad: 'servicio' },
    { id: 'p_21', nombre: 'Quesadillas de Bistec',  categoria: 'c_entradas', precio: 210, costo: 92,  stock: 0, unidad: 'servicio' },
    { id: 'p_22', nombre: 'Nachos con Guacamole',   categoria: 'c_entradas', precio: 185, costo: 74,  stock: 0, unidad: 'servicio' },
    { id: 'p_23', nombre: 'Alitas Picantes',        categoria: 'c_entradas', precio: 230, costo: 98,  stock: 0, unidad: 'servicio' },
    // Mariscos
    { id: 'p_30', nombre: 'Ceviche de Pescado',     categoria: 'c_mariscos', precio: 395, costo: 186, stock: 0, unidad: 'servicio' },
    { id: 'p_31', nombre: 'Camarón al Ajillo',      categoria: 'c_mariscos', precio: 345, costo: 162, stock: 0, unidad: 'servicio' },
    { id: 'p_32', nombre: 'Pulpo a la Parrilla',    categoria: 'c_mariscos', precio: 425, costo: 205, stock: 0, unidad: 'servicio' },
    { id: 'p_33', nombre: 'Tostada de Atún',        categoria: 'c_mariscos', precio: 245, costo: 104, stock: 0, unidad: 'servicio' },
    { id: 'p_34', nombre: 'Cazuela de Mariscos',    categoria: 'c_mariscos', precio: 480, costo: 235, stock: 0, unidad: 'servicio' },
    // Comidas
    { id: 'p_40', nombre: 'Tacos de Pescado (3)',   categoria: 'c_comidas', precio: 195, costo: 88, stock: 0, unidad: 'servicio' },
    { id: 'p_41', nombre: 'Hamburguesa de Res',     categoria: 'c_comidas', precio: 250, costo: 115, stock: 0, unidad: 'servicio' },
    { id: 'p_42', nombre: 'Ensalada César',         categoria: 'c_comidas', precio: 175, costo: 72,  stock: 0, unidad: 'servicio' },
    { id: 'p_43', nombre: 'Papas a la Habanera',    categoria: 'c_comidas', precio: 145, costo: 52,  stock: 0, unidad: 'servicio' },
    // Renta
    { id: 'p_50', nombre: 'Renta de Toalla',      categoria: 'c_renta', precio: 90,  costo: 28, stock: 40, unidad: 'pieza', stockMin: 15 },
    { id: 'p_51', nombre: 'Renta de Locker',      categoria: 'c_renta', precio: 150, costo: 40, stock: 22, unidad: 'pieza', stockMin: 10 },
    { id: 'p_52', nombre: 'Renta de Sombrero',    categoria: 'c_renta', precio: 70,  costo: 22, stock: 35, unidad: 'pieza', stockMin: 12 },
    { id: 'p_53', nombre: 'Alquiler de Hamaca',   categoria: 'c_renta', precio: 200, costo: 65, stock: 14, unidad: 'pieza', stockMin: 8 },
    { id: 'p_54', nombre: 'Tabla de Surf (1h)',   categoria: 'c_renta', precio: 350, costo: 145, stock: 9,  unidad: 'pieza', stockMin: 6 }
  ];

  /* ------------------------------- Personal ------------------------------- */
  var employees = [
    { id: 'e_01', nombre: 'Mariana Ríos',    rol: 'Gerente',    zona: 'z_vip',    turno: 'Mañana',   pin: '1001', activo: true,  propinas: 0, comisionPct: 0 },
    { id: 'e_02', nombre: 'Alejandro Casa',  rol: 'Gerente',    zona: 'z_palapa', turno: 'Tarde',    pin: '1002', activo: true,  propinas: 0, comisionPct: 0 },
    { id: 'e_03', nombre: 'Sofía Navarro',   rol: 'Hostess',    zona: 'z_vip',    turno: 'Mañana',   pin: '1003', activo: true,  propinas: 0, comisionPct: 0 },
    { id: 'e_04', nombre: 'DanielaFuentes',  rol: 'Hostess',    zona: 'z_mar',    turno: 'Tarde',    pin: '1004', activo: true,  propinas: 0, comisionPct: 0 },
    { id: 'e_05', nombre: 'Carlos Mendoza',  rol: 'Mesero',     zona: 'z_palapa', turno: 'Mañana',   pin: '1005', activo: true,  propinas: 1340, comisionPct: 3 },
    { id: 'e_06', nombre: 'Isabel Trujillo', rol: 'Mesero',     zona: 'z_mar',    turno: 'Tarde',    pin: '1006', activo: true,  propinas: 1580, comisionPct: 3 },
    { id: 'e_07', nombre: 'Rafael Ortega',   rol: 'Mesero',     zona: 'z_vip',    turno: 'Noche',    pin: '1007', activo: true,  propinas: 1120, comisionPct: 3 },
    { id: 'e_08', nombre: 'Renata Solís',    rol: 'Bartender',  zona: 'z_palapa', turno: 'Tarde',    pin: '1008', activo: true,  propinas: 2260, comisionPct: 4 },
    { id: 'e_09', nombre: 'Emilio Vargas',   rol: 'Bartender',  zona: 'z_vip',    turno: 'Noche',    pin: '1009', activo: true,  propinas: 1980, comisionPct: 4 },
    { id: 'e_10', nombre: 'Paola Herrera',   rol: 'Cocina',     zona: 'z_palapa', turno: 'Mañana',   pin: '1010', activo: true,  propinas: 0, comisionPct: 0 },
    { id: 'e_11', nombre: 'Jorge Schmid',    rol: 'Cocina',     zona: 'z_palapa', turno: 'Tarde',    pin: '1011', activo: true,  propinas: 0, comisionPct: 0 },
    { id: 'e_12', nombre: 'Iván Paredes',    rol: 'Seguridad',  zona: 'z_mar',    turno: 'Noche',    pin: '1012', activo: true,  propinas: 0, comisionPct: 0 }
  ];

  /* ------------------------------- Clientes ------------------------------- */
  var clients = [
    { id: 'c_01', nombre: 'Valeria Montoya', telefono: '998 123 4567', email: 'vale.m@example.com', visitas: 24, gastoAcumulado: 68400, vip: true,  preferencias: ['Mesa junto al mar', 'Cócteles', 'Tarde'], alergias: 'Mariscos (camarón)', notas: 'Celebró su cumpleaños aquí en junio.' },
    { id: 'c_02', nombre: 'Ricardo Salazar', telefono: '998 234 5678', email: 'ricardo.s@example.com', visitas: 18, gastoAcumulado: 52100, vip: true,  preferencias: ['Cama frente al mar', 'Cerveza artesanal'], alergias: 'Ninguna', notas: 'Pide siempre IPA artesanal.' },
    { id: 'c_03', nombre: 'Ana Karen Ruiz',  telefono: '998 345 6789', email: 'ana.ruiz@example.com', visitas: 12, gastoAcumulado: 29800, vip: true,  preferencias: ['Zona VIP', 'Menos picante'], alergias: 'Gluten', notas: 'Prefiere llevar niños; pide shade alto.' },
    { id: 'c_04', nombre: 'Luis Fernando Gaytán', telefono: '998 456 7890', email: 'lfg@example.com', visitas: 9, gastoAcumulado: 18700, vip: false, preferencias: ['Mesa grande'], alergias: 'Ninguna', notas: '' },
    { id: 'c_05', nombre: 'Marcela Ibarra', telefono: '998 567 8901', email: 'marcela.i@example.com', visitas: 7, gastoAcumulado: 15200, vip: false, preferencias: ['Toalla extra'], alergias: 'Nuez', notas: '' },
    { id: 'c_06', nombre: 'Jorge Castillo',  telefono: '998 678 9012', email: 'jorge.c@example.com', visitas: 5, gastoAcumulado: 9800,  vip: false, preferencias: ['Vista al mar'], alergias: 'Ninguna', notas: '' },
    { id: 'c_07', nombre: 'Fernanda Duarte', telefono: '998 789 0123', email: 'fer.duarte@example.com', visitas: 4, gastoAcumulado: 7600,  vip: false, preferencias: ['Cócteles sin alcohol'], alergias: 'Alcohol', notas: 'Busca opciones sin alcohol.' },
    { id: 'c_08', nombre: 'Andrés Quintanilla', telefono: '998 890 1234', email: 'andres.q@example.com', visitas: 3, gastoAcumulado: 5200, vip: false, preferencias: [], alergias: 'Ninguna', notas: '' }
  ];

  /* ------------------------------ Reservas ------------------------------- */
  var reservations = [
    { id: 'r_01', espacio: 'sp_vip_1',  clienteId: 'c_01', personas: 4, fecha: isoDay(0), hora: '14:00', anticipo: 1500, estado: 'confirmada', notas: 'Bolo de cumpleaños' },
    { id: 'r_02', espacio: 'sp_mar_3',  clienteId: 'c_02', personas: 2, fecha: isoDay(0), hora: '16:30', anticipo: 500,  estado: 'confirmada', notas: '' },
    { id: 'r_03', espacio: 'sp_pal_5', clienteId: 'c_04', personas: 6, fecha: isoDay(0), hora: '13:00', anticipo: 800,  estado: 'confirmada', notas: 'Mesa grande para familia' },
    { id: 'r_04', espacio: 'sp_vip_4',  clienteId: 'c_03', personas: 3, fecha: isoDay(1), hora: '11:00', anticipo: 1000, estado: 'pendiente', notas: '' },
    { id: 'r_05', espacio: 'sp_mar_8',  clienteId: 'c_06', personas: 2, fecha: isoDay(1), hora: '15:00', anticipo: 300,  estado: 'pendiente', notas: '' },
    { id: 'r_06', espacio: 'sp_vip_6',  clienteId: 'c_07', personas: 2, fecha: isoDay(2), hora: '17:00', anticipo: 600,  estado: 'pendiente', notas: '' },
    { id: 'r_07', espacio: 'sp_pal_9', clienteId: 'c_08', personas: 5, fecha: isoDay(3), hora: '13:30', anticipo: 700,  estado: 'pendiente', notas: 'Aniversario' }
  ];

  /* ------------------------------- Comandas ------------------------------- */
  // products with qty -> line items
  var orderSeed = [
    { hrs: 5,  esp: 'sp_mar_1',  mesero: 'e_05', cli: 'c_06', items: [['p_01', 2], ['p_04', 2], ['p_22', 1]], estado: 'cerrada', pago: 'efectivo',   propina: 180 },
    { hrs: 4,  esp: 'sp_pal_2', mesero: 'e_05', cli: 'c_05', items: [['p_30', 2], ['p_41', 1], ['p_43', 2]], estado: 'cerrada', pago: 'tarjeta',    propina: 240 },
    { hrs: 3,  esp: 'sp_vip_2', mesero: 'e_07', cli: 'c_01', items: [['p_02', 3], ['p_31', 2], ['p_53', 1]], estado: 'cerrada', pago: 'tarjeta',    propina: 520 },
    { hrs: 3,  esp: 'sp_mar_6', mesero: 'e_06', cli: 'c_07', items: [['p_13', 2], ['p_12', 1]], estado: 'cerrada', pago: 'efectivo',   propina: 90 },
    { hrs: 2,  esp: 'sp_pal_7', mesero: 'e_05', cli: 'c_04', items: [['p_34', 1], ['p_20', 2], ['p_03', 4]], estado: 'cerrada', pago: 'transferencia', propina: 310 },
    { hrs: 2,  esp: 'sp_vip_3', mesero: 'e_07', cli: 'c_03', items: [['p_06', 2], ['p_23', 1]], estado: 'cerrada', pago: 'efectivo',   propina: 140 },
    { hrs: 1,  esp: 'sp_mar_9',  mesero: 'e_06', cli: 'c_02', items: [['p_10', 3], ['p_21', 1]], estado: 'cerrada', pago: 'tarjeta',    propina: 160 },
    { hrs: 1,  esp: 'sp_pal_11',mesero: 'e_05', cli: null,    items: [['p_40', 2], ['p_42', 1], ['p_12', 2]], estado: 'cerrada', pago: 'efectivo', propina: 120 },
    { hrs: 1,  esp: 'sp_vip_5',  mesero: 'e_07', cli: 'c_01', items: [['p_05', 2], ['p_30', 1]], estado: 'abierta', pago: null,         propina: 0 },
    { hrs: 0,  esp: 'sp_mar_12', mesero: 'e_06', cli: null,    items: [['p_04', 2], ['p_20', 1]], estado: 'abierta', pago: null,      propina: 0 },
    { hrs: 0,  esp: 'sp_pal_3',  mesero: 'e_05', cli: 'c_08', items: [['p_32', 1], ['p_33', 1], ['p_43', 2]], estado: 'abierta', pago: null, propina: 0 }
  ];

  var orders = [];
  orderSeed.forEach(function (o, i) {
    var items = o.items.map(function (pair) {
      var prod = products.filter(function (p) { return p.id === pair[0]; })[0];
      var cantidad = pair[1];
      return {
        productoId: prod.id,
        nombre: prod.nombre,
        categoria: prod.categoria,
        precioUnitario: prod.precio,
        cantidad: cantidad,
        importe: prod.precio * cantidad
      };
    });
    var subtotal = items.reduce(function (s, it) { return s + it.importe; }, 0);
    var iva = Math.round(subtotal * 0.16 * 100) / 100;
    var total = Math.round((subtotal + iva + o.propina) * 100) / 100;
    orders.push({
      id: 'o_' + String(i + 1).padStart(3, '0'),
      folio: 'BC-' + String(1001 + i),
      espacio: o.esp,
      clienteId: o.cli,
      meseroId: o.mesero,
      items: items,
      subtotal: subtotal,
      descuento: 0,
      iva: iva,
      propina: o.propina,
      total: total,
      estado: o.estado,
      metodoPago: o.pago,
      abiertoEn: hoursAgo(o.hrs),
      cerradoEn: o.estado === 'cerrada' ? hoursAgo(Math.max(o.hrs - 1, 0.2)) : null,
      notas: ''
    });
  });

  /* -------------------------------- Caja ---------------------------------- */
  var cashSessions = [
    {
      id: 'cs_' + isoDay(0),
      fecha: isoDay(0),
      abiertoEn: hoursAgo(8),
      cerradoEn: null,
      fondoInicial: 5000,
      arqueoEfectivo: null,
      arqueoTarjeta: null,
      arqueoTransferencia: null,
      esperadoEfectivo: null,
      esperadoTarjeta: null,
      esperadoTransferencia: null,
      diferencia: null,
      estado: 'abierta',
      notas: ''
    },
    /* Cortes ya cerrados de días anteriores (histórico para reportes). */
    {
      id: 'cs_' + isoDay(-1), fecha: isoDay(-1),
      abiertoEn: hoursAgo(32), cerradoEn: hoursAgo(14),
      fondoInicial: 5000, arqueoEfectivo: 11840, arqueoTarjeta: 8620, arqueoTransferencia: 2450,
      esperadoEfectivo: 11860, esperadoTarjeta: 8620, esperadoTransferencia: 2450,
      diferencia: -20, estado: 'cerrada', notas: 'Faltante de cambio en barra.'
    },
    {
      id: 'cs_' + isoDay(-2), fecha: isoDay(-2),
      abiertoEn: hoursAgo(56), cerradoEn: hoursAgo(38),
      fondoInicial: 5000, arqueoEfectivo: 9420, arqueoTarjeta: 11380, arqueoTransferencia: 1800,
      esperadoEfectivo: 9420, esperadoTarjeta: 11380, esperadoTransferencia: 1800,
      diferencia: 0, estado: 'cerrada', notas: ''
    },
    {
      id: 'cs_' + isoDay(-3), fecha: isoDay(-3),
      abiertoEn: hoursAgo(80), cerradoEn: hoursAgo(62),
      fondoInicial: 4500, arqueoEfectivo: 12760, arqueoTarjeta: 7400, arqueoTransferencia: 3100,
      esperadoEfectivo: 12740, esperadoTarjeta: 7400, esperadoTransferencia: 3100,
      diferencia: 20, estado: 'cerrada', notas: 'Sobrante por cambio de monopla.'
    }
  ];

  /* -------------------------------- Gastos -------------------------------- */
  var expenses = [
    { id: 'g_01', fecha: isoDay(0), concepto: 'Hielo en cubetas (4 Loads)',   categoria: 'Hielo',          monto: 1850, proveedor: 'Hielo del Puerto', registradoPor: 'e_02' },
    { id: 'g_02', fecha: isoDay(0), concepto: 'Compra de mariscos (camaron)',  categoria: 'Proveedor',      monto: 12400, proveedor: 'Cooperativa del Puerto', registradoPor: 'e_02' },
    { id: 'g_03', fecha: isoDay(0), concepto: 'Reparación de equipo de audio',  categoria: 'Mantenimiento',  monto: 2200, proveedor: 'Sonido del Caribe', registradoPor: 'e_01' },
    { id: 'g_04', fecha: isoDay(0), concepto: 'Bebidas y refrescos',          categoria: 'Proveedor',      monto: 4680, proveedor: 'Distribuidora Maya', registradoPor: 'e_02' },
    { id: 'g_05', fecha: isoDay(-1), concepto: 'Hielo en cubetas (3 Loads)',   categoria: 'Hielo',          monto: 1380, proveedor: 'Hielo del Puerto', registradoPor: 'e_02' },
    { id: 'g_06', fecha: isoDay(-1), concepto: 'Limpieza de hamacas y toallas',categoria: 'Mantenimiento',  monto: 1650, proveedor: 'Lavandería Mar', registradoPor: 'e_01' },
    { id: 'g_07', fecha: isoDay(-2), concepto: 'Gasolina para lancha',         categoria: 'Combustible',    monto: 3100, proveedor: 'Gasolinera Opalo', registradoPor: 'e_01' }
  ];

  /* ------------------------------ Inventario ------------------------------ */
  var inventory = [
    { id: 'i_01', nombre: 'Tequila Silver',      categoria: 'Bebidas',   unidad: 'botella',  stock: 14, stockMin: 8,  costo: 155, proveedor: 'Distribuidora Maya' },
    { id: 'i_02', nombre: 'Ron Bacardi',         categoria: 'Bebidas',   unidad: 'botella',  stock: 9,  stockMin: 6,  costo: 130, proveedor: 'Distribuidora Maya' },
    { id: 'i_03', nombre: 'Vodka Smirnoff',      categoria: 'Bebidas',   unidad: 'botella',  stock: 4,  stockMin: 6,  costo: 118, proveedor: 'Distribuidora Maya' },
    { id: 'i_04', nombre: 'Cerveza Artesanal IPA',categoria: 'Bebidas',  unidad: 'botella',  stock: 5,  stockMin: 12, costo: 42,  proveedor: 'Cervecería del Faro' },
    { id: 'i_05', nombre: 'Ron Blanco',          categoria: 'Bebidas',   unidad: 'botella',  stock: 11, stockMin: 6,  costo: 96,  proveedor: 'Distribuidora Maya' },
    { id: 'i_06', nombre: 'Camarón Uva',         categoria: 'Alimentos',  unidad: 'kg',       stock: 8,  stockMin: 10, costo: 320, proveedor: 'Cooperativa del Puerto' },
    { id: 'i_07', nombre: 'Pescado fresco',      categoria: 'Alimentos',  unidad: 'kg',       stock: 22, stockMin: 12, costo: 185, proveedor: 'Cooperativa del Puerto' },
    { id: 'i_08', nombre: 'Limón',               categoria: 'Alimentos',  unidad: 'kg',       stock: 18, stockMin: 10, costo: 24,  proveedor: 'Frutería del Centro' },
    { id: 'i_09', nombre: 'Hielo en cubeta',     categoria: 'Alimentos',  unidad: 'caja',     stock: 6,  stockMin: 8,  costo: 460, proveedor: 'Hielo del Puerto' },
    { id: 'i_10', nombre: 'Toalla de playa',     categoria: 'Amenidades', unidad: 'pieza',    stock: 28, stockMin: 20, costo: 38,  proveedor: 'Suministros Reef' },
    { id: 'i_11', nombre: 'Protector solar',     categoria: 'Amenidades', unidad: 'pieza',    stock: 9,  stockMin: 15, costo: 55,  proveedor: 'Suministros Reef' },
    { id: 'i_12', nombre: 'Hamaca',              categoria: 'Amenidades', unidad: 'pieza',    stock: 12, stockMin: 6,  costo: 190, proveedor: 'Suministros Reef' },
    { id: 'i_13', nombre: 'Pañuelos/ servilletas',categoria: 'Amenidades',unidad: 'paquete',  stock: 14, stockMin: 10, costo: 65,  proveedor: 'Suministros Reef' }
  ];

  /* --------------------------- Movimientos de stock ------------------------ */
  var stockMovements = [
    { id: 'sm_01', insumoId: 'i_01', tipo: 'entrada', cantidad: 12, fecha: isoDay(-2), nota: 'Compra semanal', usuario: 'e_02' },
    { id: 'sm_02', insumoId: 'i_03', tipo: 'merma',   cantidad: 2,  fecha: isoDay(-1), nota: 'Botellas rotas en servicio', usuario: 'e_10' },
    { id: 'sm_03', insumoId: 'i_09', tipo: 'entrada', cantidad: 10, fecha: isoDay(-1), nota: 'Hielo del Puerto', usuario: 'e_02' },
    { id: 'sm_04', insumoId: 'i_04', tipo: 'merma',   cantidad: 3,  fecha: isoDay(0),  nota: 'Cajas dañadas en traslado', usuario: 'e_02' },
    { id: 'sm_05', insumoId: 'i_06', tipo: 'entrada', cantidad: 15, fecha: isoDay(0),  nota: 'Compra de camarón', usuario: 'e_02' }
  ];

  /* ------------------------------ Colecciones ----------------------------- */
  /* -------------------------------- Ajustes ------------------------------- */
  var settings = {
    id: 'settings',
    nombre: 'Beach Club Laos',
    nombreLegal: 'Beach Club Laos S.A. de C.V.',
    lema: 'Resort & Beach Club',
    logo: null,                 // data URL de la foto de perfil
    /* Datos fiscales y de contacto de demostración: son editables desde
       Configuración y PDF (correo, RFC, teléfono, dirección, etc.). */
    direccion: 'Av. Costera Km 12.5, Zona Turística, Laos',
    telefono: '(998) 000 0000',
    rfc: 'BCL250101ABC',
    email: 'contacto@beachclublaos.mx',
    moneda: 'MXN',
    ivaPct: 16,
    propinaSugeridaPct: 15,
    pieTicket: '¡Gracias por su visita! Te esperamos en Beach Club Laos',
    actualizadoEn: new Date().toISOString()
  };

  BC.COLLECTIONS = [
    'settings', 'zones', 'spaces', 'categories', 'products', 'employees', 'clients',
    'reservations', 'orders', 'cashSessions', 'expenses', 'inventory', 'stockMovements'
  ];

  BC.SEED = {
    settings: settings,
    zones: zones,
    spaces: spaces,
    categories: categories,
    products: products,
    employees: employees,
    clients: clients,
    reservations: reservations,
    orders: orders,
    cashSessions: cashSessions,
    expenses: expenses,
    inventory: inventory,
    stockMovements: stockMovements
  };

  /* Los ajustes se guardan como colección de un solo documento (id 'settings'). */
  function seedData(name) {
    return name === 'settings' ? [BC.SEED.settings] : BC.SEED[name];
  }

  /**
   * Precarga los datos de prueba sólo la primera vez.
   * Si ya existe data persistida, no se sobrescribe.
   */
  BC.seedIfEmpty = function () {
    return BC.DB.all('spaces').then(function (existing) {
      if (existing && existing.length) return false;
      var chain = Promise.resolve();
      BC.COLLECTIONS.forEach(function (name) {
        chain = chain.then(function () { return BC.DB.save(name, seedData(name)); });
      });
      return chain.then(function () { return true; });
    });
  };

  /** Restablece todos los datos a los valores de prueba (borra lo capturado). */
  BC.resetToSeed = function () {
    var chain = Promise.resolve();
    BC.COLLECTIONS.forEach(function (name) {
      chain = chain.then(function () { return BC.DB.save(name, seedData(name)); });
    });
    return chain;
  };
})(window.BC);
