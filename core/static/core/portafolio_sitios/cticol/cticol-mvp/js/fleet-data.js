/**
 * CTICOL FleetCare — Catálogos y datos de DEMOSTRACIÓN
 * ------------------------------------------------------------
 * Todos los registros que crea este archivo llevan `demo: true` y son
 * ficticios: conductores, números de chasis, pólizas, facturas y talleres
 * no corresponden a personas, vehículos ni empresas reales.
 *
 * Las fechas se calculan respecto al día en que se cargan, para que las
 * alertas de vencimiento y mantenimiento siempre se vean vigentes.
 */
(function (global) {
  'use strict';

  /* ============================================================
     Catálogos
     ============================================================ */
  const TIPOS_DOCUMENTO = [
    'SOAT',
    'Revisión técnico-mecánica y de emisiones contaminantes',
    'Licencia de tránsito',
    'Póliza contractual',
    'Póliza extracontractual',
    'Tarjeta de operación',
    'Otro'
  ];

  const CATEGORIAS_MANTENIMIENTO = [
    'Motor', 'Cambio de aceite', 'Filtros', 'Sistema de frenos', 'Suspensión', 'Transmisión',
    'Sistema eléctrico', 'Refrigeración', 'Llantas', 'Baterías', 'Dirección', 'Carrocería', 'Otros'
  ];
  const TIPOS_MANTENIMIENTO = ['Preventivo', 'Correctivo'];

  const TIPOS_INCIDENTE = ['Accidente de tránsito', 'Avería mecánica', 'Daño en carrocería', 'Daño en llantas', 'Falla eléctrica', 'Inmovilización', 'Otro'];
  const ESTADOS_INCIDENTE = ['Reportado', 'En revisión', 'En reparación', 'Reparado', 'Cerrado'];
  const GRAVEDADES = ['Leve', 'Moderada', 'Grave'];

  const COMBUSTIBLES = ['ACPM (diésel)', 'Gasolina', 'Gas natural vehicular'];
  const CATEGORIAS_LICENCIA = ['C1', 'C2', 'C3'];
  const ESTADOS_CONDUCTOR = ['Activo', 'Inactivo', 'Suspendido'];
  const CATEGORIAS_GASTO = ['Peajes', 'Otros gastos operativos'];
  const TIPOS_EVENTO_LLANTA = ['Rotación', 'Reparación', 'Medición'];
  const MOTIVOS_RETIRO = ['Desgaste del labrado', 'Daño irreparable', 'Reencauche', 'Falla de fabricación', 'Venta o baja', 'Otro'];

  /** Checklist preoperacional. `critico`: si requiere atención, el vehículo no debe salir. */
  const CHECKLIST = [
    { clave: 'llantas', nombre: 'Estado de llantas', critico: true },
    { clave: 'frenos', nombre: 'Sistema de frenos', critico: true },
    { clave: 'luces', nombre: 'Luces', critico: true },
    { clave: 'direccionales', nombre: 'Direccionales', critico: true },
    { clave: 'espejos', nombre: 'Espejos', critico: false },
    { clave: 'aceite', nombre: 'Nivel de aceite', critico: true },
    { clave: 'refrigerante', nombre: 'Refrigerante', critico: true },
    { clave: 'bateria', nombre: 'Batería', critico: false },
    { clave: 'limpiaparabrisas', nombre: 'Limpiaparabrisas', critico: false },
    { clave: 'carroceria', nombre: 'Estado de carrocería', critico: false },
    { clave: 'equipo', nombre: 'Equipo de carretera', critico: false },
    { clave: 'documentacion', nombre: 'Documentación', critico: true }
  ];
  const RESPUESTAS_CHECKLIST = { bueno: 'Bueno', atencion: 'Requiere atención', na: 'No aplica' };

  /* ---------- Disposición de llantas por tipo de vehículo ----------
   * Cada eje: nombre y si es de llanta doble (4 llantas) o sencilla (2). */
  const EJES = {
    'Tractocamión': [{ n: 'Eje 1 (direccional)', doble: false }, { n: 'Eje 2 (tracción)', doble: true }, { n: 'Eje 3 (tracción)', doble: true }],
    'Doble troque': [{ n: 'Eje 1 (direccional)', doble: false }, { n: 'Eje 2 (tracción)', doble: true }, { n: 'Eje 3 (tracción)', doble: true }],
    'Cama baja': [{ n: 'Eje 1 (direccional)', doble: false }, { n: 'Eje 2 (tracción)', doble: true }, { n: 'Eje 3 (tracción)', doble: true }],
    'Camabaja extensible': [{ n: 'Eje 1 (direccional)', doble: false }, { n: 'Eje 2 (tracción)', doble: true }, { n: 'Eje 3 (tracción)', doble: true }],
    'Turbo': [{ n: 'Eje 1 (direccional)', doble: false }, { n: 'Eje 2 (tracción)', doble: true }],
    'Camión sencillo': [{ n: 'Eje 1 (direccional)', doble: false }, { n: 'Eje 2 (tracción)', doble: true }]
  };

  /** Posiciones de llanta del vehículo: [{ codigo, nombre, eje, lado, orden }]. Incluye repuesto. */
  function posicionesLlantas(tipo) {
    const ejes = EJES[tipo] || EJES['Camión sencillo'];
    const out = [];
    ejes.forEach(function (e, i) {
      const n = i + 1;
      if (e.doble) {
        out.push({ codigo: 'E' + n + '-IE', nombre: 'Eje ' + n + ' izquierda externa', eje: n, lado: 'I', orden: 0 });
        out.push({ codigo: 'E' + n + '-II', nombre: 'Eje ' + n + ' izquierda interna', eje: n, lado: 'I', orden: 1 });
        out.push({ codigo: 'E' + n + '-DI', nombre: 'Eje ' + n + ' derecha interna', eje: n, lado: 'D', orden: 2 });
        out.push({ codigo: 'E' + n + '-DE', nombre: 'Eje ' + n + ' derecha externa', eje: n, lado: 'D', orden: 3 });
      } else {
        out.push({ codigo: 'E' + n + '-I', nombre: 'Eje ' + n + ' izquierda', eje: n, lado: 'I', orden: 0 });
        out.push({ codigo: 'E' + n + '-D', nombre: 'Eje ' + n + ' derecha', eje: n, lado: 'D', orden: 3 });
      }
    });
    out.push({ codigo: 'REP', nombre: 'Repuesto', eje: 0, lado: '', orden: 0 });
    return out;
  }

  /* ============================================================
     Utilidades para la siembra
     ============================================================ */
  function pad(n) { return String(n).padStart(2, '0'); }
  function fecha(diasDesdeHoy) {
    const d = new Date();
    d.setDate(d.getDate() + diasDesdeHoy);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function fechaHora(diasDesdeHoy, h, m) { return fecha(diasDesdeHoy) + 'T' + pad(h) + ':' + pad(m || 0); }
  // Generador pseudoaleatorio con semilla: los datos demo son siempre iguales.
  function azar(semilla) {
    let a = semilla >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let contador = 0;
  function id(prefijo) { contador++; return prefijo + '-demo-' + String(contador).padStart(4, '0'); }
  function demo(obj) { return Object.assign({ demo: true, adjuntos: [] }, obj); }

  /* ============================================================
     Fichas técnicas (una por cada vehículo de la flota demo)
     kmHoy y kmDia permiten generar kilometrajes coherentes en el tiempo.
     ============================================================ */
  const FICHAS = {
    'TKM 482': { marca: 'Kenworth', modelo: 'T800', anio: 2019, chasis: '3WKDD40X0KF-DEMO482', motor: 'CUM-X15-DEMO-48201', capacidadTon: 34, combustible: 'ACPM (diésel)', kmHoy: 182430, kmDia: 215, rend: 7.1 },
    'SVR 219': { marca: 'International', modelo: 'Workstar 7600', anio: 2018, chasis: '1HTWYSBT0JJ-DEMO219', motor: 'CUM-ISM-DEMO-21902', capacidadTon: 17, combustible: 'ACPM (diésel)', kmHoy: 241080, kmDia: 160 },
    'WFE 735': { marca: 'International', modelo: 'ProStar', anio: 2020, chasis: '3HSDZAPR5LN-DEMO735', motor: 'CUM-X15-DEMO-73503', capacidadTon: 34, combustible: 'ACPM (diésel)', kmHoy: 265310, kmDia: 240, rend: 6.8 },
    'TTQ 064': { marca: 'Chevrolet', modelo: 'FVR', anio: 2017, chasis: '9GDFVR34HHB-DEMO064', motor: 'ISZ-6HK1-DEMO-06404', capacidadTon: 18, combustible: 'ACPM (diésel)', kmHoy: 318900, kmDia: 140 },
    'SNP 391': { marca: 'Hino', modelo: 'Serie 500 FC', anio: 2021, chasis: 'JHHFCJ2H5MK-DEMO391', motor: 'HIN-J05E-DEMO-39105', capacidadTon: 9, combustible: 'ACPM (diésel)', kmHoy: 96400, kmDia: 120 },
    'XKB 158': { marca: 'Freightliner', modelo: 'Columbia CL120', anio: 2014, chasis: '1FUJA6CK7EL-DEMO158', motor: 'DET-DD15-DEMO-15806', capacidadTon: 45, combustible: 'ACPM (diésel)', kmHoy: 412760, kmDia: 190, rend: 6.0, enTallerDesde: 8 },
    'UPL 827': { marca: 'Kenworth', modelo: 'T880', anio: 2023, chasis: '1NKZX4TX6PJ-DEMO827', motor: 'PAC-MX13-DEMO-82707', capacidadTon: 34, combustible: 'ACPM (diésel)', kmHoy: 58240, kmDia: 230 }
  };

  /** Km aproximado del vehículo hace `dias` días (coherente con kmHoy). */
  function kmHace(f, dias) {
    const parado = f.enTallerDesde || 0;
    const rodados = Math.max(0, dias - parado);
    return Math.round(f.kmHoy - rodados * f.kmDia);
  }

  /* ---------- Conductores (los nombres coinciden con la flota de data.js) ---------- */
  const CONDUCTORES = [
    { nombre: 'Andrés Felipe Gómez (demo)', identificacion: 'CC 80.000.101', telefono: '300 000 0101', licencia: 'LC-DEMO-0101', categoria: 'C3', vence: 410, placa: 'TKM 482', desde: -118 },
    { nombre: 'Luz Marina Ortega (demo)', identificacion: 'CC 52.000.202', telefono: '300 000 0202', licencia: 'LC-DEMO-0202', categoria: 'C3', vence: 690, placa: 'SVR 219', desde: -300 },
    { nombre: 'Jhon Jairo Restrepo (demo)', identificacion: 'CC 71.000.303', telefono: '300 000 0303', licencia: 'LC-DEMO-0303', categoria: 'C3', vence: 22, placa: 'WFE 735', desde: -260 },
    { nombre: 'Carlos Arturo Mejía (demo)', identificacion: 'CC 79.000.404', telefono: '300 000 0404', licencia: 'LC-DEMO-0404', categoria: 'C3', vence: 530, placa: 'TTQ 064', desde: -420 },
    { nombre: 'Diana Patricia Rojas (demo)', identificacion: 'CC 43.000.505', telefono: '300 000 0505', licencia: 'LC-DEMO-0505', categoria: 'C2', vence: 880, placa: 'SNP 391', desde: -200 },
    { nombre: 'Hernán Darío Castaño (demo)', identificacion: 'CC 98.000.606', telefono: '300 000 0606', licencia: 'LC-DEMO-0606', categoria: 'C3', vence: 300, placa: 'XKB 158', desde: -95 },
    { nombre: 'Óscar Iván Pardo (demo)', identificacion: 'CC 1.020.000.707', telefono: '300 000 0707', licencia: 'LC-DEMO-0707', categoria: 'C3', vence: 1200, placa: 'UPL 827', desde: -150 },
    { nombre: 'Wilson Ferney Cárdenas (demo)', identificacion: 'CC 80.000.808', telefono: '300 000 0808', licencia: 'LC-DEMO-0808', categoria: 'C3', vence: 760 },
    { nombre: 'Yesid Alberto Mora (demo)', identificacion: 'CC 91.000.909', telefono: '300 000 0909', licencia: 'LC-DEMO-0909', categoria: 'C3', vence: -12 }
  ];

  /* ============================================================
     Siembra completa
     ============================================================ */
  function crear(vehiculos) {
    contador = 0;
    const r = azar(20261120);
    const out = {
      fichas: {}, documentos: [], mantenimientos: [], programaciones: [], combustible: [], incidentes: [],
      llantas: [], conductores: [], asignaciones: [], inspecciones: [], gastos: [], lecturas: []
    };
    const placas = (vehiculos || []).map(function (v) { return v.placa; });
    const tipoDe = {};
    (vehiculos || []).forEach(function (v) { tipoDe[v.placa] = v.tipo; });

    // Fichas técnicas
    Object.keys(FICHAS).forEach(function (p) {
      if (placas.length && placas.indexOf(p) < 0) return;
      const f = FICHAS[p];
      out.fichas[p] = { placa: p, marca: f.marca, modelo: f.modelo, anio: f.anio, chasis: f.chasis, motor: f.motor, capacidadTon: f.capacidadTon, combustible: f.combustible, km: f.kmHoy, kmFecha: fecha(0), fotoId: '', demo: true };
    });

    // Conductores y asignaciones
    const idConductor = {};
    CONDUCTORES.forEach(function (c) {
      const cid = id('con');
      idConductor[c.nombre] = cid;
      out.conductores.push(demo({ id: cid, nombre: c.nombre, identificacion: c.identificacion, telefono: c.telefono, licencia: c.licencia, categoria: c.categoria, vencimientoLicencia: fecha(c.vence), estado: 'Activo' }));
      if (c.placa && out.fichas[c.placa]) out.asignaciones.push(demo({ id: id('asg'), placa: c.placa, conductorId: cid, nombre: c.nombre, desde: fecha(c.desde), hasta: '' }));
    });
    // Historial: conductores anteriores
    if (out.fichas['TKM 482']) out.asignaciones.push(demo({ id: id('asg'), placa: 'TKM 482', conductorId: idConductor['Wilson Ferney Cárdenas (demo)'], nombre: 'Wilson Ferney Cárdenas (demo)', desde: fecha(-410), hasta: fecha(-118) }));
    if (out.fichas['XKB 158']) out.asignaciones.push(demo({ id: id('asg'), placa: 'XKB 158', conductorId: idConductor['Yesid Alberto Mora (demo)'], nombre: 'Yesid Alberto Mora (demo)', desde: fecha(-380), hasta: fecha(-95) }));
    const conductorDe = { 'TKM 482': idConductor['Andrés Felipe Gómez (demo)'], 'XKB 158': idConductor['Hernán Darío Castaño (demo)'], 'WFE 735': idConductor['Jhon Jairo Restrepo (demo)'] };

    /* ---------- Documentos ---------- */
    function doc(placa, tipo, numero, entidad, expDias, venDias, valor, extra) {
      const d = demo(Object.assign({ id: id('doc'), placa: placa, tipo: tipo, nombre: '', numero: numero, entidad: entidad, expedicion: fecha(expDias), vencimiento: venDias == null ? '' : fecha(venDias), valor: valor || 0, observaciones: '' }, extra || {}));
      out.documentos.push(d);
      return d;
    }
    const docsDetallados = {
      'TKM 482': { soat: 12, rtm: 160, pc: 95, pe: 95 },
      'XKB 158': { soat: 27, rtm: -3, pc: 140, pe: 140 },
      'WFE 735': { soat: 210, rtm: 75, pc: 60, pe: 4 }
    };
    Object.keys(docsDetallados).forEach(function (p) {
      if (!out.fichas[p]) return;
      const k = docsDetallados[p], s = p.replace(' ', '');
      const soat = doc(p, 'SOAT', 'SOAT-DEMO-' + s + '-26', 'Aseguradora demostración S.A.', k.soat - 365, k.soat, 2380000);
      doc(p, 'Revisión técnico-mecánica y de emisiones contaminantes', 'RTM-DEMO-' + s, 'CDA demostración Bogotá', k.rtm - 365, k.rtm, 412000);
      doc(p, 'Licencia de tránsito', 'LT-DEMO-' + s, 'Secretaría de Movilidad (demo)', -900, null, 0, { observaciones: 'Sin fecha de vencimiento.' });
      doc(p, 'Póliza contractual', 'PRC-DEMO-' + s, 'Aseguradora demostración S.A.', k.pc - 365, k.pc, 3150000);
      doc(p, 'Póliza extracontractual', 'PRE-DEMO-' + s, 'Aseguradora demostración S.A.', k.pe - 365, k.pe, 2740000);
      // Renovación: el SOAT del año anterior queda en el historial.
      const ant = doc(p, 'SOAT', 'SOAT-DEMO-' + s + '-25', 'Aseguradora demostración S.A.', k.soat - 730, k.soat - 365, 2210000);
      ant.renovadoPor = soat.id;
      soat.renuevaA = ant.id;
    });
    // Resto de la flota: SOAT y revisión técnico-mecánica
    const docsBasicos = { 'SVR 219': [140, 40], 'TTQ 064': [70, 0], 'SNP 391': [18, 250], 'UPL 827': [300, 330] };
    Object.keys(docsBasicos).forEach(function (p) {
      if (!out.fichas[p]) return;
      const s = p.replace(' ', '');
      doc(p, 'SOAT', 'SOAT-DEMO-' + s + '-26', 'Aseguradora demostración S.A.', docsBasicos[p][0] - 365, docsBasicos[p][0], 1960000);
      doc(p, 'Revisión técnico-mecánica y de emisiones contaminantes', 'RTM-DEMO-' + s, 'CDA demostración Medellín', docsBasicos[p][1] - 365, docsBasicos[p][1], 398000);
    });

    /* ---------- Mantenimientos ---------- */
    function mant(placa, dias, tipo, categoria, descripcion, mo, rep, extra) {
      const f = FICHAS[placa];
      const m = demo(Object.assign({
        id: id('man'), placa: placa, fecha: fecha(-dias), tipo: tipo, categoria: categoria, descripcion: descripcion,
        km: kmHace(f, dias), taller: 'Taller demostración ' + (placa === 'XKB 158' ? 'Funza' : 'Siberia'), tecnico: 'Técnico demo ' + (1 + Math.floor(r() * 9)),
        repuestos: '', costoManoObra: mo, costoRepuestos: rep, incidenteId: '', observaciones: ''
      }, extra || {}));
      out.mantenimientos.push(m);
      return m;
    }
    function incidente(placa, dias, h, tipo, gravedad, ubicacion, descripcion, estimado, final, estado, extra) {
      const x = demo(Object.assign({
        id: id('inc'), placa: placa, fechaHora: fechaHora(-dias, h, 15), conductorId: conductorDe[placa] || '', tipo: tipo, gravedad: gravedad,
        ubicacion: ubicacion, descripcion: descripcion, costoEstimado: estimado, costoFinal: final, aseguradora: '', reclamacion: '',
        responsable: 'Jefe de mantenimiento (demo)', estado: estado
      }, extra || {}));
      out.incidentes.push(x);
      return x;
    }

    if (out.fichas['TKM 482']) {
      mant('TKM 482', 152, 'Preventivo', 'Cambio de aceite', 'Cambio de aceite de motor 15W40 y filtro de aceite.', 180000, 1450000, { repuestos: 'Aceite 15W40 (40 L), filtro de aceite' });
      mant('TKM 482', 152, 'Preventivo', 'Filtros', 'Cambio de filtros de combustible y de aire.', 90000, 620000, { repuestos: 'Filtro de combustible (2), filtro de aire primario' });
      const fr = incidente('TKM 482', 63, 14, 'Avería mecánica', 'Moderada', 'Vía Honda, km 42 (demo)', 'El conductor reportó pérdida de presión de aire en el sistema de frenos. Se detuvo en zona segura.', 2500000, 2860000, 'Reparado');
      mant('TKM 482', 61, 'Correctivo', 'Sistema de frenos', 'Cambio de válvula relé y mangueras de aire del eje 2. Prueba de frenado.', 650000, 2210000, { repuestos: 'Válvula relé, mangueras de aire (3)', incidenteId: fr.id, observaciones: 'Reparación del incidente reportado en la vía Honda.' });
      mant('TKM 482', 103, 'Preventivo', 'Cambio de aceite', 'Cambio de aceite de motor y engrase general.', 180000, 1490000, { repuestos: 'Aceite 15W40 (40 L), filtro de aceite, grasa' });
      mant('TKM 482', 44, 'Preventivo', 'Cambio de aceite', 'Cambio de aceite de motor, revisión de niveles y engrase.', 190000, 1520000, { repuestos: 'Aceite 15W40 (40 L), filtro de aceite' });
      mant('TKM 482', 30, 'Preventivo', 'Llantas', 'Alineación y balanceo del eje direccional.', 260000, 0);
      incidente('TKM 482', 25, 6, 'Daño en llantas', 'Leve', 'Peaje Puerto Salgar (demo)', 'Pinchazo en la llanta externa izquierda del eje 3. Se cambió por el repuesto.', 150000, 120000, 'Cerrado');
    }
    if (out.fichas['XKB 158']) {
      mant('XKB 158', 140, 'Correctivo', 'Sistema de frenos', 'Cambio de bandas y campanas del eje 3.', 720000, 3400000, { repuestos: 'Bandas (4), campanas (2)' });
      mant('XKB 158', 72, 'Correctivo', 'Refrigeración', 'Cambio de bomba de agua y mangueras del radiador por recalentamiento.', 850000, 2650000, { repuestos: 'Bomba de agua, mangueras de radiador, refrigerante (20 L)' });
      mant('XKB 158', 50, 'Preventivo', 'Cambio de aceite', 'Cambio de aceite de motor y filtros.', 200000, 1780000, { repuestos: 'Aceite 15W40 (44 L), filtro de aceite' });
      const el = incidente('XKB 158', 36, 21, 'Falla eléctrica', 'Moderada', 'Vía al Llano, km 18 (demo)', 'Falla en el tablero y luces del remolque. El viaje continuó de día.', 900000, 1140000, 'Cerrado');
      mant('XKB 158', 35, 'Correctivo', 'Sistema eléctrico', 'Reparación de arnés eléctrico del remolque y cambio de relés.', 480000, 660000, { incidenteId: el.id });
      incidente('XKB 158', 9, 10, 'Avería mecánica', 'Grave', 'Alto de La Línea, Cajamarca (demo)', 'Pérdida de potencia y humo blanco en el escape durante el ascenso. El vehículo fue remolcado a taller.', 18500000, '', 'En reparación', { aseguradora: 'Aseguradora demostración S.A.', reclamacion: 'REC-DEMO-15809' });
      mant('XKB 158', 8, 'Correctivo', 'Motor', 'Diagnóstico de motor: empaque de culata. Pendiente de repuestos.', 1200000, 0, { observaciones: 'Valor parcial del diagnóstico. El vehículo sigue en taller.' });
    }
    if (out.fichas['WFE 735']) {
      mant('WFE 735', 125, 'Preventivo', 'Suspensión', 'Cambio de bujes de la barra estabilizadora y revisión de amortiguadores.', 420000, 1180000);
      mant('WFE 735', 76, 'Preventivo', 'Transmisión', 'Cambio de aceite de caja y diferenciales.', 300000, 2300000, { repuestos: 'Aceite de transmisión (16 L), aceite de diferencial (2 × 14 L)' });
      mant('WFE 735', 62, 'Preventivo', 'Cambio de aceite', 'Cambio de aceite de motor y filtros.', 190000, 1510000);
      mant('WFE 735', 20, 'Preventivo', 'Cambio de aceite', 'Cambio de aceite de motor y filtros.', 190000, 1530000);
      mant('WFE 735', 20, 'Preventivo', 'Baterías', 'Cambio de dos baterías de 12 V.', 60000, 1640000, { repuestos: 'Batería 12 V 1100 CCA (2)' });
      incidente('WFE 735', 40, 17, 'Accidente de tránsito', 'Moderada', 'Peaje Pailitas, Cesar (demo)', 'Roce lateral con otro vehículo en la fila del peaje. Daño en el guardafango derecho y el espejo.', 3200000, '', 'En revisión', { aseguradora: 'Aseguradora demostración S.A.', reclamacion: 'REC-DEMO-73511' });
    }

    /* ---------- Programación de mantenimientos ---------- */
    ['TKM 482', 'XKB 158', 'WFE 735'].forEach(function (p) {
      if (!out.fichas[p]) return;
      out.programaciones.push(demo({ id: id('prg'), placa: p, categoria: 'Cambio de aceite', descripcion: 'Cambio de aceite de motor y filtro', intervaloKm: 10000, intervaloDias: 90, baseKm: '', baseFecha: '' }));
      out.programaciones.push(demo({ id: id('prg'), placa: p, categoria: 'Sistema de frenos', descripcion: 'Revisión de bandas, campanas y sistema de aire', intervaloKm: 40000, intervaloDias: 180, baseKm: '', baseFecha: '' }));
      out.programaciones.push(demo({ id: id('prg'), placa: p, categoria: 'Transmisión', descripcion: 'Cambio de aceite de caja y diferenciales', intervaloKm: 60000, intervaloDias: 365, baseKm: kmHace(FICHAS[p], 200), baseFecha: fecha(-200) }));
    });

    /* ---------- Combustible (cada 4 a 6 días, últimos 6 meses) ---------- */
    const estaciones = ['EDS La Dorada (demo)', 'EDS Puerto Salgar (demo)', 'EDS Aguachica (demo)', 'EDS Siberia (demo)', 'EDS Pailitas (demo)'];
    ['TKM 482', 'XKB 158', 'WFE 735'].forEach(function (p, iv) {
      if (!out.fichas[p]) return;
      const f = FICHAS[p];
      let dias = 182;
      let n = 0;
      while (dias > (f.enTallerDesde || 0) + 1) {
        const km = kmHace(f, dias);
        const ant = out.combustible.filter(function (c) { return c.placa === p; }).slice(-1)[0];
        const recorrido = ant ? km - ant.km : 1000;
        let rend = f.rend * (0.95 + r() * 0.1);
        // Variación anormal de demostración: XKB 158 hace unas 4 semanas.
        if (p === 'XKB 158' && dias <= 30 && dias > 24) rend = f.rend * 0.74;
        const gal = Math.round(recorrido / rend * 10) / 10;
        const precio = Math.round((10600 + (182 - dias) * 2.2 + r() * 120) / 10) * 10;
        out.combustible.push(demo({
          id: id('cmb'), placa: p, fecha: fecha(-dias), conductorId: conductorDe[p] || '', km: km, galones: gal, precioGalon: precio,
          estacion: estaciones[(n + iv) % estaciones.length], combustible: f.combustible, factura: 'FE-DEMO-' + (4100 + n * 7 + iv), observaciones: ''
        }));
        n++;
        dias -= 4 + Math.floor(r() * 3);
      }
    });

    /* ---------- Llantas ---------- */
    const marcas = [['Michelin', 'X Multi Z'], ['Bridgestone', 'R268'], ['Goodyear', 'G677'], ['Continental', 'HDR2']];
    ['TKM 482', 'XKB 158', 'WFE 735'].forEach(function (p, iv) {
      if (!out.fichas[p]) return;
      const f = FICHAS[p];
      const s = p.replace(' ', '');
      posicionesLlantas(tipoDe[p] || 'Tractocamión').forEach(function (pos, i) {
        const dir = pos.eje === 1;
        const diasInst = dir ? 140 + i * 6 : 260 + (i % 4) * 25;
        const m = marcas[(i + iv) % marcas.length];
        let labrado = Math.round((dir ? 11 : 9) - (diasInst / 60) + r() * 3);
        if (p === 'XKB 158' && pos.codigo === 'E3-DE') labrado = 2.5;
        if (p === 'WFE 735' && pos.codigo === 'E2-II') labrado = 4.5;
        if (pos.codigo === 'REP') labrado = 14;
        const l = demo({
          id: id('llt'), placa: p, codigo: s + '-' + String(i + 1).padStart(2, '0'), marca: m[0], referencia: m[1],
          medida: dir ? '295/80 R22.5' : '11 R22.5', fechaInstalacion: fecha(-diasInst), kmInstalacion: pos.codigo === 'REP' ? kmHace(f, diasInst) : kmHace(f, diasInst),
          posicion: pos.codigo, presion: pos.codigo === 'REP' ? 110 : 105 + Math.floor(r() * 10), labrado: Math.max(2, labrado),
          costo: dir ? 2150000 : 1890000, eventos: [], retiro: null
        });
        if (!dir && pos.codigo !== 'REP' && i % 3 === 0) {
          l.eventos.push({ id: id('lev'), tipo: 'Rotación', fecha: fecha(-diasInst + 90), km: kmHace(f, diasInst - 90), detalle: 'Rotación cruzada en el mismo eje.', costo: 0 });
        }
        if (p === 'TKM 482' && pos.codigo === 'E3-IE') {
          l.eventos.push({ id: id('lev'), tipo: 'Reparación', fecha: fecha(-25), km: kmHace(f, 25), detalle: 'Reparación de pinchazo con parche radial.', costo: 85000 });
        }
        l.eventos.push({ id: id('lev'), tipo: 'Medición', fecha: fecha(-6), km: kmHace(f, 6), detalle: 'Medición de labrado y presión en patio.', costo: 0, labrado: l.labrado, presion: l.presion });
        out.llantas.push(l);
      });
      // Historial: una llanta ya retirada
      out.llantas.push(demo({
        id: id('llt'), placa: p, codigo: s + '-R1', marca: 'Goodyear', referencia: 'G677', medida: '11 R22.5',
        fechaInstalacion: fecha(-620), kmInstalacion: kmHace(f, 620), posicion: 'E2-IE', presion: '', labrado: 2,
        costo: 1650000, eventos: [{ id: id('lev'), tipo: 'Rotación', fecha: fecha(-480), km: kmHace(f, 480), detalle: 'Rotación del eje 3 al eje 2.', costo: 0 }],
        retiro: { fecha: fecha(-262), km: kmHace(f, 262), motivo: 'Desgaste del labrado' }
      }));
    });

    /* ---------- Inspecciones preoperacionales ---------- */
    function inspeccion(placa, dias, h, atencion, obs, km) {
      const resp = {};
      CHECKLIST.forEach(function (it) { resp[it.clave] = 'bueno'; });
      (atencion || []).forEach(function (k) { resp[k] = 'atencion'; });
      const criticos = CHECKLIST.filter(function (it) { return it.critico && resp[it.clave] === 'atencion'; });
      const resultado = criticos.length ? 'no-apto' : (atencion || []).length ? 'observaciones' : 'apto';
      const nombre = CONDUCTORES.find(function (c) { return idConductor[c.nombre] === conductorDe[placa]; });
      out.inspecciones.push(demo({
        id: id('ins'), placa: placa, fechaHora: fechaHora(-dias, h, 30), km: km != null ? km : kmHace(FICHAS[placa], dias), conductorId: conductorDe[placa] || '',
        respuestas: resp, observaciones: obs || '', resultado: resultado,
        resultadoNombre: { 'no-apto': 'No apto para operar', observaciones: 'Apto con observaciones', apto: 'Apto' }[resultado],
        confirmacion: { nombre: nombre ? nombre.nombre : '', fechaHora: fechaHora(-dias, h, 34) }
      }));
    }
    if (out.fichas['TKM 482']) {
      inspeccion('TKM 482', 0, 5, [], 'Sin novedades.', FICHAS['TKM 482'].kmHoy);
      inspeccion('TKM 482', 3, 5, ['limpiaparabrisas'], 'Plumilla del lado del conductor desgastada. Se pidió el cambio.');
    }
    if (out.fichas['XKB 158']) inspeccion('XKB 158', 9, 5, ['aceite', 'refrigerante'], 'Nivel de refrigerante bajo y aceite con apariencia lechosa. No sale a ruta hasta revisión.');
    if (out.fichas['WFE 735']) inspeccion('WFE 735', 2, 4, [], 'Sin novedades.');

    /* ---------- Otros gastos: peajes ---------- */
    ['TKM 482', 'XKB 158', 'WFE 735'].forEach(function (p) {
      if (!out.fichas[p]) return;
      for (let mes = 5; mes >= 0; mes--) {
        if (p === 'XKB 158' && mes === 0) continue;
        const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - mes);
        const dias = Math.round((new Date() - d) / 86400000) - 27;
        if (dias < 0) continue;
        out.gastos.push(demo({ id: id('gas'), placa: p, fecha: fecha(-dias), categoria: 'Peajes', descripcion: 'Peajes del mes (consolidado de recibos)', valor: Math.round((900000 + r() * 500000) / 1000) * 1000, factura: '' }));
      }
    });
    if (out.fichas['WFE 735']) out.gastos.push(demo({ id: id('gas'), placa: 'WFE 735', fecha: fecha(-15), categoria: 'Otros gastos operativos', descripcion: 'Lavado general y parqueadero en Barranquilla', valor: 185000, factura: 'FE-DEMO-9921' }));

    return out;
  }

  global.CTICOL_FLEET_DATA = {
    TIPOS_DOCUMENTO: TIPOS_DOCUMENTO,
    CATEGORIAS_MANTENIMIENTO: CATEGORIAS_MANTENIMIENTO,
    TIPOS_MANTENIMIENTO: TIPOS_MANTENIMIENTO,
    TIPOS_INCIDENTE: TIPOS_INCIDENTE,
    ESTADOS_INCIDENTE: ESTADOS_INCIDENTE,
    GRAVEDADES: GRAVEDADES,
    COMBUSTIBLES: COMBUSTIBLES,
    CATEGORIAS_LICENCIA: CATEGORIAS_LICENCIA,
    ESTADOS_CONDUCTOR: ESTADOS_CONDUCTOR,
    CATEGORIAS_GASTO: CATEGORIAS_GASTO,
    TIPOS_EVENTO_LLANTA: TIPOS_EVENTO_LLANTA,
    MOTIVOS_RETIRO: MOTIVOS_RETIRO,
    CHECKLIST: CHECKLIST,
    RESPUESTAS_CHECKLIST: RESPUESTAS_CHECKLIST,
    EJES: EJES,
    posicionesLlantas: posicionesLlantas,
    crear: crear
  };
})(typeof window !== 'undefined' ? window : globalThis);
