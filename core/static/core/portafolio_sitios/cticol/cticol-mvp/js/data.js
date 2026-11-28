/**
 * CTICOL · Seguimiento de carga — Datos de demostración
 * ------------------------------------------------------------
 * TODA la información de este archivo es FICTICIA y existe solo
 * para demostrar el funcionamiento del MVP. Ningún cliente,
 * conductor, placa o novedad corresponde a personas o hechos reales.
 *
 * Estos datos se copian a LocalStorage la primera vez que se abre
 * la plataforma (o cuando se pulsa "Restablecer datos de demostración").
 * Después de eso, la fuente de verdad es LocalStorage (ver storage.js).
 */
(function (global) {
  'use strict';

  /* ---------- Estados del transporte ----------
   * `orden` define la posición en el recorrido normal (1..6).
   * "novedad" no tiene orden: es un estado de excepción.          */
  const ESTADOS = {
    registrada: {
      orden: 1, nombre: 'Solicitud registrada', icono: 'bi-clipboard-check',
      descripcion: 'Recibimos la solicitud de transporte y se generó la remesa.'
    },
    recogida: {
      orden: 2, nombre: 'Mercancía recogida', icono: 'bi-box-seam',
      descripcion: 'El vehículo cargó la mercancía en el punto de origen.'
    },
    despacho: {
      orden: 3, nombre: 'En proceso de despacho', icono: 'bi-file-earmark-text',
      descripcion: 'Se expiden manifiesto y documentos para iniciar el viaje.'
    },
    transito: {
      orden: 4, nombre: 'En tránsito', icono: 'bi-truck',
      descripcion: 'La carga viaja por carretera hacia la ciudad de destino.'
    },
    destino: {
      orden: 5, nombre: 'En destino', icono: 'bi-geo-alt',
      descripcion: 'El vehículo llegó a la ciudad de destino y espera descargue.'
    },
    entregado: {
      orden: 6, nombre: 'Entregado', icono: 'bi-check2-circle',
      descripcion: 'La mercancía fue entregada y recibida a satisfacción.'
    },
    novedad: {
      orden: null, nombre: 'Presenta novedad', icono: 'bi-exclamation-triangle',
      descripcion: 'Ocurrió una situación que afecta el recorrido normal del envío.'
    }
  };

  /* Ciudades disponibles con coordenadas aproximadas del casco urbano
   * (solo para dibujar la ruta referencial en el mapa). */
  const CIUDADES = {
    'Armenia': [4.5339, -75.6811],
    'Barranquilla': [10.9685, -74.7813],
    'Bogotá': [4.7110, -74.0721],
    'Bucaramanga': [7.1193, -73.1227],
    'Buenaventura': [3.8801, -77.0312],
    'Cali': [3.4516, -76.5320],
    'Cartagena': [10.3910, -75.4794],
    'Cúcuta': [7.8939, -72.5078],
    'Ibagué': [4.4389, -75.2322],
    'Manizales': [5.0703, -75.5138],
    'Medellín': [6.2442, -75.5812],
    'Montería': [8.7479, -75.8814],
    'Neiva': [2.9273, -75.2819],
    'Pasto': [1.2136, -77.2811],
    'Pereira': [4.8133, -75.6961],
    'Popayán': [2.4448, -76.6147],
    'Santa Marta': [11.2408, -74.1990],
    'Sincelejo': [9.3047, -75.3978],
    'Tunja': [5.5353, -73.3678],
    'Valledupar': [10.4631, -73.2532],
    'Villavicencio': [4.1420, -73.6266],
    'Yopal': [5.3378, -72.3959]
  };

  const TIPOS_MERCANCIA = [
    'Carga general', 'Mercancía seca', 'Carga pesada',
    'Carga sobredimensionada', 'Maquinaria pesada', 'Contenedor',
    'Carga a granel', 'Carga refrigerada'
  ];

  const TIPOS_VEHICULO = [
    'Tractocamión', 'Camión sencillo', 'Turbo', 'Doble troque', 'Cama baja', 'Camabaja extensible'
  ];

  const ESTADOS_VEHICULO = ['Disponible', 'En operación', 'En mantenimiento', 'Fuera de servicio'];

  const TIPOS_NOVEDAD = [
    'Cierre vial', 'Condiciones climáticas', 'Falla mecánica',
    'Retraso en cargue o descargue', 'Documentación', 'Otra'
  ];

  /* ---------- Utilidades para fechas relativas ----------
   * Las fechas se calculan desde el momento en que se cargan los datos,
   * así la demostración siempre se ve vigente. */
  function haceDias(dias, hora, minuto) {
    const d = new Date();
    d.setDate(d.getDate() - dias);
    d.setHours(hora, minuto || 0, 0, 0);
    return d.toISOString();
  }
  function soloFecha(dias) {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
  }
  function mov(estado, fecha, descripcion, ubicacion) {
    return { estado: estado, fecha: fecha, descripcion: descripcion, ubicacion: ubicacion || '' };
  }

  /** Devuelve vehículos de demostración (datos nuevos en cada llamada). */
  function crearVehiculos() {
    return [
      { placa: 'TKM 482', tipo: 'Tractocamión', conductor: 'Andrés Felipe Gómez (demo)', estado: 'En operación' },
      { placa: 'SVR 219', tipo: 'Turbo', conductor: 'Luz Marina Ortega (demo)', estado: 'En operación' },
      { placa: 'WFE 735', tipo: 'Tractocamión', conductor: 'Jhon Jairo Restrepo (demo)', estado: 'En operación' },
      { placa: 'TTQ 064', tipo: 'Doble troque', conductor: 'Carlos Arturo Mejía (demo)', estado: 'En operación' },
      { placa: 'SNP 391', tipo: 'Camión sencillo', conductor: 'Diana Patricia Rojas (demo)', estado: 'En operación' },
      { placa: 'XKB 158', tipo: 'Cama baja', conductor: 'Hernán Darío Castaño (demo)', estado: 'En mantenimiento' },
      { placa: 'UPL 827', tipo: 'Tractocamión', conductor: 'Óscar Iván Pardo (demo)', estado: 'Disponible' }
    ];
  }

  /** Devuelve envíos de demostración (datos nuevos en cada llamada). */
  function crearEnvios() {
    const envios = [
      {
        remesa: 'CTI-2026-00125',
        cliente: 'Ferretería El Roble S.A.S. (ficticio)',
        origen: 'Bogotá', destino: 'Barranquilla',
        mercancia: 'Mercancía seca',
        detalleCarga: '22 estibas de material de ferretería, 14 t',
        fechaDespacho: soloFecha(-6), fechaEntrega: soloFecha(-2),
        vehiculo: 'UPL 827',
        estado: 'entregado',
        historial: [
          mov('registrada', haceDias(7, 9, 12), 'Solicitud recibida por el área comercial.', 'Bogotá'),
          mov('recogida', haceDias(6, 7, 40), 'Cargue completo en bodega del cliente, zona industrial de Montevideo.', 'Bogotá'),
          mov('despacho', haceDias(6, 10, 5), 'Manifiesto de carga expedido. Vehículo sale de patio.', 'Bogotá'),
          mov('transito', haceDias(6, 11, 30), 'Inicia recorrido por la Ruta del Sol.', 'Vía Bogotá – Honda'),
          mov('destino', haceDias(2, 8, 15), 'Vehículo en zona de descargue del cliente.', 'Barranquilla'),
          mov('entregado', haceDias(2, 11, 50), 'Entrega recibida por el almacenista. Remesa cumplida y firmada.', 'Barranquilla')
        ],
        novedades: []
      },
      {
        remesa: 'CTI-2026-00126',
        cliente: 'Alimentos Valle Verde S.A. (ficticio)',
        origen: 'Medellín', destino: 'Cali',
        mercancia: 'Carga general',
        detalleCarga: 'Productos empacados no perecederos, 9 t',
        fechaDespacho: soloFecha(-1), fechaEntrega: soloFecha(1),
        vehiculo: 'SVR 219',
        estado: 'transito',
        historial: [
          mov('registrada', haceDias(2, 15, 20), 'Solicitud recibida y programada para cargue.', 'Medellín'),
          mov('recogida', haceDias(1, 6, 45), 'Mercancía cargada y sellada en centro de distribución.', 'Itagüí'),
          mov('despacho', haceDias(1, 8, 10), 'Documentos de transporte verificados. Salida autorizada.', 'Medellín'),
          mov('transito', haceDias(1, 9, 0), 'Vehículo en carretera hacia el Valle del Cauca.', 'Vía Medellín – La Pintada')
        ],
        novedades: []
      },
      {
        remesa: 'CTI-2026-00127',
        cliente: 'Constructora Horizonte Caribe S.A.S. (ficticio)',
        origen: 'Bucaramanga', destino: 'Cartagena',
        mercancia: 'Carga pesada',
        detalleCarga: 'Varilla corrugada en atados, 30 t',
        fechaDespacho: soloFecha(-2), fechaEntrega: soloFecha(1),
        vehiculo: 'WFE 735',
        estado: 'novedad',
        historial: [
          mov('registrada', haceDias(3, 10, 0), 'Solicitud registrada con requerimiento de carpado.', 'Bucaramanga'),
          mov('recogida', haceDias(2, 7, 15), 'Cargue con montacargas en planta del proveedor.', 'Girón'),
          mov('despacho', haceDias(2, 9, 30), 'Manifiesto expedido y póliza verificada.', 'Bucaramanga'),
          mov('transito', haceDias(2, 10, 20), 'Inicia recorrido hacia la Costa Caribe.', 'Vía Bucaramanga – San Alberto'),
          mov('novedad', haceDias(0, 6, 40), 'Cierre vial preventivo por derrumbe. El vehículo espera habilitación de la vía en punto seguro.', 'Vía San Alberto – Aguachica')
        ],
        novedades: [
          {
            id: 'nov-127-1', tipo: 'Cierre vial', fecha: haceDias(0, 6, 40), resuelta: false,
            descripcion: 'Cierre vial preventivo por derrumbe. La entrega podría ajustarse unas horas; le informaremos cualquier cambio.'
          }
        ]
      },
      {
        remesa: 'CTI-2026-00128',
        cliente: 'Plásticos del Pacífico Ltda. (ficticio)',
        origen: 'Cali', destino: 'Bogotá',
        mercancia: 'Contenedor',
        detalleCarga: 'Contenedor de 40 pies con resina plástica',
        fechaDespacho: soloFecha(0), fechaEntrega: soloFecha(2),
        vehiculo: 'TKM 482',
        estado: 'despacho',
        historial: [
          mov('registrada', haceDias(1, 11, 5), 'Solicitud recibida. Contenedor asignado.', 'Cali'),
          mov('recogida', haceDias(0, 6, 30), 'Contenedor retirado del patio del cliente.', 'Yumbo'),
          mov('despacho', haceDias(0, 9, 20), 'Revisión de documentos y sellos en curso.', 'Cali')
        ],
        novedades: []
      },
      {
        remesa: 'CTI-2026-00129',
        cliente: 'Textiles Brisa Marina S.A.S. (ficticio)',
        origen: 'Barranquilla', destino: 'Medellín',
        mercancia: 'Mercancía seca',
        detalleCarga: 'Rollos de tela en cajas, 6 t',
        fechaDespacho: soloFecha(1), fechaEntrega: soloFecha(3),
        vehiculo: '',
        estado: 'registrada',
        historial: [
          mov('registrada', haceDias(0, 8, 45), 'Solicitud registrada. Pendiente asignación de vehículo.', 'Barranquilla')
        ],
        novedades: []
      },
      {
        remesa: 'CTI-2026-00130',
        cliente: 'Agroinsumos La Pradera S.A.S. (ficticio)',
        origen: 'Villavicencio', destino: 'Pereira',
        mercancia: 'Carga a granel',
        detalleCarga: 'Fertilizante a granel, 18 t',
        fechaDespacho: soloFecha(-2), fechaEntrega: soloFecha(0),
        vehiculo: 'TTQ 064',
        estado: 'destino',
        historial: [
          mov('registrada', haceDias(3, 14, 0), 'Solicitud registrada.', 'Villavicencio'),
          mov('recogida', haceDias(2, 6, 10), 'Cargue completo en planta.', 'Villavicencio'),
          mov('despacho', haceDias(2, 7, 30), 'Manifiesto expedido.', 'Villavicencio'),
          mov('transito', haceDias(2, 8, 0), 'Vehículo en carretera.', 'Vía al Llano'),
          mov('destino', haceDias(0, 7, 25), 'Vehículo llegó a Pereira. En turno de descargue.', 'Pereira')
        ],
        novedades: []
      },
      {
        remesa: 'CTI-2026-00131',
        cliente: 'Equipos Industriales Cóndor S.A.S. (ficticio)',
        origen: 'Bogotá', destino: 'Bucaramanga',
        mercancia: 'Maquinaria pesada',
        detalleCarga: 'Excavadora de 21 t sobre cama baja',
        fechaDespacho: soloFecha(0), fechaEntrega: soloFecha(2),
        vehiculo: 'SNP 391',
        estado: 'recogida',
        historial: [
          mov('registrada', haceDias(1, 16, 30), 'Solicitud registrada. Requiere permiso de carga extradimensionada.', 'Bogotá'),
          mov('recogida', haceDias(0, 7, 50), 'Equipo asegurado sobre el vehículo.', 'Funza')
        ],
        novedades: []
      }
    ];
    envios.forEach(function (e) {
      e.creado = e.historial[0].fecha;
      e.actualizado = e.historial[e.historial.length - 1].fecha;
    });
    return envios;
  }

  /* ============================================================
   * Histórico de despachos ENTREGADOS (últimos ~3 meses), ficticio.
   * Alimenta el módulo de indicadores. Se genera con una semilla fija:
   * siempre produce los mismos envíos (relativos a la fecha actual).
   * La historia que cuentan los datos, para la demostración:
   *  - XKB 158 (cama baja) acumula fallas mecánicas: por eso hoy está en mantenimiento.
   *  - WFE 735 cubre la ruta al Caribe y sufre más cierres viales.
   *  - TKM 482 y UPL 827 son los de mejor cumplimiento.
   * ============================================================ */
  function crearHistorico() {
    let semilla = 20261120;
    function rnd() { // mulberry32
      semilla |= 0; semilla = semilla + 0x6D2B79F5 | 0;
      let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    function entre(a, b) { return a + (b - a) * rnd(); }
    function elegir(lista) { return lista[Math.floor(rnd() * lista.length)]; }
    function elegirPeso(pares) {
      const total = pares.reduce(function (s, p) { return s + p[1]; }, 0);
      let r = rnd() * total;
      for (let i = 0; i < pares.length; i++) { r -= pares[i][1]; if (r <= 0) return pares[i][0]; }
      return pares[pares.length - 1][0];
    }
    function km(a, b) {
      const R = 6371, rad = Math.PI / 180, p = CIUDADES[a], q = CIUDADES[b];
      const h = Math.sin((q[0] - p[0]) * rad / 2) ** 2 + Math.cos(p[0] * rad) * Math.cos(q[0] * rad) * Math.sin((q[1] - p[1]) * rad / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(h)) * 1.3;
    }
    const H = 3600000;
    function redondear(t) { return Math.round(t / 60000) * 60000; }
    function iso(t) { return new Date(redondear(t)).toISOString(); }
    function fechaDe(t) {
      const d = new Date(t);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    const clientes = [
      'Ferretería El Roble S.A.S. (ficticio)', 'Alimentos Valle Verde S.A. (ficticio)',
      'Constructora Horizonte Caribe S.A.S. (ficticio)', 'Plásticos del Pacífico Ltda. (ficticio)',
      'Textiles Brisa Marina S.A.S. (ficticio)', 'Agroinsumos La Pradera S.A.S. (ficticio)',
      'Equipos Industriales Cóndor S.A.S. (ficticio)', 'Distribuidora Santa Lucía S.A.S. (ficticio)',
      'Cementos del Llano S.A. (ficticio)', 'Papeles y Cartones Andinos S.A.S. (ficticio)'
    ];
    // Vehículo → rutas habituales y probabilidad de novedad por tipo.
    const perfiles = {
      'TKM 482': { rutas: [['Cali', 'Bogotá'], ['Buenaventura', 'Bogotá'], ['Bogotá', 'Cali']], carga: 'Contenedor', nov: [['Cierre vial', .06], ['Condiciones climáticas', .05], ['Retraso en cargue o descargue', .03]] },
      'SVR 219': { rutas: [['Medellín', 'Cali'], ['Medellín', 'Pereira'], ['Manizales', 'Bogotá']], carga: 'Carga general', nov: [['Condiciones climáticas', .1], ['Retraso en cargue o descargue', .08], ['Falla mecánica', .04]] },
      'WFE 735': { rutas: [['Bucaramanga', 'Cartagena'], ['Bogotá', 'Barranquilla'], ['Medellín', 'Cartagena']], carga: 'Carga pesada', nov: [['Cierre vial', .26], ['Condiciones climáticas', .08], ['Documentación', .05]] },
      'TTQ 064': { rutas: [['Villavicencio', 'Bogotá'], ['Villavicencio', 'Pereira'], ['Yopal', 'Bogotá']], carga: 'Carga a granel', nov: [['Cierre vial', .1], ['Retraso en cargue o descargue', .08]] },
      'SNP 391': { rutas: [['Bogotá', 'Ibagué'], ['Bogotá', 'Tunja'], ['Bogotá', 'Neiva']], carga: 'Mercancía seca', nov: [['Retraso en cargue o descargue', .1], ['Documentación', .06]] },
      'XKB 158': { rutas: [['Bogotá', 'Bucaramanga'], ['Medellín', 'Montería'], ['Cali', 'Popayán']], carga: 'Maquinaria pesada', nov: [['Falla mecánica', .45], ['Cierre vial', .06]] },
      'UPL 827': { rutas: [['Bogotá', 'Barranquilla'], ['Barranquilla', 'Santa Marta'], ['Cartagena', 'Medellín']], carga: 'Mercancía seca', nov: [['Condiciones climáticas', .05], ['Retraso en cargue o descargue', .04]] }
    };
    const pesos = [['TKM 482', 18], ['SVR 219', 16], ['WFE 735', 15], ['TTQ 064', 12], ['SNP 391', 13], ['XKB 158', 17], ['UPL 827', 16]];

    const relatos = {
      'Cierre vial': [
        ['Cierre vial por derrumbe. El vehículo esperó la habilitación de la vía en un punto seguro.', 'La vía se habilitó y se reanudó el recorrido.'],
        ['Paso restringido por obras en la vía. Se asignó turno de paso a un solo carril.', 'Paso autorizado por el control de tránsito.'],
        ['Bloqueo de la vía por manifestación. El conductor esperó en zona segura.', 'Vía despejada; el viaje continuó sin daños a la carga.']
      ],
      'Condiciones climáticas': [
        ['Lluvias fuertes obligaron a reducir la velocidad y detener la marcha por seguridad.', 'Mejoraron las condiciones y se retomó el recorrido.'],
        ['Neblina densa en el alto. Se detuvo la marcha hasta tener visibilidad.', 'Visibilidad restablecida; se continuó el viaje.']
      ],
      'Falla mecánica': [
        ['Falla en el sistema de frenos detectada en ruta.', 'Atendida por taller aliado; vehículo revisado antes de continuar.'],
        ['Pinchazo de llanta en el eje trasero.', 'Cambio de llanta en la vía y verificación de presión.'],
        ['Recalentamiento del motor en ascenso.', 'Revisión del sistema de refrigeración en taller de la ruta.'],
        ['Falla eléctrica en el tablero y luces de remolque.', 'Reparación en taller; se continuó el viaje de día.']
      ],
      'Retraso en cargue o descargue': [
        ['El destinatario no tenía turno de descargue disponible a la llegada.', 'Se asignó turno y se descargó la mercancía.'],
        ['Demora en el cargue por alistamiento incompleto de la mercancía.', 'Mercancía completa y cargada.']
      ],
      'Documentación': [
        ['Inconsistencia en los datos del manifiesto detectada en un control de carretera.', 'La oficina de despachos corrigió el documento y se autorizó continuar.']
      ]
    };
    const demora = { 'Cierre vial': [6, 26], 'Condiciones climáticas': [3, 9], 'Falla mecánica': [4, 30], 'Retraso en cargue o descargue': [3, 14], 'Documentación': [2, 7] };

    const envios = [];
    const N = 48;
    const ahora = Date.now();
    for (let i = 0; i < N; i++) {
      const placa = elegirPeso(pesos);
      const perfil = perfiles[placa];
      const ruta = elegir(perfil.rutas);
      const kmVia = km(ruta[0], ruta[1]);
      const conduccion = kmVia / 48;                                // horas al volante
      const transito = conduccion + Math.floor(conduccion / 10) * 9; // con descansos nocturnos

      // Distribuidos de hace ~88 días a hace ~6 días.
      const base = new Date(ahora - (88 - i * (82 / N)) * 24 * H);
      base.setHours(7, 0, 0, 0);
      const tReg = base.getTime() + entre(0, 9) * H;
      const tRec = tReg + entre(8, 20) * H;
      const tDes = tRec + entre(1, 3) * H;
      const tTra = tDes + entre(.4, 1.2) * H;
      // Entrega comprometida: el día de la llegada planeada (+3 h de margen), antes de las 6 p. m.;
      // si la llegada planeada es tarde, se compromete para el día siguiente.
      const llegadaPlan = tTra + transito * H + 3 * H;
      const plazo = new Date(llegadaPlan).getHours() >= 16 ? fechaDe(llegadaPlan + 24 * H) : fechaDe(llegadaPlan);
      const trafico = entre(.92, 1.28);                               // el tránsito real varía

      // ¿Hubo novedad?
      let tipo = null;
      for (let k = 0; k < perfil.nov.length && !tipo; k++) if (rnd() < perfil.nov[k][1] * 1.5) tipo = perfil.nov[k][0];
      const horas = tipo ? entre(demora[tipo][0], demora[tipo][1]) : 0;
      const relato = tipo ? elegir(relatos[tipo]) : null;

      const historial = [
        mov('registrada', iso(tReg), 'Solicitud recibida y programada.', ruta[0]),
        mov('recogida', iso(tRec), 'Mercancía cargada en el punto de origen.', ruta[0]),
        mov('despacho', iso(tDes), 'Manifiesto expedido. Salida autorizada.', ruta[0]),
        mov('transito', iso(tTra), 'Vehículo en carretera hacia ' + ruta[1] + '.', ruta[0])
      ];
      const novedades = [];
      let tDst;
      if (tipo && tipo !== 'Retraso en cargue o descargue') {
        const tNov = tTra + transito * entre(.25, .7) * H;
        const tFin = tNov + horas * H;
        historial.push(mov('novedad', iso(tNov), tipo + ': ' + relato[0], 'En ruta a ' + ruta[1]));
        historial.push(mov('transito', iso(tFin), 'Recorrido reanudado. ' + relato[1], 'En ruta a ' + ruta[1]));
        novedades.push({ id: 'nov-h' + i, tipo: tipo, fecha: iso(tNov), fechaResuelta: iso(tFin), resuelta: true, descripcion: relato[0], solucion: relato[1] });
        tDst = tTra + transito * trafico * H + horas * H;
      } else {
        tDst = tTra + transito * trafico * H;
      }
      historial.push(mov('destino', iso(tDst), 'Vehículo en la zona de descargue.', ruta[1]));
      let tEnt = tDst + entre(1, 4) * H;
      if (tipo === 'Retraso en cargue o descargue') {
        const tNov = tDst + .5 * H;
        historial.push(mov('novedad', iso(tNov), tipo + ': ' + relato[0], ruta[1]));
        tEnt = tNov + horas * H;
        novedades.push({ id: 'nov-h' + i, tipo: tipo, fecha: iso(tNov), fechaResuelta: iso(tEnt), resuelta: true, descripcion: relato[0], solucion: relato[1] });
      }
      historial.push(mov('entregado', iso(tEnt), 'Entrega recibida a satisfacción. Remesa cumplida.', ruta[1]));

      envios.push({
        remesa: 'CTI-2026-' + String(77 + i).padStart(5, '0'),
        cliente: elegir(clientes),
        origen: ruta[0], destino: ruta[1],
        mercancia: perfil.carga,
        detalleCarga: Math.round(entre(6, 32)) + ' t',
        fechaDespacho: fechaDe(tDes), fechaEntrega: plazo,
        vehiculo: placa,
        estado: 'entregado',
        historial: historial,
        novedades: novedades,
        historico: true,
        creado: iso(tReg),
        actualizado: iso(tEnt)
      });
    }
    return envios;
  }

  global.CTICOL_DATA = Object.freeze({
    crearHistorico: crearHistorico,
    ESTADOS: ESTADOS,
    CIUDADES: CIUDADES,
    TIPOS_MERCANCIA: TIPOS_MERCANCIA,
    TIPOS_VEHICULO: TIPOS_VEHICULO,
    ESTADOS_VEHICULO: ESTADOS_VEHICULO,
    TIPOS_NOVEDAD: TIPOS_NOVEDAD,
    crearEnvios: crearEnvios,
    crearVehiculos: crearVehiculos
  });
})(window);
