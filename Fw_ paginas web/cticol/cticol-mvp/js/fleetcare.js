/**
 * CTICOL FleetCare — Historia clínica vehicular
 * ------------------------------------------------------------
 * Pantallas del módulo de Vehículos:
 *  - Tablero de la flota (indicadores, alertas y gráficos).
 *  - Expediente de cada vehículo: resumen, línea de tiempo, documentos,
 *    mantenimiento, combustible, incidentes, llantas, conductores,
 *    inspecciones preoperacionales, costos y reportes.
 *
 * Depende de: fleet-calc.js (cálculos), fleet-store.js (datos),
 * fleet-ui.js (formularios, tablas y gráficos) y del panel (admin.js).
 */
(function (global) {
  'use strict';

  const S = global.CTICOLFleetStore;
  const C = global.CTICOLFleetCalc;
  const FD = global.CTICOL_FLEET_DATA;
  const Core = global.CTICOLStore;
  const UI = global.CTICOLFleetUI;
  const esc = UI.esc;
  const $ = function (id) { return document.getElementById(id); };

  const COLOR_CAT = {
    'Combustible': '#24506B', 'Mantenimiento': '#F36B21', 'Reparaciones': '#A3400B', 'Llantas': '#C98A12',
    'Seguros': '#2A8C99', 'Documentación': '#6A5FC1', 'Peajes': '#8794A1', 'Otros gastos operativos': '#B7C2CC'
  };
  const ESTADO_OP = {
    'Disponible': { clase: 'op-ok', color: '#2E9E63' },
    'En operación': { clase: 'op-route', color: '#F36B21' },
    'En mantenimiento': { clase: 'op-maint', color: '#8794A1' },
    'Fuera de servicio': { clase: 'op-out', color: '#C43A2B' }
  };
  const TABS = [
    ['resumen', 'Resumen', 'bi-clipboard2-pulse'],
    ['historia', 'Línea de tiempo', 'bi-clock-history'],
    ['documentos', 'Documentos', 'bi-file-earmark-text'],
    ['mantenimiento', 'Mantenimiento', 'bi-wrench-adjustable'],
    ['combustible', 'Combustible', 'bi-fuel-pump'],
    ['incidentes', 'Daños e incidentes', 'bi-exclamation-octagon'],
    ['llantas', 'Llantas', 'bi-record-circle'],
    ['conductores', 'Conductores', 'bi-person-badge'],
    ['inspecciones', 'Inspecciones', 'bi-ui-checks'],
    ['costos', 'Costos', 'bi-cash-stack'],
    ['reportes', 'Reportes', 'bi-graph-up']
  ];
  const TIPOS_EV = {
    documento: ['Documentos', 'bi-file-earmark-text'],
    mantenimiento: ['Mantenimiento', 'bi-wrench-adjustable'],
    combustible: ['Combustible', 'bi-fuel-pump'],
    inspeccion: ['Inspecciones', 'bi-ui-checks'],
    incidente: ['Incidentes', 'bi-exclamation-octagon'],
    llanta: ['Llantas', 'bi-record-circle'],
    conductor: ['Conductores', 'bi-person-badge'],
    kilometraje: ['Kilometraje', 'bi-speedometer2'],
    gasto: ['Otros gastos', 'bi-receipt'],
    despacho: ['Entregas', 'bi-truck'],
    novedad: ['Novedades de despacho', 'bi-sign-stop']
  };

  const st = { placa: null, tab: 'resumen', linea: { off: {}, q: '', orden: 'desc', lim: 60 } };
  let ctx = null;

  /* ============================================================
     Contexto calculado de un vehículo
     ============================================================ */
  function contexto(placa) {
    const exp = S.expediente(placa);
    const conductores = S.todos('conductores');
    const cPorId = {};
    conductores.forEach(function (c) { cPorId[c.id] = c; });
    const comb = C.analizarCombustible(exp.combustible);
    const combPorId = {};
    comb.filas.forEach(function (f) { combPorId[f.carga.id] = f; });
    const docs = exp.documentos.map(function (d) { return { d: d, e: C.estadoDocumento(d) }; });
    const docEstado = {};
    docs.forEach(function (x) { docEstado[x.d.id] = x.e; });
    const progs = exp.programaciones.map(function (p) { return { p: p, e: C.estadoProgramacion(p, exp.mantenimientos, exp.ficha.km) }; });
    const lecturas = S.lecturasKm(placa).filter(function (l) { return !l.correccionAnterior; });
    const kmRec = lecturas.length > 1 ? Math.max.apply(null, lecturas.map(function (l) { return l.km; })) - Math.min.apply(null, lecturas.map(function (l) { return l.km; })) : 0;
    const costosItems = C.costosConsolidados(exp);
    const llantas = exp.llantas.map(function (l) { return { l: l, vida: C.vidaLlanta(l, exp.ficha.km) }; });
    const llantaVida = {};
    llantas.forEach(function (x) { llantaVida[x.l.id] = x.vida; });
    const c = {
      placa: placa, exp: exp, v: exp.vehiculo, f: exp.ficha, conductores: conductores, cPorId: cPorId,
      comb: comb, combPorId: combPorId, docs: docs, docEstado: docEstado, progs: progs,
      lecturas: lecturas, kmRec: kmRec, costosItems: costosItems,
      costos: C.resumenCostos(costosItems, { kmRecorridos: kmRec }),
      llantas: llantas, llantaVida: llantaVida,
      actual: S.conductorActual(placa),
      posiciones: FD.posicionesLlantas(exp.vehiculo ? exp.vehiculo.tipo : '')
    };
    c.alertas = alertas(c);
    return c;
  }

  function nombreConductor(id, c) {
    const x = (c || ctx).cPorId[id];
    return x ? x.nombre : '—';
  }
  function diasTexto(d) {
    if (d == null) return '';
    if (d === 0) return 'hoy';
    if (d > 0) return d === 1 ? 'en 1 día' : 'en ' + d + ' días';
    return d === -1 ? 'hace 1 día' : 'hace ' + (-d) + ' días';
  }
  function estadoLicencia(cond) {
    if (!cond || !cond.vencimientoLicencia) return { clave: 'sin-fecha', nombre: 'Sin dato', dias: null };
    return C.estadoDocumento({ vencimiento: cond.vencimientoLicencia });
  }

  /** Alertas del vehículo. nivel: critical | warning. tab: pestaña donde se atiende. */
  function alertas(c) {
    const out = [];
    const hoy = C.hoyISO();
    c.docs.forEach(function (x) {
      const e = x.e, nom = C.nombreDocumento(x.d);
      if (e.clave === 'vencido') out.push({ nivel: 'critical', icono: 'bi-file-earmark-x', texto: nom + ' vencido ' + diasTexto(e.dias) + ' (' + UI.fecha(x.d.vencimiento) + ').', tab: 'documentos', fecha: x.d.vencimiento });
      else if (e.clave === 'hoy') out.push({ nivel: 'critical', icono: 'bi-file-earmark-excel', texto: nom + ' vence hoy.', tab: 'documentos', fecha: x.d.vencimiento });
      else if (e.clave === 'proximo') out.push({ nivel: e.umbral <= 5 ? 'critical' : 'warning', icono: 'bi-calendar-event', texto: nom + ' vence ' + diasTexto(e.dias) + ' (alerta de ' + e.umbral + ' días).', tab: 'documentos', fecha: x.d.vencimiento });
    });
    c.progs.forEach(function (x) {
      const e = x.e;
      if (e.estado === 'al-dia') return;
      const partes = [];
      if (e.kmRestantes != null) partes.push(e.kmRestantes <= 0 ? 'pasado por ' + UI.km(-e.kmRestantes) : 'faltan ' + UI.km(e.kmRestantes));
      if (e.diasRestantes != null) partes.push(e.diasRestantes <= 0 ? 'fecha cumplida ' + diasTexto(e.diasRestantes) : 'fecha ' + diasTexto(e.diasRestantes));
      out.push({ nivel: e.estado === 'vencido' ? 'critical' : 'warning', icono: 'bi-wrench-adjustable', texto: x.p.categoria + ': ' + (e.estado === 'vencido' ? 'mantenimiento vencido' : 'mantenimiento próximo') + ', ' + partes.join(' y ') + '.', tab: 'mantenimiento' });
    });
    c.comb.anomalias.forEach(function (f) {
      if (C.diasEntre(f.carga.fecha, hoy) > 60) return;
      out.push({ nivel: 'warning', icono: 'bi-fuel-pump', texto: 'Rendimiento ' + (f.anomalia.tipo === 'bajo' ? 'por debajo' : 'por encima') + ' de lo habitual el ' + UI.fecha(f.carga.fecha) + ': ' + UI.dec(f.rendimiento, 1) + ' km/gal frente a ' + UI.dec(f.anomalia.referencia, 1) + ' km/gal. Conviene verificar el registro, la ruta o la carga.', tab: 'combustible', fecha: f.carga.fecha });
    });
    const ultIns = c.exp.inspecciones.slice().sort(function (a, b) { return String(b.fechaHora).localeCompare(String(a.fechaHora)); })[0];
    if (ultIns && ultIns.resultado === 'no-apto') out.push({ nivel: 'critical', icono: 'bi-ui-checks', texto: 'La última inspección preoperacional (' + UI.fechaHora(ultIns.fechaHora) + ') resultó no apta. Revisar antes de operar.', tab: 'inspecciones', fecha: ultIns.fechaHora });
    c.exp.incidentes.forEach(function (x) {
      if (x.estado === 'Reparado' || x.estado === 'Cerrado') return;
      out.push({ nivel: x.gravedad === 'Grave' ? 'critical' : 'warning', icono: 'bi-exclamation-octagon', texto: x.tipo + ' (' + x.gravedad.toLowerCase() + ') ' + x.estado.toLowerCase() + ' desde el ' + UI.fecha(x.fechaHora) + '.', tab: 'incidentes', fecha: x.fechaHora });
    });
    const crit = c.llantas.filter(function (x) { return x.vida.activa && x.vida.nivel === 'critico'; });
    const rev = c.llantas.filter(function (x) { return x.vida.activa && x.vida.nivel === 'revisar'; });
    if (crit.length) out.push({ nivel: 'critical', icono: 'bi-record-circle', texto: crit.length + (crit.length === 1 ? ' llanta' : ' llantas') + ' con labrado menor a ' + C.LABRADO.minimoLegal + ' mm: ' + crit.map(function (x) { return x.l.posicion; }).join(', ') + '.', tab: 'llantas' });
    if (rev.length) out.push({ nivel: 'warning', icono: 'bi-record-circle', texto: rev.length + (rev.length === 1 ? ' llanta' : ' llantas') + ' para revisar pronto (labrado menor a ' + C.LABRADO.revisar + ' mm).', tab: 'llantas' });
    if (c.actual && c.actual.conductor) {
      const e = estadoLicencia(c.actual.conductor);
      if (e.clave === 'vencido' || e.clave === 'hoy') out.push({ nivel: 'critical', icono: 'bi-person-badge', texto: 'La licencia de ' + c.actual.conductor.nombre + ' está vencida según la fecha registrada.', tab: 'conductores' });
      else if (e.clave === 'proximo') out.push({ nivel: 'warning', icono: 'bi-person-badge', texto: 'La licencia de ' + c.actual.conductor.nombre + ' vence ' + diasTexto(e.dias) + '.', tab: 'conductores' });
    }
    return out.sort(function (a, b) { return (a.nivel === 'critical' ? 0 : 1) - (b.nivel === 'critical' ? 0 : 1); });
  }

  /* ---------- Insignias ---------- */
  function badgeDoc(e) {
    const cls = { vigente: 'ok', proximo: e.umbral <= 5 ? 'bad' : 'warn', hoy: 'bad', vencido: 'bad', renovado: 'muted', 'sin-fecha': 'muted' }[e.clave];
    return '<span class="fc-st fc-st--' + cls + '">' + esc(e.nombre) + '</span>' +
      (e.clave === 'proximo' ? '<span class="td-sub">Alerta de ' + e.umbral + ' días</span>' : '');
  }
  function badge(texto, cls) { return '<span class="fc-st fc-st--' + cls + '">' + esc(texto) + '</span>'; }
  function badgeProg(e) { return badge(e.nombreEstado, { vencido: 'bad', proximo: 'warn', 'al-dia': 'ok' }[e.estado]); }
  function badgeIncidente(estado) { return badge(estado, { 'Reportado': 'bad', 'En revisión': 'warn', 'En reparación': 'warn', 'Reparado': 'ok', 'Cerrado': 'muted' }[estado] || 'muted'); }
  function badgeGravedad(g) { return badge(g, { Leve: 'muted', Moderada: 'warn', Grave: 'bad' }[g] || 'muted'); }
  function badgeInspeccion(r) { return badge({ apto: 'Apto', observaciones: 'Con observaciones', 'no-apto': 'No apto' }[r] || r, { apto: 'ok', observaciones: 'warn', 'no-apto': 'bad' }[r] || 'muted'); }
  function badgeLabrado(n) { return badge({ bueno: 'Bueno', revisar: 'Revisar', critico: 'Cambiar', 'sin-dato': 'Sin dato' }[n], { bueno: 'ok', revisar: 'warn', critico: 'bad', 'sin-dato': 'muted' }[n]); }
  function demoTag(r) { return r && r.demo ? ' <span class="fc-demo" title="Registro de demostración">Demo</span>' : ''; }
  function clip(t, n) { t = String(t || ''); return t.length > n ? esc(t.slice(0, n - 1)) + '…' : esc(t); }
  function dl(pares) {
    return '<dl class="fc-dl">' + pares.filter(Boolean).map(function (p) { return '<div' + (p[2] ? ' class="fc-dl-wide"' : '') + '><dt>' + p[0] + '</dt><dd>' + (p[1] === '' || p[1] == null ? '—' : p[1]) + '</dd></div>'; }).join('') + '</dl>';
  }
  function opcionesConductores(incluirId) {
    return ctx.conductores.filter(function (c) { return c.estado === 'Activo' || c.id === incluirId; })
      .map(function (c) { return [c.id, c.nombre]; });
  }
  function ultimoKmTexto() {
    const l = ctx.lecturas[ctx.lecturas.length - 1];
    return l ? 'Último registrado: ' + UI.km(l.km) + ' (' + esc(l.fuente) + ').' : 'Aún no hay kilometrajes registrados.';
  }

  /* ============================================================
     Configuración de cada lista (formularios, columnas, filtros)
     ============================================================ */
  const ordFecha = function (campo, asc) { return function (a, b) { return asc ? String(a[campo]).localeCompare(String(b[campo])) : String(b[campo]).localeCompare(String(a[campo])); }; };
  const meses = function (lista, campo) {
    const m = {};
    lista.forEach(function (r) { m[C.mesDe(r[campo])] = 1; });
    return Object.keys(m).sort().reverse().map(function (k) { return [k, UI.nombreMes(k)]; });
  };

  function cfg(key) {
    const placa = st.placa;
    const conPlaca = function (col, extra) {
      return function (d, reg) { return S.guardar(col, Object.assign({}, d, { placa: placa }, extra ? extra(d, reg) : {}), reg && reg.id); };
    };
    const K = {

      /* ---------------- Documentos ---------------- */
      documentos: {
        col: 'documentos', titulo: 'Documentos del vehículo', singular: 'documento', icono: 'bi-file-earmark-text',
        desc: 'El estado se calcula con las fechas registradas. No se consulta el RUNT ni a las aseguradoras.',
        registrar: 'Registrar documento',
        filas: function () { return ctx.exp.documentos; },
        nombreFila: function (r) { return C.nombreDocumento(r); },
        buscar: function (r) { return [r.tipo, r.nombre, r.numero, r.entidad, r.observaciones].join(' '); },
        filtros: [
          { id: 'estado', t: 'Estado', inicial: 'actuales', todos: 'Todos, con historial', opciones: function () { return [['actuales', 'Documentos actuales'], ['vigente', 'Vigentes'], ['proximo', 'Próximos a vencer'], ['vencido', 'Vencidos o vencen hoy'], ['renovado', 'Renovados (historial)']]; },
            fn: function (r, v) { const e = ctx.docEstado[r.id]; return v === 'actuales' ? e.clave !== 'renovado' : v === 'vencido' ? (e.clave === 'vencido' || e.clave === 'hoy') : e.clave === v; } },
          { id: 'tipo', t: 'Tipo', opciones: function () { return FD.TIPOS_DOCUMENTO; }, fn: function (r, v) { return r.tipo === v; } }
        ],
        orden: [
          { id: 'venc', t: 'Vencen primero', fn: function (a, b) { return String(a.vencimiento || '9999').localeCompare(String(b.vencimiento || '9999')); } },
          { id: 'venc-d', t: 'Vencen al final', fn: function (a, b) { return String(b.vencimiento || '0').localeCompare(String(a.vencimiento || '0')); } },
          { id: 'tipo', t: 'Tipo de documento', fn: function (a, b) { return C.nombreDocumento(a).localeCompare(C.nombreDocumento(b)); } }
        ],
        claseFila: function (r) { const e = ctx.docEstado[r.id]; return e.clave === 'vencido' || e.clave === 'hoy' ? 'row-alert' : ''; },
        columnas: [
          { t: 'Documento', html: function (r) { return '<strong>' + esc(C.nombreDocumento(r)) + '</strong>' + demoTag(r) + '<span class="td-sub">' + esc(r.numero) + '</span>'; }, csv: function (r) { return C.nombreDocumento(r); } },
          { t: 'Número', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.numero; } },
          { t: 'Entidad emisora', html: function (r) { return esc(r.entidad); }, csv: function (r) { return r.entidad; } },
          { t: 'Expedición', html: function (r) { return UI.fecha(r.expedicion); }, csv: function (r) { return r.expedicion; } },
          { t: 'Vencimiento', html: function (r) { const e = ctx.docEstado[r.id]; return r.vencimiento ? UI.fecha(r.vencimiento) + (e.dias != null && e.clave !== 'renovado' ? '<span class="td-sub">' + diasTexto(e.dias) + '</span>' : '') : '<span class="td-muted">No vence</span>'; }, csv: function (r) { return r.vencimiento; } },
          { t: 'Estado', html: function (r) { return badgeDoc(ctx.docEstado[r.id]); }, csv: function (r) { return ctx.docEstado[r.id].nombre; } },
          { t: 'Valor pagado', cls: 'num', html: function (r) { return r.valor ? UI.dinero(r.valor) : '<span class="td-muted">—</span>'; }, csv: function (r) { return r.valor || ''; } }
        ],
        acciones: function (r) { return r.renovadoPor ? '' : '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-accion="renovar|' + esc(r.id) + '"><i class="bi bi-arrow-repeat" aria-hidden="true"></i>Renovar</button>'; },
        campos: function () {
          return [
            { k: 'tipo', t: 'Documento', tipo: 'select', req: true, opciones: FD.TIPOS_DOCUMENTO },
            { k: 'nombre', t: 'Nombre del documento', req: true, maxLen: 80, si: function (d) { return d.tipo === 'Otro'; } },
            { k: 'numero', t: 'Número o referencia', req: true, maxLen: 40, autocomplete: false },
            { k: 'entidad', t: 'Entidad emisora', req: true, maxLen: 80 },
            { k: 'expedicion', t: 'Fecha de expedición', tipo: 'date', req: true },
            { k: 'vencimiento', t: 'Fecha de vencimiento', tipo: 'date', req: true, si: function (d) { return d.tipo !== 'Licencia de tránsito'; }, ayuda: 'Alertas a 30, 15 y 5 días, y el día del vencimiento.' },
            { k: 'valor', t: 'Valor pagado', tipo: 'money', min: 0, ayuda: 'Se suma a Costos (Seguros o Documentación). Déjalo vacío si no aplica.' },
            { k: 'observaciones', t: 'Observaciones', tipo: 'textarea', col: 'col-12', maxLen: 500, rows: 2 },
            { k: 'adjuntos', t: 'Archivo del documento', tipo: 'files' }
          ];
        },
        validar: function (d) {
          if (d.vencimiento && d.expedicion && d.vencimiento <= d.expedicion) return { vencimiento: 'El vencimiento debe ser posterior a la expedición.' };
        },
        guardar: conPlaca('documentos'),
        detalle: function (r) {
          const e = ctx.docEstado[r.id];
          const cadena = C.historialRenovaciones(r, ctx.exp.documentos);
          return dl([
            ['Documento', esc(C.nombreDocumento(r)) + demoTag(r)], ['Número o referencia', esc(r.numero)], ['Entidad emisora', esc(r.entidad)],
            ['Expedición', UI.fecha(r.expedicion)], ['Vencimiento', r.vencimiento ? UI.fecha(r.vencimiento) + ' (' + diasTexto(e.dias) + ')' : 'No vence'],
            ['Estado', badgeDoc(e)], ['Valor pagado', r.valor ? UI.dinero(r.valor) : '—'], ['Observaciones', esc(r.observaciones), true]
          ]) +
          '<p class="fc-note"><i class="bi bi-info-circle" aria-hidden="true"></i>El estado se calcula con las fechas registradas. Para confirmar la vigencia oficial, consulta el RUNT o la entidad emisora.</p>' +
          '<h3 class="detail-h">Historial de renovaciones</h3>' +
          (cadena.length > 1 ? '<ol class="fc-chain">' + cadena.map(function (d) {
            return '<li' + (d.id === r.id ? ' class="is-current"' : '') + '><strong>' + esc(d.numero) + '</strong> ' + UI.fecha(d.expedicion) + ' a ' + (d.vencimiento ? UI.fecha(d.vencimiento) : 'sin vencimiento') + ' ' + badgeDoc(ctx.docEstado[d.id] || C.estadoDocumento(d)) + '</li>';
          }).join('') + '</ol>' : '<p class="td-muted">Este documento no tiene renovaciones registradas.</p>') +
          '<h3 class="detail-h">Archivo</h3>' + UI.adjuntosHTML(r.adjuntos);
        },
        accionesDetalle: function (r) { return r.renovadoPor ? '' : '<button type="button" class="btn btn-outline-navy" data-fc-accion="renovar|' + esc(r.id) + '"><i class="bi bi-arrow-repeat" aria-hidden="true"></i>Renovar</button>'; }
      },

      /* ---------------- Mantenimiento ---------------- */
      mantenimientos: {
        col: 'mantenimientos', titulo: 'Historial de mantenimiento', singular: 'mantenimiento', icono: 'bi-wrench-adjustable',
        registrar: 'Registrar mantenimiento',
        filas: function () { return ctx.exp.mantenimientos; },
        nombreFila: function (r) { return 'el mantenimiento del ' + r.fecha; },
        buscar: function (r) { return [r.tipo, r.categoria, r.descripcion, r.taller, r.tecnico, r.repuestos, r.observaciones].join(' '); },
        filtros: [
          { id: 'tipo', t: 'Tipo', opciones: function () { return FD.TIPOS_MANTENIMIENTO; }, fn: function (r, v) { return r.tipo === v; } },
          { id: 'cat', t: 'Categoría', opciones: function () { return FD.CATEGORIAS_MANTENIMIENTO; }, fn: function (r, v) { return r.categoria === v; } }
        ],
        orden: [
          { id: 'f-d', t: 'Más recientes', fn: ordFecha('fecha') }, { id: 'f-a', t: 'Más antiguos', fn: ordFecha('fecha', true) },
          { id: 'c-d', t: 'Mayor costo', fn: function (a, b) { return C.costoMantenimiento(b) - C.costoMantenimiento(a); } },
          { id: 'k-d', t: 'Mayor kilometraje', fn: function (a, b) { return b.km - a.km; } }
        ],
        columnas: [
          { t: 'Fecha', html: function (r) { return UI.fecha(r.fecha) + '<span class="td-sub">' + UI.km(r.km) + '</span>'; }, csv: function (r) { return r.fecha; } },
          { t: 'Km', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.km; } },
          { t: 'Tipo', html: function (r) { return badge(r.tipo, r.tipo === 'Correctivo' ? 'warn' : 'info') + '<span class="td-sub">' + esc(r.categoria) + '</span>'; }, csv: function (r) { return r.tipo; } },
          { t: 'Categoría', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.categoria; } },
          { t: 'Trabajo realizado', cls: 'fc-wrap', html: function (r) { return clip(r.descripcion, 90) + demoTag(r) + '<span class="td-sub">' + esc(r.taller) + (r.tecnico ? ', ' + esc(r.tecnico) : '') + '</span>'; }, csv: function (r) { return r.descripcion; } },
          { t: 'Taller', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.taller; } },
          { t: 'Costo total', cls: 'num', html: function (r) { return '<strong>' + UI.dinero(C.costoMantenimiento(r)) + '</strong><span class="td-sub">MO ' + UI.dineroCorto(r.costoManoObra) + ', rep. ' + UI.dineroCorto(r.costoRepuestos) + '</span>'; }, csv: function (r) { return C.costoMantenimiento(r); } },
          { t: 'Adjuntos', cls: 'text-center', html: function (r) { return (r.adjuntos || []).length ? '<i class="bi bi-paperclip" aria-hidden="true"></i> ' + r.adjuntos.length : '<span class="td-muted">—</span>'; } }
        ],
        csvExtra: [['Mano de obra', function (r) { return r.costoManoObra; }], ['Repuestos', function (r) { return r.costoRepuestos; }], ['Repuestos utilizados', function (r) { return r.repuestos; }], ['Técnico', function (r) { return r.tecnico; }]],
        campos: function (reg) {
          const incs = ctx.exp.incidentes.map(function (x) { return [x.id, UI.fecha(x.fechaHora) + ', ' + x.tipo + ' (' + x.estado.toLowerCase() + ')']; });
          return [
            { k: 'fecha', t: 'Fecha', tipo: 'date', req: true, noFuturo: true },
            { k: 'km', t: 'Kilometraje', tipo: 'number', req: true, min: 0, sufijo: 'km', ayuda: ultimoKmTexto() },
            { k: 'tipo', t: 'Tipo de mantenimiento', tipo: 'select', req: true, opciones: FD.TIPOS_MANTENIMIENTO },
            { k: 'categoria', t: 'Categoría', tipo: 'select', req: true, opciones: FD.CATEGORIAS_MANTENIMIENTO, ayuda: 'El costo de llantas nuevas se registra en Llantas.' },
            { k: 'descripcion', t: 'Descripción del trabajo', tipo: 'textarea', req: true, minLen: 10, maxLen: 600, col: 'col-12', rows: 2 },
            { k: 'taller', t: 'Taller o proveedor', req: true, maxLen: 80 },
            { k: 'tecnico', t: 'Técnico responsable', maxLen: 80 },
            { k: 'repuestos', t: 'Repuestos utilizados', tipo: 'textarea', col: 'col-12', maxLen: 500, rows: 2 },
            { k: 'costoManoObra', t: 'Costo de mano de obra', tipo: 'money', req: true, min: 0 },
            { k: 'costoRepuestos', t: 'Costo de repuestos', tipo: 'money', req: true, min: 0 },
            { k: 'total', t: '', tipo: 'info', info: function (d) { return 'Costo total: <strong>' + UI.dinero((Number(d.costoManoObra) || 0) + (Number(d.costoRepuestos) || 0)) + '</strong>'; } },
            { k: 'incidenteId', t: 'Incidente que atiende', tipo: 'select', opciones: incs, placeholder: 'Ninguno', col: 'col-12', ayuda: 'Si esta reparación atiende un incidente, en Costos se cuenta solo este mantenimiento y no el costo final del incidente.' },
            { k: 'observaciones', t: 'Observaciones', tipo: 'textarea', col: 'col-12', maxLen: 500, rows: 2 },
            { k: 'adjuntos', t: 'Fotografías o documentos', tipo: 'files' }
          ];
        },
        guardar: conPlaca('mantenimientos'),
        detalle: function (r) {
          const inc = r.incidenteId ? ctx.exp.incidentes.find(function (x) { return x.id === r.incidenteId; }) : null;
          return dl([
            ['Fecha', UI.fecha(r.fecha)], ['Kilometraje', UI.km(r.km)], ['Tipo', esc(r.tipo)], ['Categoría', esc(r.categoria)],
            ['Trabajo realizado', esc(r.descripcion), true], ['Taller o proveedor', esc(r.taller)], ['Técnico', esc(r.tecnico)],
            ['Repuestos utilizados', esc(r.repuestos), true],
            ['Mano de obra', UI.dinero(r.costoManoObra)], ['Repuestos', UI.dinero(r.costoRepuestos)], ['Costo total', '<strong>' + UI.dinero(C.costoMantenimiento(r)) + '</strong>'],
            ['Incidente que atiende', inc ? '<button type="button" class="btn btn-link p-0" data-fc-ver="incidentes|' + esc(inc.id) + '">' + esc(inc.tipo + ', ' + UI.fecha(inc.fechaHora)) + '</button>' : 'Ninguno'],
            ['Observaciones', esc(r.observaciones), true]
          ]) + '<h3 class="detail-h">Adjuntos</h3>' + UI.adjuntosHTML(r.adjuntos);
        }
      },

      programaciones: {
        col: 'programaciones', titulo: 'Mantenimientos programados', singular: 'programación', icono: 'bi-calendar2-check',
        desc: 'Por kilometraje, por fecha o ambos. El punto de partida es el último mantenimiento registrado de esa categoría.',
        registrar: 'Programar mantenimiento',
        filas: function () { return ctx.exp.programaciones; },
        nombreFila: function (r) { return r.categoria; },
        buscar: function (r) { return r.categoria + ' ' + r.descripcion; },
        filtros: [{ id: 'estado', t: 'Estado', opciones: function () { return [['vencido', 'Vencidos'], ['proximo', 'Próximos'], ['al-dia', 'Al día']]; }, fn: function (r, v) { return estProg(r).estado === v; } }],
        orden: [
          { id: 'urg', t: 'Más urgentes', fn: function (a, b) { return urgencia(estProg(a)) - urgencia(estProg(b)); } },
          { id: 'cat', t: 'Categoría', fn: function (a, b) { return a.categoria.localeCompare(b.categoria); } }
        ],
        columnas: [
          { t: 'Mantenimiento', html: function (r) { return '<strong>' + esc(r.categoria) + '</strong>' + demoTag(r) + '<span class="td-sub">' + esc(r.descripcion) + '</span>'; }, csv: function (r) { return r.categoria; } },
          { t: 'Intervalo', html: function (r) { return intervaloTexto(r); }, csv: function (r) { return intervaloTexto(r); } },
          { t: 'Último', html: function (r) { const e = estProg(r); return (e.ultimoKm != null ? UI.km(e.ultimoKm) : '—') + '<span class="td-sub">' + (e.ultimaFecha ? UI.fecha(e.ultimaFecha) : '') + (e.base === 'programacion' ? ', valor base' : '') + '</span>'; }, csv: function (r) { const e = estProg(r); return (e.ultimoKm || '') + ' km ' + (e.ultimaFecha || ''); } },
          { t: 'Próximo', html: function (r) { const e = estProg(r); return (e.proximoKm != null ? UI.km(e.proximoKm) : '') + (e.proximaFecha ? '<span class="td-sub">' + UI.fecha(e.proximaFecha) + '</span>' : ''); }, csv: function (r) { const e = estProg(r); return (e.proximoKm || '') + ' km ' + (e.proximaFecha || ''); } },
          { t: 'Estado', html: function (r) { const e = estProg(r); return badgeProg(e) + '<span class="td-sub">' + restanteTexto(e) + '</span>'; }, csv: function (r) { return estProg(r).nombreEstado; } }
        ],
        campos: function () {
          return [
            { k: 'categoria', t: 'Categoría', tipo: 'select', req: true, opciones: FD.CATEGORIAS_MANTENIMIENTO },
            { k: 'descripcion', t: 'Descripción', req: true, maxLen: 120 },
            { k: 'intervaloKm', t: 'Cada', tipo: 'number', min: 500, sufijo: 'km' },
            { k: 'intervaloDias', t: 'O cada', tipo: 'number', min: 7, sufijo: 'días' },
            { k: 'baseKm', t: 'Kilometraje base', tipo: 'number', min: 0, sufijo: 'km', ayuda: 'Solo se usa si no hay mantenimientos registrados de esta categoría.' },
            { k: 'baseFecha', t: 'Fecha base', tipo: 'date', noFuturo: true }
          ];
        },
        validar: function (d) { if (!d.intervaloKm && !d.intervaloDias) return { intervaloKm: 'Indica el intervalo en km, en días o ambos.' }; },
        guardar: conPlaca('programaciones'),
        detalle: function (r) {
          const e = estProg(r);
          return dl([['Mantenimiento', esc(r.categoria)], ['Descripción', esc(r.descripcion)], ['Intervalo', intervaloTexto(r)],
            ['Último', (e.ultimoKm != null ? UI.km(e.ultimoKm) : '—') + (e.ultimaFecha ? ', ' + UI.fecha(e.ultimaFecha) : '') + (e.base === 'programacion' ? ' (valor base)' : '')],
            ['Próximo', (e.proximoKm != null ? UI.km(e.proximoKm) : '') + (e.proximaFecha ? ' ' + UI.fecha(e.proximaFecha) : '')],
            ['Estado', badgeProg(e) + ' ' + restanteTexto(e)]]);
        }
      },

      /* ---------------- Combustible ---------------- */
      combustible: {
        col: 'combustible', titulo: 'Abastecimientos', singular: 'abastecimiento', icono: 'bi-fuel-pump',
        desc: 'El rendimiento de cada carga se calcula con los km recorridos desde la carga anterior (método de tanque lleno).',
        registrar: 'Registrar abastecimiento',
        filas: function () { return ctx.exp.combustible; },
        nombreFila: function (r) { return 'el abastecimiento del ' + r.fecha; },
        buscar: function (r) { return [r.estacion, r.factura, r.observaciones, nombreConductor(r.conductorId)].join(' '); },
        filtros: [
          { id: 'mes', t: 'Mes', opciones: function () { return meses(ctx.exp.combustible, 'fecha'); }, fn: function (r, v) { return C.mesDe(r.fecha) === v; } },
          { id: 'var', t: 'Variación', todos: 'Todas las cargas', opciones: function () { return [['si', 'Con variación de consumo']]; }, fn: function (r) { return !!(ctx.combPorId[r.id] || {}).anomalia; } }
        ],
        orden: [
          { id: 'f-d', t: 'Más recientes', fn: ordFecha('fecha') }, { id: 'f-a', t: 'Más antiguos', fn: ordFecha('fecha', true) },
          { id: 'r-a', t: 'Menor rendimiento', fn: function (a, b) { return (ctx.combPorId[a.id].rendimiento || 99) - (ctx.combPorId[b.id].rendimiento || 99); } },
          { id: 'v-d', t: 'Mayor valor', fn: function (a, b) { return C.valorCarga(b) - C.valorCarga(a); } }
        ],
        claseFila: function (r) { return (ctx.combPorId[r.id] || {}).anomalia ? 'row-alert' : ''; },
        columnas: [
          { t: 'Fecha', html: function (r) { return UI.fecha(r.fecha) + demoTag(r) + '<span class="td-sub">' + esc(nombreConductor(r.conductorId)) + '</span>'; }, csv: function (r) { return r.fecha; } },
          { t: 'Conductor', csvOnly: true, html: function () { return ''; }, csv: function (r) { return nombreConductor(r.conductorId); } },
          { t: 'Kilometraje', cls: 'num', html: function (r) { const f = ctx.combPorId[r.id]; return UI.km(r.km) + (f && f.kmRecorridos ? '<span class="td-sub">+' + UI.n0(f.kmRecorridos) + ' km</span>' : '<span class="td-sub">Primera carga</span>'); }, csv: function (r) { return r.km; } },
          { t: 'Km recorridos', csvOnly: true, html: function () { return ''; }, csv: function (r) { return (ctx.combPorId[r.id] || {}).kmRecorridos || ''; } },
          { t: 'Galones', cls: 'num', html: function (r) { return UI.dec(r.galones, 1) + '<span class="td-sub">' + UI.dinero(r.precioGalon) + '/gal</span>'; }, csv: function (r) { return String(r.galones).replace('.', ','); } },
          { t: 'Precio por galón', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.precioGalon; } },
          { t: 'Valor total', cls: 'num', html: function (r) { return UI.dinero(C.valorCarga(r)); }, csv: function (r) { return Math.round(C.valorCarga(r)); } },
          { t: 'Rendimiento', cls: 'num', html: function (r) { const f = ctx.combPorId[r.id]; if (!f || f.rendimiento == null) return '<span class="td-muted">—</span>'; return UI.dec(f.rendimiento, 1) + ' km/gal' + (f.anomalia ? '<span class="td-sub fc-var">' + (f.variacion > 0 ? '+' : '') + Math.round(f.variacion * 100) + ' % frente a lo habitual</span>' : f.costoKm ? '<span class="td-sub">' + UI.dinero(f.costoKm) + '/km</span>' : ''); }, csv: function (r) { const f = ctx.combPorId[r.id]; return f && f.rendimiento ? UI.dec(f.rendimiento, 2) : ''; } },
          { t: 'Estación', html: function (r) { return esc(r.estacion) + (r.factura ? '<span class="td-sub">Factura ' + esc(r.factura) + '</span>' : ''); }, csv: function (r) { return r.estacion; } },
          { t: 'Factura', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.factura; } }
        ],
        campos: function (reg) {
          return [
            { k: 'fecha', t: 'Fecha', tipo: 'date', req: true, noFuturo: true },
            { k: 'conductorId', t: 'Conductor', tipo: 'select', req: true, opciones: opcionesConductores(reg && reg.conductorId) },
            { k: 'km', t: 'Kilometraje al abastecer', tipo: 'number', req: true, min: 0, sufijo: 'km', ayuda: ultimoKmTexto() },
            { k: 'galones', t: 'Cantidad', tipo: 'number', req: true, min: 1, max: 400, step: 0.1, sufijo: 'galones' },
            { k: 'precioGalon', t: 'Precio por galón', tipo: 'money', req: true, min: 1000, max: 60000 },
            { k: 'total', t: '', tipo: 'info', info: function (d) { return 'Valor total: <strong>' + UI.dinero((Number(d.galones) || 0) * (Number(d.precioGalon) || 0)) + '</strong>'; } },
            { k: 'estacion', t: 'Estación de servicio', req: true, maxLen: 80 },
            { k: 'combustible', t: 'Tipo de combustible', tipo: 'select', req: true, opciones: FD.COMBUSTIBLES },
            { k: 'factura', t: 'Número de factura', maxLen: 40, autocomplete: false, ayuda: 'Evita registrar dos veces la misma carga.' },
            { k: 'observaciones', t: 'Observaciones', tipo: 'textarea', col: 'col-12', maxLen: 400, rows: 2 },
            { k: 'adjuntos', t: 'Factura o soporte', tipo: 'files' }
          ];
        },
        validar: function (d) {
          const actual = formEditando;
          if (d.factura && ctx.exp.combustible.some(function (c) { return c.factura && c.factura.toLowerCase() === d.factura.toLowerCase() && c.id !== actual; })) {
            return { factura: 'Ya existe un abastecimiento con la factura ' + d.factura + '.' };
          }
        },
        guardar: conPlaca('combustible'),
        detalle: function (r) {
          const f = ctx.combPorId[r.id] || {};
          return dl([
            ['Fecha', UI.fecha(r.fecha)], ['Conductor', esc(nombreConductor(r.conductorId))], ['Kilometraje', UI.km(r.km)],
            ['Km desde la carga anterior', f.kmRecorridos ? UI.km(f.kmRecorridos) : 'Primera carga registrada'],
            ['Galones', UI.dec(r.galones, 1)], ['Precio por galón', UI.dinero(r.precioGalon)], ['Valor total', '<strong>' + UI.dinero(C.valorCarga(r)) + '</strong>'],
            ['Rendimiento', f.rendimiento ? UI.dec(f.rendimiento, 2) + ' km/gal' : '—'], ['Costo por km', f.costoKm ? UI.dinero(f.costoKm) : '—'],
            ['Estación', esc(r.estacion)], ['Combustible', esc(r.combustible)], ['Factura', esc(r.factura)], ['Observaciones', esc(r.observaciones), true]
          ]) + (f.anomalia ? '<div class="notice notice--alert mt-3"><i class="bi bi-fuel-pump" aria-hidden="true"></i><div><p class="notice-title">Variación de consumo</p><p>' + textoAnomalia(f) + '</p></div></div>' : '') +
          '<h3 class="detail-h mt-3">Adjuntos</h3>' + UI.adjuntosHTML(r.adjuntos);
        }
      },

      /* ---------------- Incidentes ---------------- */
      incidentes: {
        col: 'incidentes', titulo: 'Daños, accidentes e incidentes', singular: 'incidente', icono: 'bi-exclamation-octagon',
        registrar: 'Reportar incidente',
        filas: function () { return ctx.exp.incidentes; },
        nombreFila: function (r) { return 'el incidente del ' + String(r.fechaHora).slice(0, 10); },
        buscar: function (r) { return [r.tipo, r.ubicacion, r.descripcion, r.aseguradora, r.reclamacion, r.responsable, r.estado, nombreConductor(r.conductorId)].join(' '); },
        filtros: [
          { id: 'tipo', t: 'Tipo', opciones: function () { return FD.TIPOS_INCIDENTE; }, fn: function (r, v) { return r.tipo === v; } },
          { id: 'estado', t: 'Estado', opciones: function () { return [['abiertos', 'Abiertos']].concat(FD.ESTADOS_INCIDENTE); }, fn: function (r, v) { return v === 'abiertos' ? ['Reparado', 'Cerrado'].indexOf(r.estado) < 0 : r.estado === v; } },
          { id: 'grav', t: 'Gravedad', opciones: function () { return FD.GRAVEDADES; }, fn: function (r, v) { return r.gravedad === v; } }
        ],
        orden: [
          { id: 'f-d', t: 'Más recientes', fn: ordFecha('fechaHora') }, { id: 'f-a', t: 'Más antiguos', fn: ordFecha('fechaHora', true) },
          { id: 'c-d', t: 'Mayor costo', fn: function (a, b) { return (Number(b.costoFinal || b.costoEstimado) || 0) - (Number(a.costoFinal || a.costoEstimado) || 0); } }
        ],
        claseFila: function (r) { return r.gravedad === 'Grave' && ['Reparado', 'Cerrado'].indexOf(r.estado) < 0 ? 'row-alert' : ''; },
        columnas: [
          { t: 'Fecha y hora', html: function (r) { return UI.fechaHora(r.fechaHora) + '<span class="td-sub">' + clip(r.ubicacion, 40) + '</span>'; }, csv: function (r) { return r.fechaHora.replace('T', ' '); } },
          { t: 'Ubicación', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.ubicacion; } },
          { t: 'Tipo', html: function (r) { return '<strong>' + esc(r.tipo) + '</strong>' + demoTag(r) + '<span class="td-sub">' + badgeGravedad(r.gravedad) + '</span>'; }, csv: function (r) { return r.tipo; } },
          { t: 'Gravedad', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.gravedad; } },
          { t: 'Descripción', cls: 'fc-wrap', html: function (r) { return clip(r.descripcion, 90) + '<span class="td-sub">' + esc(nombreConductor(r.conductorId)) + '</span>'; }, csv: function (r) { return r.descripcion; } },
          { t: 'Costo', cls: 'num', html: function (r) { return r.costoFinal !== '' && r.costoFinal != null ? UI.dinero(r.costoFinal) + '<span class="td-sub">Final' + (cubierto(r) ? ', en mantenimiento' : '') + '</span>' : r.costoEstimado ? UI.dinero(r.costoEstimado) + '<span class="td-sub">Estimado</span>' : '<span class="td-muted">—</span>'; }, csv: function (r) { return r.costoFinal || ''; } },
          { t: 'Costo estimado', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.costoEstimado || ''; } },
          { t: 'Estado', html: function (r) { return badgeIncidente(r.estado) + (r.reclamacion ? '<span class="td-sub">Reclamación ' + esc(r.reclamacion) + '</span>' : ''); }, csv: function (r) { return r.estado; } }
        ],
        csvExtra: [['Aseguradora', function (r) { return r.aseguradora; }], ['Reclamación', function (r) { return r.reclamacion; }], ['Responsable', function (r) { return r.responsable; }]],
        campos: function (reg) {
          return [
            { k: 'fechaHora', t: 'Fecha y hora', tipo: 'datetime', req: true, noFuturo: true },
            { k: 'conductorId', t: 'Conductor', tipo: 'select', opciones: opcionesConductores(reg && reg.conductorId), placeholder: 'Sin conductor' },
            { k: 'tipo', t: 'Tipo de incidente', tipo: 'select', req: true, opciones: FD.TIPOS_INCIDENTE },
            { k: 'gravedad', t: 'Nivel de gravedad', tipo: 'select', req: true, opciones: FD.GRAVEDADES },
            { k: 'ubicacion', t: 'Ubicación', req: true, maxLen: 120, col: 'col-12' },
            { k: 'descripcion', t: 'Descripción', tipo: 'textarea', req: true, minLen: 10, maxLen: 800, col: 'col-12' },
            { k: 'costoEstimado', t: 'Costo estimado', tipo: 'money', min: 0 },
            { k: 'costoFinal', t: 'Costo final de reparación', tipo: 'money', min: 0, ayuda: 'Se suma a Costos, salvo que un mantenimiento registre esta reparación.' },
            { k: 'aseguradora', t: 'Aseguradora', maxLen: 80 },
            { k: 'reclamacion', t: 'Número de reclamación', maxLen: 40 },
            { k: 'responsable', t: 'Responsable del seguimiento', req: true, maxLen: 80 },
            { k: 'estado', t: 'Estado de atención', tipo: 'select', req: true, opciones: FD.ESTADOS_INCIDENTE },
            { k: 'adjuntos', t: 'Fotografías del incidente', tipo: 'files', capture: true }
          ];
        },
        valoresNuevo: function () { return { fechaHora: C.ahoraLocal(), estado: 'Reportado', conductorId: ctx.actual ? ctx.actual.asignacion.conductorId : '' }; },
        guardar: conPlaca('incidentes'),
        detalle: function (r) {
          const ms = ctx.exp.mantenimientos.filter(function (m) { return m.incidenteId === r.id; });
          return dl([
            ['Fecha y hora', UI.fechaHora(r.fechaHora)], ['Conductor', esc(nombreConductor(r.conductorId))], ['Tipo', esc(r.tipo)], ['Gravedad', badgeGravedad(r.gravedad)],
            ['Ubicación', esc(r.ubicacion), true], ['Descripción', esc(r.descripcion), true],
            ['Costo estimado', UI.dinero(r.costoEstimado || null)], ['Costo final', UI.dinero(r.costoFinal === '' ? null : r.costoFinal)],
            ['Aseguradora', esc(r.aseguradora)], ['Reclamación', esc(r.reclamacion)], ['Responsable', esc(r.responsable)], ['Estado', badgeIncidente(r.estado)]
          ]) + '<h3 class="detail-h mt-3">Reparación registrada</h3>' +
          (ms.length ? '<ul class="fc-links">' + ms.map(function (m) { return '<li><button type="button" class="btn btn-link p-0" data-fc-ver="mantenimientos|' + esc(m.id) + '">' + UI.fecha(m.fecha) + ', ' + esc(m.categoria) + ', ' + UI.dinero(C.costoMantenimiento(m)) + '</button></li>'; }).join('') + '</ul><p class="fc-note"><i class="bi bi-info-circle" aria-hidden="true"></i>En Costos se cuenta el mantenimiento vinculado, no el costo final del incidente.</p>'
            : '<p class="td-muted">Ningún mantenimiento está vinculado a este incidente.</p>') +
          '<h3 class="detail-h">Fotografías y documentos</h3>' + UI.adjuntosHTML(r.adjuntos);
        }
      },

      /* ---------------- Llantas ---------------- */
      llantas: {
        col: 'llantas', titulo: 'Inventario de llantas', singular: 'llanta', icono: 'bi-record-circle',
        registrar: 'Instalar llanta',
        filas: function () { return ctx.exp.llantas; },
        nombreFila: function (r) { return 'la llanta ' + r.codigo; },
        buscar: function (r) { return [r.codigo, r.marca, r.referencia, r.medida, r.posicion, nombrePosicion(r.posicion)].join(' '); },
        filtros: [
          { id: 'estado', t: 'Estado', inicial: 'activas', todos: 'Activas y retiradas', opciones: function () { return [['activas', 'Instaladas'], ['retiradas', 'Retiradas']]; }, fn: function (r, v) { return v === 'activas' ? !r.retiro : !!r.retiro; } },
          { id: 'nivel', t: 'Labrado', opciones: function () { return [['critico', 'Cambiar'], ['revisar', 'Revisar'], ['bueno', 'Bueno']]; }, fn: function (r, v) { return ctx.llantaVida[r.id].nivel === v; } }
        ],
        orden: [
          { id: 'pos', t: 'Posición', fn: function (a, b) { return ordenPos(a.posicion) - ordenPos(b.posicion); } },
          { id: 'lab', t: 'Menor labrado', fn: function (a, b) { return (ctx.llantaVida[a.id].labrado == null ? 99 : ctx.llantaVida[a.id].labrado) - (ctx.llantaVida[b.id].labrado == null ? 99 : ctx.llantaVida[b.id].labrado); } },
          { id: 'km', t: 'Más km recorridos', fn: function (a, b) { return ctx.llantaVida[b.id].km - ctx.llantaVida[a.id].km; } }
        ],
        claseFila: function (r) { return !r.retiro && ctx.llantaVida[r.id].nivel === 'critico' ? 'row-alert' : ''; },
        columnas: [
          { t: 'Llanta', html: function (r) { return '<strong>' + esc(r.codigo) + '</strong>' + demoTag(r) + '<span class="td-sub">' + esc(r.marca + ' ' + (r.referencia || '')) + ', ' + esc(r.medida) + '</span>'; }, csv: function (r) { return r.codigo; } },
          { t: 'Marca', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.marca + ' ' + (r.referencia || ''); } },
          { t: 'Posición', html: function (r) { return r.retiro ? '<span class="td-muted">Retirada</span><span class="td-sub">Estaba en ' + esc(r.posicion) + '</span>' : '<strong>' + esc(r.posicion) + '</strong><span class="td-sub">' + esc(nombrePosicion(r.posicion)) + '</span>'; }, csv: function (r) { return r.retiro ? 'Retirada' : r.posicion; } },
          { t: 'Labrado', html: function (r) { const v = ctx.llantaVida[r.id]; return (v.labrado != null ? UI.dec(v.labrado, 1) + ' mm ' : '') + badgeLabrado(v.nivel) + (r.presion ? '<span class="td-sub">' + UI.n0(r.presion) + ' psi</span>' : ''); }, csv: function (r) { return ctx.llantaVida[r.id].labrado; } },
          { t: 'Km recorridos', cls: 'num', html: function (r) { const v = ctx.llantaVida[r.id]; return UI.km(v.km) + '<span class="td-sub">' + UI.n0(v.dias) + ' días</span>'; }, csv: function (r) { return ctx.llantaVida[r.id].km; } },
          { t: 'Costo por km', cls: 'num', html: function (r) { const v = ctx.llantaVida[r.id]; return v.costoKm != null ? UI.dinero(v.costoKm) + '<span class="td-sub">de ' + UI.dineroCorto(v.costoTotal) + '</span>' : '<span class="td-muted">—</span>'; }, csv: function (r) { const v = ctx.llantaVida[r.id]; return v.costoKm != null ? Math.round(v.costoKm) : ''; } },
          { t: 'Historial', html: function (r) { const v = ctx.llantaVida[r.id]; return v.rotaciones + (v.rotaciones === 1 ? ' rotación' : ' rotaciones') + '<span class="td-sub">' + v.reparaciones + (v.reparaciones === 1 ? ' reparación' : ' reparaciones') + (r.retiro ? ', retiro: ' + esc(r.retiro.motivo) : '') + '</span>'; }, csv: function (r) { return r.retiro ? 'Retirada ' + r.retiro.fecha + ': ' + r.retiro.motivo : 'Instalada'; } }
        ],
        acciones: function (r) {
          return r.retiro ? '' : '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-accion="evento-llanta|' + esc(r.id) + '"><i class="bi bi-arrow-left-right" aria-hidden="true"></i><span class="d-none d-xl-inline">Evento</span><span class="visually-hidden"> de la llanta ' + esc(r.codigo) + '</span></button>' +
            '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-accion="retirar-llanta|' + esc(r.id) + '"><i class="bi bi-box-arrow-down" aria-hidden="true"></i><span class="d-none d-xl-inline">Retirar</span><span class="visually-hidden"> la llanta ' + esc(r.codigo) + '</span></button>';
        },
        campos: function (reg) {
          const pos = ctx.posiciones.map(function (p) {
            const oc = S.posicionOcupada(st.placa, p.codigo, reg && reg.id);
            return [p.codigo, p.codigo + ', ' + p.nombre + (oc ? ' (ocupada por ' + oc.codigo + ')' : '')];
          });
          return [
            { k: 'codigo', t: 'Número o identificación', req: true, maxLen: 30, autocomplete: false },
            { k: 'posicion', t: 'Posición en el vehículo', tipo: 'select', req: true, opciones: pos, si: function () { return !(reg && reg.retiro); } },
            { k: 'marca', t: 'Marca', req: true, maxLen: 40 },
            { k: 'referencia', t: 'Referencia', maxLen: 40 },
            { k: 'medida', t: 'Medida', req: true, maxLen: 30, placeholder: '11 R22.5' },
            { k: 'costo', t: 'Costo de adquisición', tipo: 'money', req: true, min: 0, ayuda: 'Se suma a Costos en la categoría Llantas.' },
            { k: 'fechaInstalacion', t: 'Fecha de instalación', tipo: 'date', req: true, noFuturo: true },
            { k: 'kmInstalacion', t: 'Kilometraje de instalación', tipo: 'number', req: true, min: 0, sufijo: 'km', ayuda: ultimoKmTexto() },
            { k: 'presion', t: 'Presión registrada', tipo: 'number', min: 0, max: 200, sufijo: 'psi' },
            { k: 'labrado', t: 'Profundidad del labrado', tipo: 'number', min: 0, max: 30, step: 0.1, sufijo: 'mm' },
            { k: 'observaciones', t: 'Observaciones', tipo: 'textarea', col: 'col-12', maxLen: 400, rows: 2 }
          ];
        },
        valoresNuevo: function (extra) { return Object.assign({ fechaInstalacion: C.hoyISO(), kmInstalacion: ctx.f.km }, extra || {}); },
        validar: function (d) {
          const err = {};
          const id = formEditando;
          if (ctx.exp.llantas.some(function (l) { return l.codigo.toLowerCase() === d.codigo.toLowerCase() && l.id !== id; })) err.codigo = 'Ya hay una llanta con la identificación ' + d.codigo + ' en este vehículo.';
          if (d.posicion) {
            const oc = S.posicionOcupada(st.placa, d.posicion, id);
            if (oc) err.posicion = 'La posición ' + d.posicion + ' ya tiene la llanta ' + oc.codigo + '. Retírala o rótala primero.';
          }
          return err;
        },
        guardar: function (d, reg) {
          const datos = Object.assign({}, d, { placa: st.placa });
          if (reg && reg.retiro) delete datos.posicion;
          if (!reg) datos.eventos = [];
          return S.guardar('llantas', datos, reg && reg.id);
        },
        detalle: function (r) {
          const v = ctx.llantaVida[r.id];
          return dl([
            ['Identificación', esc(r.codigo) + demoTag(r)], ['Marca y referencia', esc(r.marca + ' ' + (r.referencia || ''))], ['Medida', esc(r.medida)],
            ['Posición', r.retiro ? 'Retirada (estaba en ' + esc(r.posicion) + ')' : esc(r.posicion + ', ' + nombrePosicion(r.posicion))],
            ['Instalación', UI.fecha(r.fechaInstalacion) + ', ' + UI.km(r.kmInstalacion)], ['Presión', r.presion ? UI.n0(r.presion) + ' psi' : '—'],
            ['Labrado', (v.labrado != null ? UI.dec(v.labrado, 1) + ' mm ' : '') + badgeLabrado(v.nivel)],
            ['Km recorridos', UI.km(v.km)], ['Vida útil registrada', UI.n0(v.dias) + ' días'], ['Costo de adquisición', UI.dinero(r.costo)],
            ['Reparaciones', UI.dinero(v.costoReparaciones)], ['Costo por km', v.costoKm != null ? UI.dinero(v.costoKm) : '—'],
            r.retiro ? ['Retiro', UI.fecha(r.retiro.fecha) + ', ' + UI.km(r.retiro.km) + '. Motivo: ' + esc(r.retiro.motivo), true] : null,
            ['Observaciones', esc(r.observaciones), true]
          ]) + '<h3 class="detail-h mt-3">Rotaciones, reparaciones y mediciones</h3>' +
          ((r.eventos || []).length ? '<div class="table-responsive"><table class="table table-sm align-middle fc-table-sm"><thead><tr><th>Fecha</th><th>Evento</th><th>Detalle</th><th class="num">Costo</th><th></th></tr></thead><tbody>' +
            r.eventos.slice().sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); }).map(function (e) {
              return '<tr><td>' + UI.fecha(e.fecha) + '<span class="td-sub">' + UI.km(e.km) + '</span></td><td>' + esc(e.tipo) + '</td><td>' + esc(e.detalle) +
                (e.labrado != null && e.labrado !== '' ? '<span class="td-sub">Labrado ' + UI.dec(e.labrado, 1) + ' mm' + (e.presion ? ', ' + e.presion + ' psi' : '') + '</span>' : '') + '</td>' +
                '<td class="num">' + (e.costo ? UI.dinero(e.costo) : '—') + '</td>' +
                '<td class="text-end">' + (r.retiro ? '' : '<button type="button" class="btn btn-sm btn-outline-danger" data-fc-accion="borrar-evento|' + esc(r.id) + '|' + esc(e.id) + '"><i class="bi bi-trash" aria-hidden="true"></i><span class="visually-hidden">Eliminar evento</span></button>') + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<p class="td-muted">Sin eventos registrados.</p>');
        },
        accionesDetalle: function (r) { return r.retiro ? '' : '<button type="button" class="btn btn-outline-navy" data-fc-accion="evento-llanta|' + esc(r.id) + '"><i class="bi bi-arrow-left-right" aria-hidden="true"></i>Registrar evento</button><button type="button" class="btn btn-outline-navy" data-fc-accion="retirar-llanta|' + esc(r.id) + '"><i class="bi bi-box-arrow-down" aria-hidden="true"></i>Retirar</button>'; }
      },

      /* ---------------- Conductores (registro general) ---------------- */
      conductores: {
        col: 'conductores', titulo: 'Registro de conductores', singular: 'conductor', icono: 'bi-person-badge',
        desc: 'Registro único para toda la flota. Un conductor se relaciona con los vehículos mediante asignaciones.',
        registrar: 'Registrar conductor',
        filas: function () { return ctx.conductores; },
        nombreFila: function (r) { return r.nombre; },
        buscar: function (r) { return [r.nombre, r.identificacion, r.telefono, r.licencia, r.categoria].join(' '); },
        filtros: [
          { id: 'estado', t: 'Estado', opciones: function () { return FD.ESTADOS_CONDUCTOR; }, fn: function (r, v) { return r.estado === v; } },
          { id: 'lic', t: 'Licencia', opciones: function () { return [['vencido', 'Vencida'], ['proximo', 'Vence en 30 días o menos'], ['vigente', 'Vigente'], ['sin-fecha', 'Sin dato']]; }, fn: function (r, v) { const e = estadoLicencia(r); return v === 'vencido' ? (e.clave === 'vencido' || e.clave === 'hoy') : e.clave === v; } }
        ],
        orden: [
          { id: 'nom', t: 'Nombre', fn: function (a, b) { return a.nombre.localeCompare(b.nombre); } },
          { id: 'lic', t: 'Licencia vence primero', fn: function (a, b) { return String(a.vencimientoLicencia || '9999').localeCompare(String(b.vencimientoLicencia || '9999')); } }
        ],
        columnas: [
          { t: 'Nombre', html: function (r) { return '<strong>' + esc(r.nombre) + '</strong>' + demoTag(r) + (r.incompleto ? ' <span class="fc-st fc-st--warn">Datos incompletos</span>' : '') + '<span class="td-sub">' + esc(r.identificacion || 'Sin identificación') + '</span>'; }, csv: function (r) { return r.nombre; } },
          { t: 'Identificación', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.identificacion; } },
          { t: 'Teléfono', html: function (r) { return r.telefono ? '<a href="tel:' + esc(r.telefono.replace(/\s/g, '')) + '">' + esc(r.telefono) + '</a>' : '—'; }, csv: function (r) { return r.telefono; } },
          { t: 'Licencia', html: function (r) { return esc(r.licencia || '—') + '<span class="td-sub">Categoría ' + esc(r.categoria || '—') + '</span>'; }, csv: function (r) { return r.licencia + ' ' + r.categoria; } },
          { t: 'Vence', html: function (r) { const e = estadoLicencia(r); return r.vencimientoLicencia ? UI.fecha(r.vencimientoLicencia) + '<span class="td-sub">' + badgeDoc(e).replace(/<span class="td-sub">.*<\/span>/, '') + '</span>' : '<span class="td-muted">—</span>'; }, csv: function (r) { return r.vencimientoLicencia; } },
          { t: 'Estado', html: function (r) { return badge(r.estado, r.estado === 'Activo' ? 'ok' : r.estado === 'Suspendido' ? 'bad' : 'muted'); }, csv: function (r) { return r.estado; } },
          { t: 'Vehículo actual', html: function (r) { const a = S.todos('asignaciones').find(function (x) { return x.conductorId === r.id && !x.hasta; }); return a ? '<button type="button" class="plate-btn" data-fc-accion="abrir-exp|' + esc(a.placa) + '|conductores"><span class="plate plate--sm">' + esc(a.placa) + '</span></button>' : '<span class="td-muted">Sin asignar</span>'; }, csv: function (r) { const a = S.todos('asignaciones').find(function (x) { return x.conductorId === r.id && !x.hasta; }); return a ? a.placa : ''; } }
        ],
        campos: function () {
          return [
            { k: 'nombre', t: 'Nombre completo', req: true, minLen: 5, maxLen: 70 },
            { k: 'identificacion', t: 'Identificación', req: true, maxLen: 25, placeholder: 'CC 80.000.000' },
            { k: 'telefono', t: 'Teléfono', req: true, maxLen: 20, tipo: 'tel' },
            { k: 'licencia', t: 'Número de licencia', req: true, maxLen: 25 },
            { k: 'categoria', t: 'Categoría de licencia', tipo: 'select', req: true, opciones: FD.CATEGORIAS_LICENCIA, ayuda: 'Tractocamiones y articulados requieren C3.' },
            { k: 'vencimientoLicencia', t: 'Vencimiento de la licencia', tipo: 'date', req: true },
            { k: 'estado', t: 'Estado', tipo: 'select', req: true, opciones: FD.ESTADOS_CONDUCTOR }
          ];
        },
        valoresNuevo: function () { return { estado: 'Activo' }; },
        validar: function (d) {
          const id = formEditando;
          const err = {};
          if (ctx.conductores.some(function (c) { return c.id !== id && c.identificacion && c.identificacion.replace(/\D/g, '') === d.identificacion.replace(/\D/g, ''); })) err.identificacion = 'Ya existe un conductor con esa identificación.';
          if (ctx.conductores.some(function (c) { return c.id !== id && c.nombre.toLowerCase() === d.nombre.toLowerCase(); })) err.nombre = 'Ya existe un conductor con ese nombre.';
          return err;
        },
        guardar: function (d, reg) {
          const res = S.guardar('conductores', Object.assign({}, d, { incompleto: false }), reg && reg.id);
          // Si cambió el nombre, actualizar el vehículo asignado (compatibilidad con el panel).
          if (reg && reg.nombre !== d.nombre) {
            S.todos('asignaciones').filter(function (a) { return a.conductorId === reg.id && !a.hasta; }).forEach(function (a) {
              const v = Core.getVehiculo(a.placa);
              if (v) Core.guardarVehiculo(Object.assign({}, v, { conductor: d.nombre }), v.placa);
            });
          }
          return res;
        },
        detalle: function (r) {
          const e = estadoLicencia(r);
          const hist = S.todos('asignaciones').filter(function (a) { return a.conductorId === r.id; }).sort(ordFecha('desde'));
          return dl([['Nombre', esc(r.nombre) + demoTag(r)], ['Identificación', esc(r.identificacion)], ['Teléfono', esc(r.telefono)],
            ['Licencia', esc(r.licencia) + ', categoría ' + esc(r.categoria)], ['Vencimiento', r.vencimientoLicencia ? UI.fecha(r.vencimientoLicencia) + ' ' + badgeDoc(e) : '—'], ['Estado', esc(r.estado)]]) +
            '<h3 class="detail-h mt-3">Vehículos asignados</h3>' +
            (hist.length ? '<ul class="fc-links">' + hist.map(function (a) { return '<li><span class="plate plate--sm">' + esc(a.placa) + '</span> ' + UI.fecha(a.desde) + ' a ' + (a.hasta ? UI.fecha(a.hasta) : 'hoy') + '</li>'; }).join('') + '</ul>' : '<p class="td-muted">Sin asignaciones.</p>');
        }
      },

      asignaciones: {
        col: 'asignaciones', titulo: 'Historial de conductores de este vehículo', singular: 'asignación', icono: 'bi-clock-history',
        filas: function () { return ctx.exp.asignaciones; },
        editable: false, eliminable: false,
        nombreFila: function (r) { return 'la asignación de ' + r.nombre; },
        buscar: function (r) { return nombreConductor(r.conductorId) + ' ' + r.nombre; },
        orden: [{ id: 'f-d', t: 'Más recientes', fn: ordFecha('desde') }, { id: 'f-a', t: 'Más antiguas', fn: ordFecha('desde', true) }],
        columnas: [
          { t: 'Conductor', html: function (r) { return '<strong>' + esc(ctx.cPorId[r.conductorId] ? ctx.cPorId[r.conductorId].nombre : r.nombre) + '</strong>' + (r.hasta ? '' : ' ' + badge('Actual', 'ok')); }, csv: function (r) { return r.nombre; } },
          { t: 'Desde', html: function (r) { return UI.fecha(r.desde); }, csv: function (r) { return r.desde; } },
          { t: 'Hasta', html: function (r) { return r.hasta ? UI.fecha(r.hasta) : '<span class="td-muted">Vigente</span>'; }, csv: function (r) { return r.hasta; } },
          { t: 'Tiempo con el vehículo', html: function (r) { const d = C.diasEntre(r.desde, r.hasta || C.hoyISO()); return UI.n0(d) + (d === 1 ? ' día' : ' días'); }, csv: function (r) { return C.diasEntre(r.desde, r.hasta || C.hoyISO()); } }
        ],
        detalle: function (r) {
          return dl([['Conductor', esc(r.nombre)], ['Vehículo', '<span class="plate plate--sm">' + esc(r.placa) + '</span>'], ['Desde', UI.fecha(r.desde)], ['Hasta', r.hasta ? UI.fecha(r.hasta) : 'Vigente']]);
        }
      },

      /* ---------------- Inspecciones ---------------- */
      inspecciones: {
        col: 'inspecciones', titulo: 'Historial de inspecciones', singular: 'inspección', icono: 'bi-ui-checks',
        registrar: 'Nueva inspección', botonGuardar: 'Guardar inspección',
        filas: function () { return ctx.exp.inspecciones; },
        nombreFila: function (r) { return 'la inspección del ' + String(r.fechaHora).slice(0, 10); },
        buscar: function (r) { return [r.observaciones, r.resultadoNombre, nombreConductor(r.conductorId)].join(' '); },
        filtros: [{ id: 'res', t: 'Resultado', opciones: function () { return [['apto', 'Apto'], ['observaciones', 'Con observaciones'], ['no-apto', 'No apto']]; }, fn: function (r, v) { return r.resultado === v; } }],
        orden: [{ id: 'f-d', t: 'Más recientes', fn: ordFecha('fechaHora') }, { id: 'f-a', t: 'Más antiguas', fn: ordFecha('fechaHora', true) }],
        claseFila: function (r) { return r.resultado === 'no-apto' ? 'row-alert' : ''; },
        columnas: [
          { t: 'Fecha y hora', html: function (r) { return UI.fechaHora(r.fechaHora) + demoTag(r) + '<span class="td-sub">' + UI.km(r.km) + '</span>'; }, csv: function (r) { return String(r.fechaHora).replace('T', ' '); } },
          { t: 'Resultado', html: function (r) { return badgeInspeccion(r.resultado); }, csv: function (r) { return r.resultadoNombre; } },
          { t: 'Requiere atención', cls: 'fc-wrap', html: function (r) { const a = puntosAtencion(r); return a.length ? a.map(function (it) { return esc(it.nombre) + (it.critico ? ' <span class="fc-crit">Crítico</span>' : ''); }).join(', ') : '<span class="td-muted">Nada</span>'; }, csv: function (r) { return puntosAtencion(r).map(function (it) { return it.nombre; }).join(', '); } },
          { t: 'Conductor', html: function (r) { return esc(nombreConductor(r.conductorId)) + (r.confirmacion && r.confirmacion.nombre ? '<span class="td-sub"><i class="bi bi-pen" aria-hidden="true"></i> Confirmó ' + esc(r.confirmacion.nombre) + '</span>' : ''); }, csv: function (r) { return nombreConductor(r.conductorId); } },
          { t: 'Km', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.km; } },
          { t: 'Observaciones', csvOnly: true, html: function () { return ''; }, csv: function (r) { return r.observaciones; } }
        ],
        campos: function (reg) {
          return [
            { k: 'fechaHora', t: 'Fecha y hora', tipo: 'datetime', req: true, noFuturo: true },
            { k: 'km', t: 'Kilometraje', tipo: 'number', req: true, min: 0, sufijo: 'km', ayuda: ultimoKmTexto() },
            { k: 'conductorId', t: 'Conductor responsable', tipo: 'select', req: true, opciones: opcionesConductores(reg && reg.conductorId), col: 'col-12' },
            { k: 'respuestas', t: 'Lista de chequeo', tipo: 'checklist', items: FD.CHECKLIST },
            { k: 'observaciones', t: 'Observaciones', tipo: 'textarea', col: 'col-12', maxLen: 600, rows: 2, ayuda: 'Obligatorias si algún punto requiere atención.' },
            { k: 'adjuntos', t: 'Fotografías', tipo: 'files', capture: true, accept: 'image/jpeg,image/png,image/webp,application/pdf' },
            { k: 'firma', t: 'Nombre de quien confirma (firma)', req: true, minLen: 5, maxLen: 70, col: 'col-12' },
            { k: 'confirmado', t: 'Confirmo que realicé esta inspección antes de iniciar la operación y que la información es verdadera.', tipo: 'checkbox', req: true, msgReq: 'Marca la confirmación del conductor.' }
          ];
        },
        valoresNuevo: function () {
          const a = ctx.actual;
          return { fechaHora: C.ahoraLocal(), km: ctx.f.km, conductorId: a ? a.asignacion.conductorId : '', firma: a && a.conductor ? a.conductor.nombre : '' };
        },
        valoresEditar: function (r) { return Object.assign({}, r, { firma: r.confirmacion ? r.confirmacion.nombre : '', confirmado: !!(r.confirmacion && r.confirmacion.nombre) }); },
        validar: function (d) {
          const ev = C.evaluarInspeccion(d.respuestas, FD.CHECKLIST);
          if (ev.atencion.length && String(d.observaciones || '').length < 10) return { observaciones: 'Describe qué se encontró en los puntos que requieren atención.' };
        },
        guardar: function (d, reg) {
          const ev = C.evaluarInspeccion(d.respuestas, FD.CHECKLIST);
          const datos = Object.assign({}, d, {
            placa: st.placa, resultado: ev.resultado, resultadoNombre: ev.nombre,
            confirmacion: { nombre: d.firma, fechaHora: reg && reg.confirmacion ? reg.confirmacion.fechaHora : C.ahoraLocal() }
          });
          delete datos.firma; delete datos.confirmado;
          return S.guardar('inspecciones', datos, reg && reg.id);
        },
        detalle: function (r) {
          const a = puntosAtencion(r);
          return (r.resultado === 'no-apto' ? avisoNoApto(r) : '') +
            dl([['Fecha y hora', UI.fechaHora(r.fechaHora)], ['Kilometraje', UI.km(r.km)], ['Conductor', esc(nombreConductor(r.conductorId))], ['Resultado', badgeInspeccion(r.resultado)],
              ['Confirmación', r.confirmacion && r.confirmacion.nombre ? '<i class="bi bi-pen" aria-hidden="true"></i> ' + esc(r.confirmacion.nombre) + ', ' + UI.fechaHora(r.confirmacion.fechaHora) : 'Sin confirmar'],
              ['Puntos con atención', a.length ? a.map(function (it) { return esc(it.nombre); }).join(', ') : 'Ninguno'], ['Observaciones', esc(r.observaciones), true]]) +
            '<h3 class="detail-h mt-3">Lista de chequeo</h3><ul class="fc-checkview">' + FD.CHECKLIST.map(function (it) {
              const v = (r.respuestas || {})[it.clave];
              return '<li class="is-' + v + '"><span>' + esc(it.nombre) + (it.critico ? ' <span class="fc-crit">Crítico</span>' : '') + '</span><strong>' + esc(FD.RESPUESTAS_CHECKLIST[v] || '—') + '</strong></li>';
            }).join('') + '</ul><h3 class="detail-h">Fotografías</h3>' + UI.adjuntosHTML(r.adjuntos);
        }
      },

      /* ---------------- Otros gastos ---------------- */
      gastos: {
        col: 'gastos', titulo: 'Peajes y otros gastos operativos', singular: 'gasto', icono: 'bi-receipt',
        desc: 'Combustible, mantenimiento, llantas, seguros y documentos se suman solos desde su módulo. Aquí registra solo lo que no está en otro módulo.',
        registrar: 'Registrar gasto',
        filas: function () { return ctx.exp.gastos; },
        nombreFila: function (r) { return 'el gasto del ' + r.fecha; },
        buscar: function (r) { return [r.categoria, r.descripcion, r.factura].join(' '); },
        filtros: [{ id: 'cat', t: 'Categoría', opciones: function () { return FD.CATEGORIAS_GASTO; }, fn: function (r, v) { return r.categoria === v; } }],
        orden: [{ id: 'f-d', t: 'Más recientes', fn: ordFecha('fecha') }, { id: 'v-d', t: 'Mayor valor', fn: function (a, b) { return b.valor - a.valor; } }],
        columnas: [
          { t: 'Fecha', html: function (r) { return UI.fecha(r.fecha) + demoTag(r); }, csv: function (r) { return r.fecha; } },
          { t: 'Categoría', html: function (r) { return '<span class="sw" style="background:' + COLOR_CAT[r.categoria] + '"></span>' + esc(r.categoria); }, csv: function (r) { return r.categoria; } },
          { t: 'Descripción', cls: 'fc-wrap', html: function (r) { return esc(r.descripcion) + (r.factura ? '<span class="td-sub">Factura ' + esc(r.factura) + '</span>' : ''); }, csv: function (r) { return r.descripcion; } },
          { t: 'Valor', cls: 'num', html: function (r) { return UI.dinero(r.valor); }, csv: function (r) { return r.valor; } }
        ],
        campos: function () {
          return [
            { k: 'fecha', t: 'Fecha', tipo: 'date', req: true, noFuturo: true },
            { k: 'categoria', t: 'Categoría', tipo: 'select', req: true, opciones: FD.CATEGORIAS_GASTO },
            { k: 'descripcion', t: 'Descripción', req: true, minLen: 5, maxLen: 120, col: 'col-12' },
            { k: 'valor', t: 'Valor', tipo: 'money', req: true, min: 1 },
            { k: 'factura', t: 'Factura o recibo', maxLen: 40 },
            { k: 'adjuntos', t: 'Soporte', tipo: 'files' }
          ];
        },
        guardar: conPlaca('gastos'),
        detalle: function (r) { return dl([['Fecha', UI.fecha(r.fecha)], ['Categoría', esc(r.categoria)], ['Descripción', esc(r.descripcion), true], ['Valor', UI.dinero(r.valor)], ['Factura', esc(r.factura)]]) + '<h3 class="detail-h mt-3">Soporte</h3>' + UI.adjuntosHTML(r.adjuntos); }
      },

      /* ---------------- Costos consolidados (solo lectura) ---------------- */
      costos: {
        titulo: 'Gastos consolidados', icono: 'bi-cash-stack', editable: false, eliminable: false,
        desc: 'Cada valor viene de un solo módulo. Para corregirlo, edita el registro de origen.',
        filas: function () { return ctx.costosItems; },
        idDe: function (r) { return r.modulo + ':' + r.refId; },
        nombreFila: function (r) { return r.descripcion; },
        buscar: function (r) { return r.categoria + ' ' + r.descripcion; },
        filtros: [
          { id: 'cat', t: 'Categoría', opciones: function () { return C.CATEGORIAS_COSTO; }, fn: function (r, v) { return r.categoria === v; } },
          { id: 'mes', t: 'Mes', opciones: function () { return meses(ctx.costosItems, 'fecha'); }, fn: function (r, v) { return C.mesDe(r.fecha) === v; } }
        ],
        orden: [{ id: 'f-d', t: 'Más recientes', fn: ordFecha('fecha') }, { id: 'v-d', t: 'Mayor valor', fn: function (a, b) { return b.valor - a.valor; } }],
        columnas: [
          { t: 'Fecha', html: function (r) { return UI.fecha(r.fecha); }, csv: function (r) { return r.fecha; } },
          { t: 'Categoría', html: function (r) { return '<span class="sw" style="background:' + COLOR_CAT[r.categoria] + '"></span>' + esc(r.categoria); }, csv: function (r) { return r.categoria; } },
          { t: 'Origen', html: function (r) { return esc(ORIGEN[r.modulo][1]); }, csv: function (r) { return ORIGEN[r.modulo][1]; } },
          { t: 'Descripción', cls: 'fc-wrap', html: function (r) { return clip(r.descripcion, 80); }, csv: function (r) { return r.descripcion; } },
          { t: 'Valor', cls: 'num', html: function (r) { return UI.dinero(r.valor); }, csv: function (r) { return Math.round(r.valor); } }
        ]
      }
    };
    const c = K[key];
    if (c) c.key = key;
    return c;
  }
  const ORIGEN = {
    combustible: ['combustible', 'Combustible'], mantenimiento: ['mantenimientos', 'Mantenimiento'], incidente: ['incidentes', 'Incidentes'],
    llanta: ['llantas', 'Llantas'], documento: ['documentos', 'Documentos'], gasto: ['gastos', 'Otros gastos']
  };

  /* ---------- Ayudas de mantenimiento, llantas e inspección ---------- */
  function estProg(p) { const x = ctx.progs.find(function (y) { return y.p.id === p.id; }); return x ? x.e : C.estadoProgramacion(p, ctx.exp.mantenimientos, ctx.f.km); }
  function urgencia(e) {
    const r = { vencido: 0, proximo: 1, 'al-dia': 2 }[e.estado] * 1e7;
    return r + Math.min(e.kmRestantes == null ? 1e6 : e.kmRestantes, e.diasRestantes == null ? 1e6 : e.diasRestantes * 200);
  }
  function intervaloTexto(p) {
    const a = [];
    if (Number(p.intervaloKm)) a.push('cada ' + UI.km(p.intervaloKm));
    if (Number(p.intervaloDias)) a.push((a.length ? 'o ' : 'cada ') + UI.n0(p.intervaloDias) + ' días');
    return a.join(' ') || '—';
  }
  function restanteTexto(e) {
    const a = [];
    if (e.kmRestantes != null) a.push(e.kmRestantes > 0 ? 'faltan ' + UI.km(e.kmRestantes) : 'pasado por ' + UI.km(-e.kmRestantes));
    if (e.diasRestantes != null) a.push(e.diasRestantes > 0 ? diasTexto(e.diasRestantes) : 'fecha cumplida');
    return a.join(', ');
  }
  function cubierto(inc) { return ctx.exp.mantenimientos.some(function (m) { return m.incidenteId === inc.id; }); }
  function nombrePosicion(cod) { const p = ctx.posiciones.find(function (x) { return x.codigo === cod; }); return p ? p.nombre : cod; }
  function ordenPos(cod) { const i = ctx.posiciones.findIndex(function (x) { return x.codigo === cod; }); return i < 0 ? 99 : i; }
  function puntosAtencion(r) { return FD.CHECKLIST.filter(function (it) { return (r.respuestas || {})[it.clave] === 'atencion'; }); }
  function textoAnomalia(f) {
    return 'Esta carga rindió ' + UI.dec(f.rendimiento, 1) + ' km/gal, ' + Math.abs(Math.round(f.variacion * 100)) + ' % ' + (f.variacion < 0 ? 'menos' : 'más') +
      ' que lo habitual para este vehículo (' + UI.dec(f.anomalia.referencia, 1) + ' km/gal). Puede deberse a la ruta, el peso de la carga, el clima, el tráfico, un tanqueo incompleto o un error de registro. Si se repite, conviene una revisión mecánica.';
  }
  function avisoNoApto(r) {
    const v = ctx.v;
    return '<div class="notice notice--alert mb-3"><i class="bi bi-sign-stop" aria-hidden="true"></i><div><p class="notice-title">Vehículo no apto para operar</p>' +
      '<p>Se encontraron fallas en puntos críticos: ' + esc(puntosAtencion(r).filter(function (it) { return it.critico; }).map(function (it) { return it.nombre.toLowerCase(); }).join(', ')) + '. El vehículo debe ser revisado antes de continuar su operación.</p>' +
      (v && v.estado !== 'En mantenimiento' && v.estado !== 'Fuera de servicio' ? '<button type="button" class="btn btn-sm btn-navy mt-2" data-fc-accion="pasar-mantenimiento"><i class="bi bi-wrench-adjustable" aria-hidden="true"></i>Pasar el vehículo a mantenimiento</button>' : '<p class="mt-1 mb-0"><strong>Estado actual:</strong> ' + esc(v ? v.estado : '') + '.</p>') +
      '</div></div>';
  }

  /* ============================================================
     Formularios: registrar, editar, ver y eliminar
     ============================================================ */
  let formEditando = null;
  function registro(key, id) {
    const c = cfg(key);
    if (key === 'costos') return ctx.costosItems.find(function (x) { return x.modulo + ':' + x.refId === id; });
    return c.filas().find(function (r) { return r.id === id; }) || null;
  }

  function abrirRegistro(key, id, extra) {
    const c = cfg(key);
    const reg = id ? registro(key, id) : null;
    if (id && !reg) { UI.toast('El registro ya no existe.', 'error'); return; }
    formEditando = reg ? reg.id : null;
    const valores = reg ? (c.valoresEditar ? c.valoresEditar(reg) : reg) : Object.assign({ fecha: C.hoyISO(), km: ctx.f.km, combustible: ctx.f.combustible, conductorId: ctx.actual ? ctx.actual.asignacion.conductorId : '' }, c.valoresNuevo ? c.valoresNuevo(extra) : {});
    UI.abrirForm({
      titulo: (reg ? 'Editar ' : (c.registrar ? '' : 'Registrar ')) + (reg ? c.singular : c.registrar) + (c.col === 'conductores' ? '' : ', ' + st.placa),
      boton: reg ? 'Guardar cambios' : (c.botonGuardar || c.registrar || 'Guardar'),
      campos: c.campos(reg),
      valores: valores,
      validar: c.validar,
      intro: c.col === 'inspecciones' ? '<p class="fc-intro"><i class="bi bi-phone" aria-hidden="true"></i>Pensado para diligenciarse desde el celular, junto al vehículo, antes de salir a ruta.</p>' : '',
      guardar: function (d) { return c.guardar(d, reg); },
      exito: function (res) {
        UI.toast((reg ? 'Cambios guardados: ' : 'Registrado: ') + c.singular + '.', 'ok');
        formEditando = null;
        if (key === 'inspecciones' && res && res.resultado === 'no-apto') {
          setTimeout(function () { verDetalle('inspecciones', res.id); }, 50);
        }
      }
    });
  }

  function verDetalle(key, id) {
    if (key === 'costos') {
      const it = registro('costos', id);
      if (it) verDetalle(ORIGEN[it.modulo][0], it.refId);
      return;
    }
    const c = cfg(key);
    const r = registro(key, id);
    if (!r) { UI.toast('El registro ya no existe.', 'error'); return; }
    $('t-fc-detalle').textContent = c.singular.charAt(0).toUpperCase() + c.singular.slice(1) + (c.col === 'conductores' ? '' : ', ' + st.placa);
    $('fc-detalle-cuerpo').innerHTML = c.detalle(r);
    $('fc-detalle-acciones').innerHTML = (c.accionesDetalle ? c.accionesDetalle(r) : '') +
      (c.eliminable === false ? '' : '<button type="button" class="btn btn-outline-danger" data-fc-eliminar="' + key + '|' + esc(r.id) + '"><i class="bi bi-trash" aria-hidden="true"></i>Eliminar</button>') +
      (c.editable === false ? '' : '<button type="button" class="btn btn-navy" data-fc-editar="' + key + '|' + esc(r.id) + '"><i class="bi bi-pencil" aria-hidden="true"></i>Editar</button>');
    UI.cargarMiniaturas($('fc-detalle-cuerpo'));
    UI.mostrarModal('modal-fc-detalle');
  }

  function eliminar(key, id) {
    const c = cfg(key);
    const r = registro(key, id);
    if (!r) return;
    const extra = key === 'documentos' && (r.renovadoPor || r.renuevaA) ? ' La cadena de renovaciones se conserva sin este documento.'
      : key === 'incidentes' && cubierto(r) ? ' Los mantenimientos vinculados quedarán sin incidente.'
      : key === 'llantas' ? ' También se borra su historial de rotaciones y reparaciones.' : '';
    UI.confirmar('Eliminar ' + c.singular, '¿Eliminar ' + esc(c.nombreFila ? c.nombreFila(r) : 'este registro') + '?' + extra + ' Esta acción no se puede deshacer.', 'Eliminar', function () {
      S.eliminar(c.col, id);
      UI.toast('Eliminado: ' + c.singular + '.', 'ok');
    });
  }

  /* ---------- Formularios especiales ---------- */
  function renovarDocumento(id) {
    const ant = registro('documentos', id);
    if (!ant) return;
    const c = cfg('documentos');
    formEditando = null;
    const base = ant.vencimiento && ant.vencimiento > C.hoyISO() ? ant.vencimiento : C.hoyISO();
    UI.abrirForm({
      titulo: 'Renovar ' + C.nombreDocumento(ant) + ', ' + st.placa,
      intro: '<p class="fc-intro"><i class="bi bi-arrow-repeat" aria-hidden="true"></i>El documento actual (' + esc(ant.numero) + ', vence ' + UI.fecha(ant.vencimiento) + ') queda en el historial de renovaciones.</p>',
      boton: 'Guardar renovación',
      campos: c.campos(),
      valores: { tipo: ant.tipo, nombre: ant.nombre, entidad: ant.entidad, expedicion: C.hoyISO(), vencimiento: C.sumarDias(base, 365), valor: '' },
      validar: c.validar,
      guardar: function (d) { if (d.tipo !== ant.tipo) { const e = new Error('Una renovación debe ser del mismo tipo de documento.'); e.campo = 'tipo'; throw e; } return S.renovarDocumento(id, d); },
      exito: function () { UI.toast(C.nombreDocumento(ant) + ' renovado. El anterior quedó en el historial.', 'ok'); }
    });
  }

  function eventoLlanta(id) {
    const l = registro('llantas', id);
    if (!l) return;
    const pos = ctx.posiciones.filter(function (p) { return p.codigo !== l.posicion; }).map(function (p) {
      const oc = S.posicionOcupada(st.placa, p.codigo, l.id);
      return [p.codigo, p.codigo + ', ' + p.nombre + (oc ? ' (intercambia con ' + oc.codigo + ')' : ' (libre)')];
    });
    UI.abrirForm({
      titulo: 'Evento de la llanta ' + l.codigo,
      boton: 'Registrar evento',
      intro: '<p class="fc-intro">Posición actual: <strong>' + esc(l.posicion) + '</strong>, ' + esc(nombrePosicion(l.posicion)) + '.</p>',
      campos: [
        { k: 'tipo', t: 'Evento', tipo: 'select', req: true, opciones: FD.TIPOS_EVENTO_LLANTA },
        { k: 'fecha', t: 'Fecha', tipo: 'date', req: true, noFuturo: true },
        { k: 'km', t: 'Kilometraje', tipo: 'number', req: true, min: 0, sufijo: 'km', ayuda: ultimoKmTexto() },
        { k: 'hacia', t: 'Nueva posición', tipo: 'select', req: true, opciones: pos, si: function (d) { return d.tipo === 'Rotación'; }, ayuda: 'Si la posición está ocupada, las dos llantas se intercambian.' },
        { k: 'costo', t: 'Costo de la reparación', tipo: 'money', req: true, min: 0, si: function (d) { return d.tipo === 'Reparación'; }, ayuda: 'Se suma a Costos en la categoría Llantas.' },
        { k: 'labrado', t: 'Profundidad del labrado', tipo: 'number', req: true, min: 0, max: 30, step: 0.1, sufijo: 'mm', si: function (d) { return d.tipo === 'Medición'; } },
        { k: 'presion', t: 'Presión', tipo: 'number', min: 0, max: 200, sufijo: 'psi', si: function (d) { return d.tipo === 'Medición'; } },
        { k: 'detalle', t: 'Detalle', tipo: 'textarea', col: 'col-12', maxLen: 300, rows: 2, req: true, si: function (d) { return d.tipo === 'Reparación'; } }
      ],
      valores: { tipo: 'Medición', fecha: C.hoyISO(), km: ctx.f.km, labrado: l.labrado, presion: l.presion },
      guardar: function (d) { return S.eventoLlanta(id, d); },
      exito: function (_, d) { UI.toast(d.tipo + ' registrada en la llanta ' + l.codigo + '.', 'ok'); }
    });
  }

  function retirarLlanta(id) {
    const l = registro('llantas', id);
    if (!l) return;
    UI.abrirForm({
      titulo: 'Retirar la llanta ' + l.codigo,
      boton: 'Retirar llanta',
      intro: '<p class="fc-intro">La llanta deja libre la posición ' + esc(l.posicion) + ' y queda en el historial con su vida útil y costo por km.</p>',
      campos: [
        { k: 'fecha', t: 'Fecha de retiro', tipo: 'date', req: true, noFuturo: true },
        { k: 'km', t: 'Kilometraje de retiro', tipo: 'number', req: true, min: 0, sufijo: 'km', ayuda: ultimoKmTexto() },
        { k: 'motivo', t: 'Motivo del retiro', tipo: 'select', req: true, opciones: FD.MOTIVOS_RETIRO, col: 'col-12' },
        { k: 'observaciones', t: 'Observaciones', tipo: 'textarea', col: 'col-12', maxLen: 300, rows: 2 }
      ],
      valores: { fecha: C.hoyISO(), km: ctx.f.km },
      guardar: function (d) { return S.retirarLlanta(id, d); },
      exito: function () { UI.toast('Llanta ' + l.codigo + ' retirada. La posición ' + l.posicion + ' quedó libre.', 'ok'); }
    });
  }

  function actualizarKm() {
    UI.abrirForm({
      titulo: 'Actualizar kilometraje, ' + st.placa,
      boton: 'Guardar kilometraje',
      intro: '<p class="fc-intro">' + ultimoKmTexto() + ' El kilometraje también se actualiza solo al registrar mantenimientos, abastecimientos, inspecciones y llantas.</p>',
      campos: [
        { k: 'fecha', t: 'Fecha y hora de la lectura', tipo: 'datetime', req: true, noFuturo: true },
        { k: 'km', t: 'Lectura del odómetro', tipo: 'number', req: true, min: 0, sufijo: 'km' },
        { k: 'correccion', t: 'Corrección justificada (por ejemplo, cambio de odómetro o error de digitación)', tipo: 'checkbox', ayuda: 'Permite registrar un valor menor que el último. Queda marcada en la línea de tiempo.' },
        { k: 'motivo', t: 'Justificación de la corrección', tipo: 'textarea', req: true, minLen: 15, maxLen: 300, col: 'col-12', si: function (d) { return d.correccion; } }
      ],
      valores: { fecha: C.ahoraLocal(), km: ctx.f.km },
      guardar: function (d) { S.actualizarKm(st.placa, d); },
      exito: function (_, d) { UI.toast((d.correccion ? 'Corrección de kilometraje registrada: ' : 'Kilometraje actualizado: ') + UI.km(d.km) + '.', d.correccion ? 'alerta' : 'ok'); }
    });
  }

  function editarFicha() {
    const f = ctx.f;
    UI.abrirForm({
      titulo: 'Ficha técnica, ' + st.placa,
      boton: 'Guardar ficha',
      intro: '<p class="fc-intro">La placa, el tipo de vehículo y el conductor se cambian con <strong>Editar vehículo</strong>.</p>',
      campos: [
        { k: 'marca', t: 'Marca', req: true, maxLen: 40 },
        { k: 'modelo', t: 'Modelo', req: true, maxLen: 40 },
        { k: 'anio', t: 'Año', tipo: 'number', req: true, min: 1980, max: new Date().getFullYear() + 1, step: 1 },
        { k: 'capacidadTon', t: 'Capacidad de carga', tipo: 'number', req: true, min: 0.5, max: 80, step: 0.5, sufijo: 'toneladas' },
        { k: 'chasis', t: 'Número de chasis (VIN)', req: true, maxLen: 30 },
        { k: 'motor', t: 'Número de motor', req: true, maxLen: 30 },
        { k: 'combustible', t: 'Tipo de combustible', tipo: 'select', req: true, opciones: FD.COMBUSTIBLES },
        { k: 'foto', t: 'Fotografía del vehículo', tipo: 'files', multiple: false, accept: 'image/jpeg,image/png,image/webp', ayuda: 'Imagen JPG, PNG o WEBP de máximo 5 MB.' }
      ],
      valores: Object.assign({}, f, { foto: f.fotoId ? [{ id: f.fotoId, nombre: 'Fotografía actual', tipo: 'image/jpeg' }] : [] }),
      guardar: function (d) {
        const foto = d.foto && d.foto.length ? d.foto[d.foto.length - 1].id : '';
        if (f.fotoId && f.fotoId !== foto) S.Archivos.eliminar(f.fotoId);
        delete d.foto;
        return S.guardarFicha(st.placa, Object.assign(d, { fotoId: foto }));
      },
      exito: function () { UI.toast('Ficha técnica de ' + st.placa + ' actualizada.', 'ok'); }
    });
  }

  function asignarConductor() {
    const actual = ctx.actual;
    UI.abrirForm({
      titulo: 'Asignar conductor, ' + st.placa,
      boton: 'Asignar conductor',
      intro: actual && actual.conductor ? '<p class="fc-intro">Conductor actual: <strong>' + esc(actual.conductor.nombre) + '</strong> desde el ' + UI.fecha(actual.asignacion.desde) + '. Su asignación se cerrará en la fecha indicada.</p>' : '',
      campos: [
        { k: 'conductorId', t: 'Conductor', tipo: 'select', req: true, col: 'col-12', opciones: ctx.conductores.filter(function (c) { return c.estado === 'Activo' && (!actual || c.id !== actual.asignacion.conductorId); }).map(function (c) {
          const a = S.todos('asignaciones').find(function (x) { return x.conductorId === c.id && !x.hasta; });
          const e = estadoLicencia(c);
          return [c.id, c.nombre + (a ? ' (hoy en ' + a.placa + ')' : '') + (e.clave === 'vencido' ? ', licencia vencida' : '')];
        }), ayuda: '¿No está en la lista? Regístralo en el Registro de conductores.' },
        { k: 'desde', t: 'Fecha de asignación', tipo: 'date', req: true }
      ],
      valores: { desde: C.hoyISO() },
      validar: function (d) {
        const c = ctx.cPorId[d.conductorId];
        if (c && ['vencido', 'hoy'].indexOf(estadoLicencia(c).clave) >= 0) return { conductorId: 'La licencia de ' + c.nombre + ' está vencida según la fecha registrada. Actualiza su licencia antes de asignarlo.' };
      },
      guardar: function (d) { return S.asignarConductor(st.placa, d.conductorId, d.desde); },
      exito: function (_, d) { UI.toast(ctx.cPorId[d.conductorId].nombre + ' asignado a ' + st.placa + '.', 'ok'); }
    });
  }

  /* ============================================================
     Expediente: cabecera, signos vitales y pestañas
     ============================================================ */
  function abrir(placa, tab) {
    if (!Core.getVehiculo(placa)) { UI.toast('El vehículo ' + placa + ' ya no existe.', 'error'); return; }
    if (global.CTICOLAdmin && global.CTICOLAdmin.irAVista) global.CTICOLAdmin.irAVista('vehiculos', false);
    st.placa = placa;
    st.tab = tab || 'resumen';
    st.linea.lim = 60;
    $('vista-vehiculos').hidden = true;
    $('vista-expediente').hidden = false;
    history.replaceState(null, '', '#expediente/' + encodeURIComponent(placa) + (st.tab !== 'resumen' ? '/' + st.tab : ''));
    render();
    global.scrollTo(0, 0);
    $('exp-titulo').focus({ preventScroll: true });
  }
  function cerrar() {
    st.placa = null;
    $('vista-expediente').hidden = true;
    $('vista-vehiculos').hidden = false;
    history.replaceState(null, '', '#vehiculos');
  }

  function render() {
    if (!st.placa || $('vista-expediente').hidden) return;
    if (!Core.getVehiculo(st.placa)) { cerrar(); UI.toast('El vehículo ya no existe.', 'alerta'); return; }
    ctx = contexto(st.placa);
    $('exp-titulo').textContent = 'Historia clínica del vehículo ' + st.placa;
    $('exp-selector').innerHTML = UI.opcionesHTML(Core.getVehiculos().map(function (v) { return [v.placa, v.placa + ', ' + v.tipo]; }), st.placa, null);
    $('exp-cabecera').innerHTML = cabecera();
    $('exp-signos').innerHTML = signos();
    $('exp-tabs').innerHTML = TABS.map(function (t) {
      const n = ctx.alertas.filter(function (a) { return a.tab === t[0]; }).length;
      const act = t[0] === st.tab;
      return '<button type="button" role="tab" class="exp-tab' + (act ? ' is-active' : '') + '" aria-selected="' + act + '" aria-controls="exp-panel" id="exp-tab-' + t[0] + '" data-fc-tab="' + t[0] + '" tabindex="' + (act ? '0' : '-1') + '">' +
        '<i class="bi ' + t[2] + '" aria-hidden="true"></i>' + t[1] + (n ? '<span class="exp-tab-n" title="' + n + ' alertas">' + n + '<span class="visually-hidden"> alertas</span></span>' : '') + '</button>';
    }).join('');
    $('exp-panel').setAttribute('aria-labelledby', 'exp-tab-' + st.tab);
    $('exp-panel').innerHTML = PANEL[st.tab]();
    (LISTAS_TAB[st.tab] || []).forEach(function (k) { UI.pintarFilas(cfg(k)); });
    cargarFoto();
    UI.cargarMiniaturas($('exp-panel'));
  }

  function svgCamion(tipo) {
    const largo = /Cama|Tracto|Doble/.test(tipo || '');
    return '<svg viewBox="0 0 240 120" aria-hidden="true" focusable="false" class="exp-photo-svg">' +
      '<rect x="0" y="100" width="240" height="4" fill="#C5CED6"/>' +
      (largo ? '<rect x="8" y="34" width="150" height="54" rx="3" fill="#DCE1E6" stroke="#8794A1" stroke-width="2"/><rect x="150" y="80" width="20" height="8" fill="#8794A1"/>'
        : '<rect x="20" y="30" width="130" height="58" rx="3" fill="#DCE1E6" stroke="#8794A1" stroke-width="2"/>') +
      '<path d="M168 88V46a6 6 0 0 1 6-6h28l20 22v26z" fill="#24506B"/><path d="M178 48h22l13 14h-35z" fill="#A9C6DA"/>' +
      '<rect x="164" y="86" width="64" height="6" fill="#142B40"/>' +
      [30, 52, 186, 214].concat(largo ? [74] : []).map(function (x) { return '<circle cx="' + x + '" cy="96" r="10" fill="#142B40"/><circle cx="' + x + '" cy="96" r="4" fill="#A3AEB8"/>'; }).join('') +
      '</svg>';
  }
  function cargarFoto() {
    const box = document.querySelector('[data-exp-foto]');
    if (!box || !ctx.f.fotoId) return;
    UI.urlAdjunto(ctx.f.fotoId).then(function (u) { box.innerHTML = '<img src="' + u + '" alt="Fotografía del vehículo ' + esc(st.placa) + '">'; }).catch(function () {});
  }
  function odometro(v) {
    const s = String(Math.round(Number(v) || 0)).padStart(7, '0');
    return '<span class="odo" role="img" aria-label="' + UI.n0(v) + ' kilómetros">' + s.split('').map(function (d) { return '<span>' + d + '</span>'; }).join('') + '<em>km</em></span>';
  }

  function cabecera() {
    const v = ctx.v, f = ctx.f;
    const cond = ctx.actual && ctx.actual.conductor ? ctx.actual.conductor : null;
    const est = ESTADO_OP[v.estado] || ESTADO_OP['En mantenimiento'];
    return '<div class="exp-photo" data-exp-foto>' + svgCamion(v.tipo) + '<span class="exp-photo-note">Sin fotografía</span></div>' +
      '<div class="exp-id">' +
        '<div class="exp-id-top"><span class="plate exp-plate">' + esc(v.placa) + '</span>' +
          '<div class="exp-model"><strong>' + esc([f.marca, f.modelo].filter(Boolean).join(' ') || 'Ficha técnica sin completar') + '</strong><span>' + esc(v.tipo) + (f.anio ? ', modelo ' + esc(f.anio) : '') + '</span></div>' +
          '<label class="exp-state ' + est.clase + '"><span class="visually-hidden">Estado operativo</span><select class="form-select form-select-sm" data-fc-estado aria-label="Estado operativo">' + UI.opcionesHTML(global.CTICOL_DATA.ESTADOS_VEHICULO, v.estado, null) + '</select></label>' +
        '</div>' +
        dl([
          ['Número de chasis', '<span class="mono-num">' + esc(f.chasis || '—') + '</span>'], ['Número de motor', '<span class="mono-num">' + esc(f.motor || '—') + '</span>'],
          ['Capacidad de carga', f.capacidadTon ? UI.dec(f.capacidadTon, 0) + ' toneladas' : '—'], ['Combustible', esc(f.combustible || '—')],
          ['Conductor asignado', cond ? '<button type="button" class="btn btn-link p-0 fw-semibold" data-fc-tab="conductores">' + esc(cond.nombre) + '</button>' : esc(v.conductor || 'Sin asignar')]
        ]) +
        '<div class="exp-km"><span class="exp-km-label">Kilometraje actual</span>' + odometro(f.km) +
          '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-accion="km"><i class="bi bi-speedometer2" aria-hidden="true"></i>Actualizar kilometraje</button></div>' +
      '</div>' +
      '<div class="exp-actions">' +
        '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-accion="ficha"><i class="bi bi-card-text" aria-hidden="true"></i>Editar ficha técnica</button>' +
        '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-accion="editar-vehiculo"><i class="bi bi-pencil" aria-hidden="true"></i>Editar vehículo</button>' +
      '</div>';
  }

  function signos() {
    // Próximo mantenimiento: el más urgente.
    const prox = ctx.progs.slice().sort(function (a, b) { return urgencia(a.e) - urgencia(b.e); })[0];
    const docsAl = ctx.docs.filter(function (x) { return ['proximo', 'hoy'].indexOf(x.e.clave) >= 0; });
    const docsVen = ctx.docs.filter(function (x) { return x.e.clave === 'vencido'; });
    const ult = ctx.lecturas[ctx.lecturas.length - 1];
    const lvlDocs = docsVen.length || docsAl.some(function (x) { return x.e.clave === 'hoy' || x.e.umbral <= 5; }) ? 'critical' : docsAl.length ? 'warning' : 'good';
    const items = [
      { t: 'Próximo mantenimiento', tab: 'mantenimiento', lvl: prox ? { vencido: 'critical', proximo: 'warning', 'al-dia': 'good' }[prox.e.estado] : '',
        v: prox ? esc(prox.p.categoria) : 'Sin programar', n: prox ? restanteTexto(prox.e) : 'Programa los mantenimientos periódicos' },
      { t: 'Documentos por vencer', tab: 'documentos', lvl: lvlDocs, v: String(docsAl.length),
        n: (docsVen.length ? docsVen.length + (docsVen.length === 1 ? ' vencido' : ' vencidos') + ', ' : '') + (docsAl.length ? docsAl.map(function (x) { return C.nombreDocumento(x.d).split(' ')[0]; }).join(', ') : 'Ninguno en los próximos 30 días') },
      { t: 'Consumo promedio', tab: 'combustible', lvl: ctx.comb.anomalias.some(function (f) { return C.diasEntre(f.carga.fecha, C.hoyISO()) <= 60; }) ? 'warning' : '',
        v: ctx.comb.rendimientoPromedio ? UI.dec(ctx.comb.rendimientoPromedio, 1) + ' km/gal' : '—', n: ctx.comb.costoKm ? UI.dinero(ctx.comb.costoKm) + ' por km en combustible' : 'Sin abastecimientos suficientes' },
      { t: 'Gastos acumulados', tab: 'costos', lvl: '', v: UI.dineroCorto(ctx.costos.total), n: 'Este mes: ' + UI.dineroCorto(ctx.costos.mes) },
      { t: 'Último kilometraje registrado', tab: 'historia', lvl: '', v: ult ? UI.km(ult.km) : '—', n: ult ? UI.fecha(ult.fecha) + ', ' + esc(ult.fuente.replace(/ del \d{4}-\d{2}-\d{2}/, '')) : 'Sin registros' }
    ];
    return items.map(function (i) {
      return '<button type="button" class="vital' + (i.lvl ? ' vital--' + i.lvl : '') + '" data-fc-tab="' + i.tab + '">' +
        '<span class="vital-t">' + i.t + '</span><span class="vital-v">' + i.v + '</span><span class="vital-n">' + i.n + '</span></button>';
    }).join('');
  }

  /* ============================================================
     Paneles de cada pestaña
     ============================================================ */
  const LISTAS_TAB = {
    documentos: ['documentos'], mantenimiento: ['programaciones', 'mantenimientos'], combustible: ['combustible'], incidentes: ['incidentes'],
    llantas: ['llantas'], conductores: ['asignaciones', 'conductores'], inspecciones: ['inspecciones'], costos: ['costos', 'gastos']
  };

  function tile(label, valor, nota, lvl) {
    return '<div class="rep-kpi' + (lvl ? ' fc-kpi--' + lvl : '') + '"><p class="rep-kpi-label">' + label + '</p><p class="rep-kpi-value">' + valor + '</p>' + (nota ? '<p class="rep-kpi-note">' + nota + '</p>' : '') + '</div>';
  }
  function listaAlertas(lista, conPlaca) {
    if (!lista.length) return '<p class="fc-allgood"><i class="bi bi-check2-circle" aria-hidden="true"></i>Sin alertas. Documentos, mantenimientos e inspecciones al día.</p>';
    return '<ul class="fc-alerts">' + lista.map(function (a) {
      return '<li class="lvl-' + a.nivel + '"><i class="bi ' + a.icono + '" aria-hidden="true"></i><span>' +
        (conPlaca ? '<span class="plate plate--sm">' + esc(a.placa) + '</span> ' : '') + esc(a.texto) + '</span>' +
        '<button type="button" class="btn btn-sm btn-link" data-fc-accion="' + (conPlaca ? 'abrir-exp|' + esc(a.placa) + '|' + a.tab : 'tab|' + a.tab) + '">Ver<span class="visually-hidden"> ' + esc(a.texto) + '</span></button></li>';
    }).join('') + '</ul>';
  }

  const PANEL = {
    resumen: function () {
      const v = ctx.v, f = ctx.f;
      const h = global.CTICOLReportes ? global.CTICOLReportes.resumenVehiculo(st.placa) : null;
      const eventos = C.lineaDeTiempo(ctx.exp, ctx.exp.envios).slice(0, 6);
      return '<div class="row g-3">' +
        '<div class="col-lg-7"><section class="panel h-100"><div class="chart-head"><div><h2>Alertas del vehículo</h2><p>Calculadas con los datos registrados en el expediente.</p></div></div>' + listaAlertas(ctx.alertas) + '</section></div>' +
        '<div class="col-lg-5"><section class="panel h-100"><div class="chart-head"><div><h2>Información general</h2></div><button type="button" class="btn btn-sm btn-outline-navy" data-fc-accion="ficha"><i class="bi bi-pencil" aria-hidden="true"></i>Editar</button></div>' +
          dl([['Placa', '<span class="plate plate--sm">' + esc(v.placa) + '</span>'], ['Tipo de vehículo', esc(v.tipo)], ['Marca', esc(f.marca)], ['Modelo', esc(f.modelo)], ['Año', esc(f.anio)],
            ['Capacidad', f.capacidadTon ? UI.dec(f.capacidadTon, 0) + ' t' : '—'], ['Chasis', esc(f.chasis)], ['Motor', esc(f.motor)], ['Combustible', esc(f.combustible)], ['Estado operativo', '<span class="op-badge ' + (ESTADO_OP[v.estado] || {}).clase + '">' + esc(v.estado) + '</span>']]) +
        '</section></div>' +
        '<div class="col-lg-7"><section class="panel h-100"><div class="chart-head"><div><h2>Últimos acontecimientos</h2><p>Lo más reciente de la historia clínica.</p></div><button type="button" class="btn btn-sm btn-outline-navy" data-fc-tab="historia">Ver línea de tiempo</button></div>' +
          lineaHTML(eventos, true) + '</section></div>' +
        '<div class="col-lg-5"><section class="panel h-100"><div class="chart-head"><div><h2>Desempeño en despachos</h2><p>Del módulo de indicadores de operación.</p></div></div>' +
          (h && h.entregas ? dl([['Entregas', UI.n0(h.entregas)], ['A tiempo', '<span class="lvl-text lvl-' + h.nivel + '">' + h.pct + ' %</span>'], ['Fallas mecánicas en ruta', UI.n0(h.fallas)]]) : '<p class="td-muted">Sin entregas registradas.</p>') +
          '<button type="button" class="btn btn-sm btn-outline-navy mt-2" data-fc-accion="hoja"><i class="bi bi-journal-text" aria-hidden="true"></i>Ver entregas y novedades</button>' +
        '</section></div>' +
      '</div>';
    },

    historia: function () {
      const todos = C.lineaDeTiempo(ctx.exp, ctx.exp.envios);
      const cuenta = {};
      todos.forEach(function (e) { cuenta[e.tipo] = (cuenta[e.tipo] || 0) + 1; });
      const lt = st.linea;
      return '<section class="panel fc-history">' +
        '<div class="chart-head"><div><h2>Línea de tiempo</h2><p>Todo lo registrado en el expediente y en los despachos, en orden cronológico. Elige un acontecimiento para ver su detalle y sus adjuntos.</p></div>' +
          '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-accion="csv-linea"><i class="bi bi-filetype-csv" aria-hidden="true"></i>Exportar</button></div>' +
        '<div class="fc-tl-filters" role="group" aria-label="Tipos de acontecimiento">' + Object.keys(TIPOS_EV).filter(function (k) { return cuenta[k]; }).map(function (k) {
          const on = !lt.off[k];
          return '<button type="button" class="fc-chip fc-ev-' + k + (on ? ' is-on' : '') + '" aria-pressed="' + on + '" data-fc-tl-tipo="' + k + '"><i class="bi ' + TIPOS_EV[k][1] + '" aria-hidden="true"></i>' + TIPOS_EV[k][0] + ' <span>' + cuenta[k] + '</span></button>';
        }).join('') + '</div>' +
        '<div class="toolbar fc-toolbar fc-tl-tools"><div class="toolbar-search"><i class="bi bi-search" aria-hidden="true"></i><label class="visually-hidden" for="fc-tl-q">Buscar en la línea de tiempo</label>' +
          '<input type="search" class="form-control form-control-sm" id="fc-tl-q" data-fc-tl-q value="' + esc(lt.q) + '" placeholder="Buscar acontecimiento" autocomplete="off"></div>' +
          '<label class="visually-hidden" for="fc-tl-orden">Orden</label><select class="form-select form-select-sm fc-filter" id="fc-tl-orden" data-fc-tl-orden>' +
          UI.opcionesHTML([['desc', 'Más recientes primero'], ['asc', 'Más antiguos primero']], lt.orden, null) + '</select>' +
          '<p class="toolbar-count" id="fc-tl-n" aria-live="polite"></p></div>' +
        '<div id="fc-tl">' + lineaFiltrada() + '</div></section>';
    },

    documentos: function () {
      const act = ctx.docs.filter(function (x) { return x.e.clave !== 'renovado'; });
      const n = function (fn) { return act.filter(fn).length; };
      return '<div class="rep-kpis rep-kpis--compact fc-kpis">' +
        tile('Vigentes', n(function (x) { return x.e.clave === 'vigente' || x.e.clave === 'sin-fecha'; }), 'Más de 30 días para vencer', 'good') +
        tile('Alerta de 30 días', n(function (x) { return x.e.umbral === 30; }), 'Vencen en 16 a 30 días', 'warning') +
        tile('Alerta de 15 días', n(function (x) { return x.e.umbral === 15; }), 'Vencen en 6 a 15 días', 'warning') +
        tile('Alerta de 5 días o vencen hoy', n(function (x) { return x.e.umbral === 5 || x.e.clave === 'hoy'; }), 'Renovar de inmediato', 'critical') +
        tile('Vencidos', n(function (x) { return x.e.clave === 'vencido'; }), 'Según la fecha registrada', 'critical') +
      '</div>' + UI.tablaHTML(cfg('documentos'));
    },

    mantenimiento: function () {
      const progs = ctx.progs.slice().sort(function (a, b) { return urgencia(a.e) - urgencia(b.e); });
      const anio = ctx.exp.mantenimientos.filter(function (m) { return C.diasEntre(m.fecha, C.hoyISO()) <= 365; });
      const prev = anio.filter(function (m) { return m.tipo === 'Preventivo'; });
      const cost = anio.reduce(function (s, m) { return s + C.costoMantenimiento(m); }, 0);
      return '<div class="rep-kpis rep-kpis--compact fc-kpis">' +
        tile('Mantenimientos en 12 meses', UI.n0(anio.length), prev.length + ' preventivos, ' + (anio.length - prev.length) + ' correctivos') +
        tile('Preventivos', anio.length ? Math.round(prev.length / anio.length * 100) + ' %' : '—', 'Del total de los últimos 12 meses', anio.length && prev.length / anio.length < 0.6 ? 'warning' : '') +
        tile('Costo en 12 meses', UI.dineroCorto(cost), 'Mano de obra y repuestos') +
        tile('Programados vencidos', UI.n0(progs.filter(function (x) { return x.e.estado === 'vencido'; }).length), 'Requieren atención', progs.some(function (x) { return x.e.estado === 'vencido'; }) ? 'critical' : 'good') +
        tile('Programados próximos', UI.n0(progs.filter(function (x) { return x.e.estado === 'proximo'; }).length), 'A ' + UI.km(C.AVISO_KM) + ' o ' + C.AVISO_DIAS + ' días', progs.some(function (x) { return x.e.estado === 'proximo'; }) ? 'warning' : '') +
      '</div>' +
      (progs.length ? '<div class="fc-progs">' + progs.map(function (x) {
        const e = x.e;
        const pct = e.proximoKm != null && Number(x.p.intervaloKm) ? Math.min(100, Math.max(0, (ctx.f.km - e.ultimoKm) / Number(x.p.intervaloKm) * 100))
          : e.proximaFecha ? Math.min(100, Math.max(0, (Number(x.p.intervaloDias) - e.diasRestantes) / Number(x.p.intervaloDias) * 100)) : 0;
        const lvl = { vencido: 'critical', proximo: 'warning', 'al-dia': 'good' }[e.estado];
        return '<button type="button" class="fc-prog fc-prog--' + lvl + '" data-fc-ver="programaciones|' + esc(x.p.id) + '">' +
          '<span class="fc-prog-top"><strong>' + esc(x.p.categoria) + '</strong>' + badgeProg(e) + '</span>' +
          '<span class="meter meter--' + lvl + '" aria-hidden="true"><span style="width:' + pct + '%"></span></span>' +
          '<span class="fc-prog-row"><span>Último: ' + (e.ultimoKm != null ? UI.km(e.ultimoKm) : '—') + '</span><span>Próximo: ' + (e.proximoKm != null ? UI.km(e.proximoKm) : UI.fecha(e.proximaFecha)) + '</span></span>' +
          '<span class="fc-prog-rest">' + restanteTexto(e) + '</span></button>';
      }).join('') + '</div>' : '') +
      UI.tablaHTML(cfg('programaciones')) + '<div class="mt-3"></div>' + UI.tablaHTML(cfg('mantenimientos'));
    },

    combustible: function () {
      const a = ctx.comb;
      const mesesL = C.ultimosMeses(6);
      const mesAct = a.porMes[C.mesDe(C.hoyISO())] || { galones: 0, valor: 0 };
      // Comparación con la flota
      const flota = Core.getVehiculos().map(function (v) {
        const r = C.analizarCombustible(S.dePlaca('combustible', v.placa));
        return { placa: v.placa, rend: r.rendimientoPromedio, costoKm: r.costoKm };
      }).filter(function (x) { return x.rend; }).sort(function (x, y) { return y.rend - x.rend; });
      const recientes = a.anomalias.filter(function (f) { return C.diasEntre(f.carga.fecha, C.hoyISO()) <= 60; });
      return '<div class="rep-kpis rep-kpis--compact fc-kpis">' +
        tile('Rendimiento promedio', a.rendimientoPromedio ? UI.dec(a.rendimientoPromedio, 2) + ' <small>km/gal</small>' : '—', UI.km(a.kmRecorridos) + ' entre cargas') +
        tile('Precio promedio por galón', a.precioPromedio ? UI.dinero(a.precioPromedio) : '—', UI.dec(a.galones, 0) + ' galones en total') +
        tile('Costo por km', a.costoKm ? UI.dinero(a.costoKm) : '—', 'Solo combustible') +
        tile('Consumo del mes', UI.dec(mesAct.galones, 0) + ' <small>gal</small>', UI.dinero(mesAct.valor)) +
        tile('Consumo acumulado', UI.dineroCorto(a.valor), a.filas.length + ' abastecimientos') +
      '</div>' +
      (recientes.length ? '<div class="notice notice--alert mb-3"><i class="bi bi-fuel-pump" aria-hidden="true"></i><div><p class="notice-title">Variaciones de consumo en los últimos 60 días</p>' +
        recientes.map(function (f) { return '<p>' + UI.fecha(f.carga.fecha) + ': ' + textoAnomalia(f) + '</p>'; }).join('') + '</div></div>' : '') +
      '<div class="row g-3 mb-3">' +
        '<div class="col-lg-7"><section class="panel chart-panel"><div class="chart-head"><div><h2>Consumo mensual</h2><p>Galones abastecidos en los últimos 6 meses.</p></div></div>' +
          UI.barrasApiladas(mesesL.map(function (m) { return UI.nombreMes(m, true); }), [{ nombre: 'Galones', color: '#24506B', valores: mesesL.map(function (m) { return (a.porMes[m] || {}).galones || 0; }) }], { titulo: 'Galones por mes', formato: function (v) { return UI.n0(v) + ' gal'; }, eje: UI.n0 }) +
        '</section></div>' +
        '<div class="col-lg-5"><section class="panel chart-panel"><div class="chart-head"><div><h2>Comparación con la flota</h2><p>Rendimiento promedio de cada vehículo con abastecimientos registrados.</p></div></div>' +
          UI.barrasH(flota.map(function (x) { return { label: '<span class="plate plate--sm">' + esc(x.placa) + '</span>', valor: x.rend, color: x.placa === st.placa ? '#F36B21' : '#B7C2CC', nota: x.costoKm ? UI.dinero(x.costoKm) + ' por km' : '', resaltar: x.placa === st.placa }; }),
            function (v) { return UI.dec(v, 1) + ' km/gal'; }, 'Ningún vehículo tiene abastecimientos suficientes.') +
        '</section></div>' +
      '</div>' + UI.tablaHTML(cfg('combustible'));
    },

    incidentes: function () {
      const xs = ctx.exp.incidentes;
      const abiertos = xs.filter(function (x) { return ['Reparado', 'Cerrado'].indexOf(x.estado) < 0; });
      const costo = xs.reduce(function (s, x) { return s + (Number(x.costoFinal) || 0); }, 0);
      const est = xs.reduce(function (s, x) { return s + (x.costoFinal === '' || x.costoFinal == null ? Number(x.costoEstimado) || 0 : 0); }, 0);
      return '<div class="rep-kpis rep-kpis--compact fc-kpis">' +
        tile('Incidentes registrados', UI.n0(xs.length), xs.filter(function (x) { return C.diasEntre(x.fechaHora, C.hoyISO()) <= 365; }).length + ' en los últimos 12 meses') +
        tile('Abiertos', UI.n0(abiertos.length), 'Reportados, en revisión o en reparación', abiertos.length ? 'warning' : 'good') +
        tile('Graves', UI.n0(xs.filter(function (x) { return x.gravedad === 'Grave'; }).length), 'Histórico', xs.some(function (x) { return x.gravedad === 'Grave' && abiertos.indexOf(x) >= 0; }) ? 'critical' : '') +
        tile('Costo final', UI.dineroCorto(costo), 'Reparaciones cerradas') +
        tile('Costo estimado pendiente', UI.dineroCorto(est), 'Incidentes sin costo final') +
      '</div>' + UI.tablaHTML(cfg('incidentes'));
    },

    llantas: function () {
      const activas = ctx.llantas.filter(function (x) { return x.vida.activa; });
      const ret = ctx.llantas.filter(function (x) { return !x.vida.activa; });
      const ckm = ret.filter(function (x) { return x.vida.costoKm; });
      return '<div class="row g-3 mb-3">' +
        '<div class="col-lg-5"><section class="panel h-100"><div class="chart-head"><div><h2>Distribución en el vehículo</h2><p>Vista superior. Elige una llanta para ver su historial.</p></div></div>' +
          diagramaLlantas() +
          '<ul class="legend fc-legend mt-2"><li><span class="sw tire-good"></span>Bueno (' + C.LABRADO.revisar + ' mm o más)</li><li><span class="sw tire-warn"></span>Revisar</li><li><span class="sw tire-bad"></span>Cambiar (menos de ' + C.LABRADO.minimoLegal + ' mm)</li><li><span class="sw tire-empty"></span>Sin llanta</li></ul>' +
        '</section></div>' +
        '<div class="col-lg-7"><div class="rep-kpis fc-kpis fc-kpis--2">' +
          tile('Llantas instaladas', UI.n0(activas.length) + ' <small>de ' + ctx.posiciones.length + '</small>', 'Incluye el repuesto') +
          tile('Para cambiar', UI.n0(activas.filter(function (x) { return x.vida.nivel === 'critico'; }).length), 'Labrado menor a ' + C.LABRADO.minimoLegal + ' mm', activas.some(function (x) { return x.vida.nivel === 'critico'; }) ? 'critical' : 'good') +
          tile('Para revisar', UI.n0(activas.filter(function (x) { return x.vida.nivel === 'revisar'; }).length), 'Labrado menor a ' + C.LABRADO.revisar + ' mm', activas.some(function (x) { return x.vida.nivel === 'revisar'; }) ? 'warning' : '') +
          tile('Costo por km histórico', ckm.length ? UI.dinero(ckm.reduce(function (s, x) { return s + x.vida.costoTotal; }, 0) / ckm.reduce(function (s, x) { return s + x.vida.km; }, 0)) : '—', ret.length + (ret.length === 1 ? ' llanta retirada' : ' llantas retiradas')) +
          tile('Vida útil promedio', ret.length ? UI.km(ret.reduce(function (s, x) { return s + x.vida.km; }, 0) / ret.length) : '—', 'De las llantas retiradas') +
          tile('Inversión en llantas', UI.dineroCorto(ctx.costos.porCategoria.Llantas), 'Compra y reparaciones') +
        '</div></div></div>' + UI.tablaHTML(cfg('llantas'));
    },

    conductores: function () {
      const a = ctx.actual;
      const c = a && a.conductor;
      const e = c ? estadoLicencia(c) : null;
      return '<section class="panel fc-driver mb-3"><div class="chart-head"><div><h2>Conductor asignado</h2></div>' +
          '<button type="button" class="btn btn-sm btn-brand" data-fc-accion="asignar"><i class="bi bi-person-plus" aria-hidden="true"></i>' + (c ? 'Cambiar conductor' : 'Asignar conductor') + '</button></div>' +
        (c ? '<div class="fc-driver-card"><span class="avatar" aria-hidden="true">' + esc(c.nombre.split(' ').slice(0, 2).map(function (p) { return p.charAt(0); }).join('')) + '</span>' +
          dl([['Nombre', esc(c.nombre) + demoTag(c)], ['Identificación', esc(c.identificacion)], ['Teléfono', c.telefono ? '<a href="tel:' + esc(c.telefono.replace(/\s/g, '')) + '">' + esc(c.telefono) + '</a>' : '—'],
            ['Licencia', esc(c.licencia) + ', ' + esc(c.categoria)], ['Vence', c.vencimientoLicencia ? UI.fecha(c.vencimientoLicencia) + ' ' + badgeDoc(e) : '—'], ['Asignado desde', UI.fecha(a.asignacion.desde)]]) + '</div>'
          : '<p class="td-muted">Este vehículo no tiene conductor asignado en el registro.' + (ctx.v.conductor ? ' El panel indica «' + esc(ctx.v.conductor) + '».' : '') + '</p>') +
      '</section>' + UI.tablaHTML(cfg('asignaciones')) + '<div class="mt-3"></div>' + UI.tablaHTML(cfg('conductores'));
    },

    inspecciones: function () {
      const xs = ctx.exp.inspecciones.slice().sort(ordFecha('fechaHora'));
      const ult = xs[0];
      const mes = xs.filter(function (x) { return C.diasEntre(x.fechaHora, C.hoyISO()) <= 30; });
      const hoyHecha = ult && String(ult.fechaHora).slice(0, 10) === C.hoyISO();
      return '<section class="panel fc-inspect-cta mb-3">' +
        '<div><h2>Inspección preoperacional</h2><p>' + (hoyHecha ? 'Hoy ya se registró una inspección (' + UI.fechaHora(ult.fechaHora) + '): ' + badgeInspeccion(ult.resultado) : 'Hoy aún no hay inspección registrada para este vehículo.') + '</p></div>' +
        '<button type="button" class="btn btn-brand btn-lg" data-fc-nuevo="inspecciones"><i class="bi bi-ui-checks" aria-hidden="true"></i>Nueva inspección</button></section>' +
        (ult && ult.resultado === 'no-apto' ? avisoNoApto(ult) : '') +
        '<div class="rep-kpis rep-kpis--compact fc-kpis">' +
          tile('Inspecciones en 30 días', UI.n0(mes.length), xs.length + ' en total') +
          tile('Aptas', mes.length ? Math.round(mes.filter(function (x) { return x.resultado === 'apto'; }).length / mes.length * 100) + ' %' : '—', 'De los últimos 30 días') +
          tile('Con observaciones', UI.n0(mes.filter(function (x) { return x.resultado === 'observaciones'; }).length), 'Últimos 30 días') +
          tile('No aptas', UI.n0(mes.filter(function (x) { return x.resultado === 'no-apto'; }).length), 'Últimos 30 días', mes.some(function (x) { return x.resultado === 'no-apto'; }) ? 'critical' : 'good') +
          tile('Última inspección', ult ? UI.fecha(ult.fechaHora) : '—', ult ? esc(nombreConductor(ult.conductorId)) : 'Sin registros') +
        '</div>' + UI.tablaHTML(cfg('inspecciones'));
    },

    costos: function () {
      const k = ctx.costos;
      const mesesL = C.ultimosMeses(6);
      const cats = C.CATEGORIAS_COSTO;
      return '<div class="rep-kpis rep-kpis--compact fc-kpis">' +
        tile('Gastos del mes', UI.dineroCorto(k.mes), UI.nombreMes(C.mesDe(C.hoyISO()))) +
        tile('Gastos acumulados', UI.dineroCorto(k.total), ctx.costosItems.length + ' registros consolidados') +
        tile('Mantenimiento y reparaciones', UI.dineroCorto(k.mantenimiento), k.total ? Math.round(k.mantenimiento / k.total * 100) + ' % del total' : '') +
        tile('Combustible', UI.dineroCorto(k.combustible), k.total ? Math.round(k.combustible / k.total * 100) + ' % del total' : '') +
        tile('Costo por km', k.costoKm ? UI.dinero(k.costoKm) : '—', UI.km(ctx.kmRec) + ' registrados') +
      '</div>' +
      '<div class="row g-3 mb-3">' +
        '<div class="col-lg-7"><section class="panel chart-panel"><div class="chart-head"><div><h2>Comparativo mensual</h2><p>Gastos de los últimos 6 meses por categoría.</p></div></div>' +
          UI.barrasApiladas(mesesL.map(function (m) { return UI.nombreMes(m, true); }), cats.map(function (c) { return { nombre: c, color: COLOR_CAT[c], valores: mesesL.map(function (m) { return (k.porMes[m] || {})[c] || 0; }) }; }).filter(function (s) { return s.valores.some(Boolean); }),
            { titulo: 'Gastos mensuales por categoría', formato: UI.dinero, eje: UI.dineroCorto }) +
        '</section></div>' +
        '<div class="col-lg-5"><section class="panel chart-panel"><div class="chart-head"><div><h2>Gastos por categoría</h2><p>Acumulado de todo el expediente.</p></div></div>' +
          UI.barrasH(cats.filter(function (c) { return k.porCategoria[c] > 0; }).sort(function (a, b) { return k.porCategoria[b] - k.porCategoria[a]; }).map(function (c) {
            return { label: esc(c), valor: k.porCategoria[c], color: COLOR_CAT[c], nota: Math.round(k.porCategoria[c] / k.total * 100) + ' %' };
          }), UI.dinero) +
        '</section></div>' +
      '</div>' + UI.tablaHTML(cfg('costos')) + '<div class="mt-3"></div>' + UI.tablaHTML(cfg('gastos'));
    },

    reportes: function () {
      const h = global.CTICOLReportes ? global.CTICOLReportes.resumenVehiculo(st.placa) : null;
      const anio = ctx.exp.mantenimientos.filter(function (m) { return C.diasEntre(m.fecha, C.hoyISO()) <= 365; });
      const prev = anio.filter(function (m) { return m.tipo === 'Preventivo'; }).length;
      const ins = ctx.exp.inspecciones;
      const docsAct = ctx.docs.filter(function (x) { return x.e.clave !== 'renovado'; });
      const docsOk = docsAct.filter(function (x) { return x.e.clave === 'vigente' || x.e.clave === 'sin-fecha'; }).length;
      const exportables = [['documentos', 'Documentos'], ['mantenimientos', 'Mantenimientos'], ['programaciones', 'Mantenimientos programados'], ['combustible', 'Abastecimientos'],
        ['incidentes', 'Incidentes'], ['llantas', 'Llantas'], ['asignaciones', 'Historial de conductores'], ['inspecciones', 'Inspecciones'], ['costos', 'Costos consolidados'], ['gastos', 'Peajes y otros gastos']];
      return '<div class="rep-kpis fc-kpis fc-kpis--4">' +
        tile('Costo total por km', ctx.costos.costoKm ? UI.dinero(ctx.costos.costoKm) : '—', 'Todos los gastos sobre ' + UI.km(ctx.kmRec)) +
        tile('Rendimiento de combustible', ctx.comb.rendimientoPromedio ? UI.dec(ctx.comb.rendimientoPromedio, 2) + ' <small>km/gal</small>' : '—', ctx.comb.anomalias.length + ' variaciones registradas') +
        tile('Mantenimiento preventivo', anio.length ? Math.round(prev / anio.length * 100) + ' %' : '—', prev + ' de ' + anio.length + ' en 12 meses') +
        tile('Documentos al día', docsOk + ' <small>de ' + docsAct.length + '</small>', 'Vigentes según fechas registradas', docsOk < docsAct.length ? 'warning' : 'good') +
        tile('Inspecciones aptas', ins.length ? Math.round(ins.filter(function (x) { return x.resultado === 'apto'; }).length / ins.length * 100) + ' %' : '—', ins.length + ' inspecciones') +
        tile('Incidentes', UI.n0(ctx.exp.incidentes.length), UI.dineroCorto(ctx.costos.porCategoria.Reparaciones) + ' en reparaciones') +
        tile('Entregas a tiempo', h && h.pct != null ? h.pct + ' %' : '—', h ? h.entregas + ' entregas, ' + h.fallas + ' fallas en ruta' : '') +
        tile('Llantas', UI.n0(ctx.llantas.filter(function (x) { return x.vida.activa; }).length) + ' <small>instaladas</small>', UI.dineroCorto(ctx.costos.porCategoria.Llantas) + ' invertidos') +
      '</div>' +
      '<div class="row g-3">' +
        '<div class="col-lg-6"><section class="panel h-100"><div class="chart-head"><div><h2>Exportar reportes</h2><p>Archivos CSV que se abren en Excel. Respetan la búsqueda y los filtros de cada sección.</p></div></div>' +
          '<div class="fc-exports"><button type="button" class="btn btn-navy" data-fc-accion="csv-linea"><i class="bi bi-filetype-csv" aria-hidden="true"></i>Expediente completo (línea de tiempo)</button>' +
          exportables.map(function (e) { return '<button type="button" class="btn btn-outline-navy btn-sm" data-fc-csv="' + e[0] + '"><i class="bi bi-filetype-csv" aria-hidden="true"></i>' + e[1] + '</button>'; }).join('') + '</div>' +
        '</section></div>' +
        '<div class="col-lg-6"><section class="panel h-100"><div class="chart-head"><div><h2>Imprimir o compartir</h2><p>Genera una versión para imprimir o guardar como PDF de la sección que estés viendo.</p></div></div>' +
          '<div class="fc-exports"><button type="button" class="btn btn-outline-navy" data-fc-accion="imprimir|resumen"><i class="bi bi-printer" aria-hidden="true"></i>Imprimir resumen del expediente</button>' +
          '<button type="button" class="btn btn-outline-navy" data-fc-accion="imprimir|historia"><i class="bi bi-printer" aria-hidden="true"></i>Imprimir línea de tiempo</button>' +
          '<button type="button" class="btn btn-outline-navy" data-fc-accion="hoja"><i class="bi bi-journal-text" aria-hidden="true"></i>Desempeño en despachos</button></div>' +
          '<p class="fc-note mt-3"><i class="bi bi-shield-exclamation" aria-hidden="true"></i>Modo demostración: los datos y archivos se guardan solo en este navegador. No uses esta versión para documentos legales ni información real.</p>' +
        '</section></div>' +
      '</div>';
    }
  };

  /* ---------- Línea de tiempo ---------- */
  let eventosVisibles = [];
  function lineaFiltrada() {
    const lt = st.linea;
    const q = lt.q.trim().toLowerCase();
    let ev = C.lineaDeTiempo(ctx.exp, ctx.exp.envios).filter(function (e) { return !lt.off[e.tipo]; });
    if (q) ev = ev.filter(function (e) { return (e.titulo + ' ' + e.detalle).toLowerCase().indexOf(q) >= 0; });
    if (lt.orden === 'asc') ev.reverse();
    const total = ev.length;
    const n = $('fc-tl-n');
    if (n) n.textContent = total + (total === 1 ? ' acontecimiento' : ' acontecimientos');
    setTimeout(function () { const x = $('fc-tl-n'); if (x) x.textContent = total + (total === 1 ? ' acontecimiento' : ' acontecimientos'); }, 0);
    return lineaHTML(ev.slice(0, lt.lim), false) +
      (total > lt.lim ? '<div class="more-row"><button type="button" class="btn btn-outline-navy btn-sm" data-fc-accion="mas-linea">Mostrar más</button><span class="td-muted">Mostrando ' + lt.lim + ' de ' + total + '</span></div>' : '');
  }
  /** Agrupa los eventos de llantas del mismo día y tipo (p. ej. la medición de las 11 llantas). */
  function agruparLlantas(eventos) {
    const out = [];
    eventos.forEach(function (e) {
      const prev = out[out.length - 1];
      const clave = e.tipo === 'llanta' ? String(e.fecha).slice(0, 10) + '|' + e.titulo.split(' ')[0] : null;
      if (clave && prev && prev.claveGrupo === clave) {
        prev.grupo.push(e);
        prev.titulo = e.titulo.split(' ')[0] + ' de ' + prev.grupo.length + ' llantas';
        prev.detalle = prev.grupo.map(function (x) { return x.titulo.split(' ').pop(); }).join(', ');
        prev.ref = { modulo: 'tab', id: 'llantas' };
      } else {
        out.push(clave ? Object.assign({}, e, { claveGrupo: clave, grupo: [e] }) : e);
      }
    });
    return out;
  }
  function lineaHTML(eventos, compacta) {
    eventos = agruparLlantas(eventos);
    if (!eventos.length) return '<div class="empty"><i class="bi bi-clock-history" aria-hidden="true"></i><p>No hay acontecimientos con estos filtros.</p></div>';
    eventosVisibles = eventos.slice();
    const offset = 0;
    let mesActual = '';
    let html = '<ol class="tl' + (compacta ? ' tl--compact' : '') + '">';
    eventos.forEach(function (e, i) {
      const m = C.mesDe(e.fecha);
      if (!compacta && m !== mesActual) { mesActual = m; html += '<li class="tl-month" aria-hidden="true">' + UI.nombreMes(m) + '</li>'; }
      const n = (e.adjuntos || []).length;
      html += '<li class="tl-item fc-ev-' + e.tipo + (e.alerta ? ' is-alert' : '') + '">' +
        '<time class="tl-date" datetime="' + esc(e.fecha) + '">' + UI.fecha(e.fecha) + (String(e.fecha).length > 10 ? '<small>' + esc(String(e.fecha).slice(11, 16)) + '</small>' : '') + '</time>' +
        '<span class="tl-dot" aria-hidden="true"><i class="bi ' + TIPOS_EV[e.tipo][1] + '"></i></span>' +
        '<button type="button" class="tl-card" data-fc-ev="' + (offset + i) + '">' +
          '<span class="tl-title">' + esc(e.titulo) + '</span>' +
          (e.detalle ? '<span class="tl-detail">' + clip(e.detalle, compacta ? 90 : 160) + '</span>' : '') +
          '<span class="tl-meta">' + [TIPOS_EV[e.tipo][0], e.km != null && e.km !== '' ? UI.km(e.km) : '', e.valor ? UI.dinero(e.valor) : '', n ? '<i class="bi bi-paperclip" aria-hidden="true"></i>' + n + (n === 1 ? ' adjunto' : ' adjuntos') : ''].filter(Boolean).join('<span class="tl-sep" aria-hidden="true"></span>') + '</span>' +
        '</button></li>';
    });
    return html + '</ol>';
  }
  function verEvento(i) {
    const e = eventosVisibles[i];
    if (!e) return;
    const r = e.ref;
    if (r.modulo === 'tab') { irTab(r.id); return; }
    if (r.modulo === 'despachos') { if (global.CTICOLAdmin) global.CTICOLAdmin.abrirDetalle(r.id); return; }
    if (r.modulo === 'lecturas') {
      const l = ctx.exp.lecturas.find(function (x) { return x.id === r.id; });
      if (!l) return;
      $('t-fc-detalle').textContent = (l.correccion ? 'Corrección de kilometraje, ' : 'Lectura de kilometraje, ') + st.placa;
      $('fc-detalle-cuerpo').innerHTML = dl([['Fecha', UI.fechaHora(l.fecha)], ['Kilometraje', UI.km(l.km)], ['Tipo', l.correccion ? 'Corrección justificada' : 'Lectura del odómetro'], ['Justificación', esc(l.motivo), true]]);
      $('fc-detalle-acciones').innerHTML = '<button type="button" class="btn btn-outline-danger" data-fc-accion="borrar-lectura|' + esc(l.id) + '"><i class="bi bi-trash" aria-hidden="true"></i>Eliminar lectura</button>';
      UI.mostrarModal('modal-fc-detalle');
      return;
    }
    verDetalle(r.modulo, r.id);
  }

  /* ---------- Diagrama de llantas ---------- */
  function diagramaLlantas() {
    const pos = ctx.posiciones;
    const ejes = {};
    pos.forEach(function (p) { if (p.eje) (ejes[p.eje] = ejes[p.eje] || []).push(p); });
    const nEjes = Object.keys(ejes).length;
    const W = 300, ejeY = { 1: 112 };
    for (let e = 2; e <= nEjes; e++) ejeY[e] = 236 + (e - 2) * 62;
    const H = ejeY[nEjes] + 140;
    const activa = {};
    ctx.llantas.forEach(function (x) { if (x.vida.activa) activa[x.l.posicion] = x; });
    const xDe = { 'IE': 40, 'II': 76, 'I': 58, 'DI': 202, 'DE': 238, 'D': 220 };
    let svg = '<rect x="96" y="20" width="108" height="' + (ejeY[nEjes] + 40) + '" rx="10" class="tire-frame"/>' +
      '<rect x="104" y="28" width="92" height="52" rx="8" class="tire-cab"/><text x="150" y="58" text-anchor="middle" class="tire-cabtext">Cabina</text>';
    Object.keys(ejes).forEach(function (e) {
      const y = ejeY[e];
      svg += '<line x1="40" x2="260" y1="' + y + '" y2="' + y + '" class="tire-axle"/><text x="150" y="' + (y - 8) + '" text-anchor="middle" class="tire-axletext">Eje ' + e + '</text>';
      ejes[e].forEach(function (p) {
        const lado = p.codigo.split('-')[1];
        svg += llantaSVG(p, activa[p.codigo], xDe[lado], y);
      });
    });
    const rep = pos.find(function (p) { return p.codigo === 'REP'; });
    if (rep) svg += '<text x="150" y="' + (H - 46) + '" text-anchor="middle" class="tire-axletext">Repuesto</text>' + llantaSVG(rep, activa.REP, 150, H - 22, true);
    return '<div class="tire-map"><svg viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="Distribución de llantas del vehículo ' + esc(st.placa) + '">' + svg + '</svg></div>';
  }
  function llantaSVG(p, x, cx, cy, horizontal) {
    const w = horizontal ? 56 : 30, h = horizontal ? 30 : 56;
    const nivel = x ? x.vida.nivel : 'vacia';
    const cls = { bueno: 'tire-good', revisar: 'tire-warn', critico: 'tire-bad', 'sin-dato': 'tire-good', vacia: 'tire-empty' }[nivel];
    const etiqueta = p.codigo + ', ' + p.nombre + ': ' + (x ? x.l.codigo + ', labrado ' + (x.vida.labrado != null ? UI.dec(x.vida.labrado, 1) + ' mm' : 'sin dato') : 'sin llanta, toca para instalar');
    return '<g class="tire ' + cls + '" role="button" tabindex="0" aria-label="' + esc(etiqueta) + '" data-fc-llanta="' + esc(x ? x.l.id : '') + '" data-fc-pos="' + esc(p.codigo) + '">' +
      '<title>' + esc(etiqueta) + '</title><rect x="' + (cx - w / 2) + '" y="' + (cy - h / 2) + '" width="' + w + '" height="' + h + '" rx="6"/>' +
      '<text x="' + cx + '" y="' + (cy + (horizontal ? 4 : 44)) + '" text-anchor="middle" class="tire-code">' + esc(horizontal ? (x ? (x.vida.labrado != null ? UI.dec(x.vida.labrado, 0) + ' mm' : '') : '+') : p.codigo.replace(/^E\d-/, '')) + '</text>' +
      (!horizontal && x && x.vida.labrado != null ? '<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="tire-mm">' + UI.dec(x.vida.labrado, 0) + '</text>' : '') +
      '</g>';
  }

  /* ============================================================
     Tablero de la flota (en la vista principal de Vehículos)
     ============================================================ */
  function renderDashboard() {
    const kp = $('flota-kpis');
    if (!kp) return;
    const vehiculos = Core.getVehiculos();
    const ctxs = vehiculos.map(function (v) { return contexto(v.placa); });
    const porEstado = {};
    global.CTICOL_DATA.ESTADOS_VEHICULO.forEach(function (e) { porEstado[e] = 0; });
    vehiculos.forEach(function (v) { porEstado[v.estado] = (porEstado[v.estado] || 0) + 1; });
    let docsProx = 0, docsVen = 0, mantPend = 0, incAb = 0;
    const todasAlertas = [];
    ctxs.forEach(function (c) {
      c.docs.forEach(function (x) { if (x.e.clave === 'proximo' || x.e.clave === 'hoy') docsProx++; if (x.e.clave === 'vencido') docsVen++; });
      c.progs.forEach(function (x) { if (x.e.estado !== 'al-dia') mantPend++; });
      c.exp.incidentes.forEach(function (x) { if (['Reparado', 'Cerrado'].indexOf(x.estado) < 0) incAb++; });
      c.alertas.forEach(function (a) { todasAlertas.push(Object.assign({ placa: c.placa }, a)); });
    });
    const k = function (nombre, valor, nota, icono, lvl, accion) {
      return '<' + (accion ? 'button type="button" data-fc-accion="' + accion + '"' : 'div') + ' class="kpi fc-fleet-kpi' + (lvl ? ' fc-kpi--' + lvl : '') + '">' +
        '<span class="kpi-top"><span class="kpi-name">' + nombre + '</span><i class="bi ' + icono + '" aria-hidden="true"></i></span>' +
        '<span class="kpi-value">' + valor + '</span><span class="kpi-note">' + nota + '</span></' + (accion ? 'button' : 'div') + '>';
    };
    kp.innerHTML =
      k('Total de vehículos', vehiculos.length, 'En la flota', 'bi-truck') +
      k('Disponibles', porEstado['Disponible'] || 0, 'Listos para despacho', 'bi-check2-circle', 'good') +
      k('En operación', porEstado['En operación'] || 0, 'Con despacho en curso', 'bi-signpost-split') +
      k('En mantenimiento', porEstado['En mantenimiento'] || 0, 'En taller', 'bi-wrench-adjustable', (porEstado['En mantenimiento'] || 0) ? 'warning' : '') +
      k('Fuera de servicio', porEstado['Fuera de servicio'] || 0, 'No disponibles', 'bi-sign-stop', (porEstado['Fuera de servicio'] || 0) ? 'critical' : '') +
      k('Documentos por vencer', docsProx, 'En 30 días o menos', 'bi-calendar-event', docsProx ? 'warning' : 'good', 'filtro-alertas|documentos') +
      k('Documentos vencidos', docsVen, 'Según fechas registradas', 'bi-file-earmark-x', docsVen ? 'critical' : 'good', 'filtro-alertas|documentos') +
      k('Mantenimientos pendientes', mantPend, 'Vencidos o próximos', 'bi-tools', mantPend ? 'warning' : 'good', 'filtro-alertas|mantenimiento') +
      k('Incidentes abiertos', incAb, 'Sin cerrar', 'bi-exclamation-octagon', incAb ? 'warning' : 'good', 'filtro-alertas|incidentes');

    const f = dashFiltro;
    const alertasF = todasAlertas.filter(function (a) { return !f || a.tab === f; });
    $('flota-alertas').innerHTML = '<div class="chart-head"><div><h2>Alertas y novedades de la flota</h2><p>' +
      (f ? 'Mostrando solo ' + esc((TABS.find(function (t) { return t[0] === f; }) || [])[1] || '').toLowerCase() + '. <button type="button" class="btn btn-link p-0 align-baseline" data-fc-accion="filtro-alertas|">Ver todas</button>' : 'Lo que requiere atención, de lo más urgente a lo menos urgente.') + '</p></div>' +
      '<span class="fc-count">' + alertasF.length + '</span></div>' +
      listaAlertas(alertasF.slice(0, dashLim), true) +
      (alertasF.length > dashLim ? '<div class="more-row"><button type="button" class="btn btn-outline-navy btn-sm" data-fc-accion="mas-alertas">Ver todas (' + alertasF.length + ')</button></div>' : '');

    // Gráficos
    const mesesL = C.ultimosMeses(6);
    const grupos = [
      ['Combustible', ['Combustible'], '#24506B'], ['Mantenimiento y reparaciones', ['Mantenimiento', 'Reparaciones'], '#F36B21'], ['Llantas', ['Llantas'], '#C98A12'],
      ['Seguros y documentos', ['Seguros', 'Documentación'], '#2A8C99'], ['Peajes y otros', ['Peajes', 'Otros gastos operativos'], '#8794A1']
    ];
    const porMes = {};
    const galMes = {};
    const mantCat = {};
    ctxs.forEach(function (c) {
      Object.keys(c.costos.porMes).forEach(function (m) {
        porMes[m] = porMes[m] || {};
        Object.keys(c.costos.porMes[m]).forEach(function (cat) { porMes[m][cat] = (porMes[m][cat] || 0) + c.costos.porMes[m][cat]; });
      });
      Object.keys(c.comb.porMes).forEach(function (m) { galMes[m] = (galMes[m] || 0) + c.comb.porMes[m].galones; });
      c.exp.mantenimientos.forEach(function (m) { if (C.diasEntre(m.fecha, C.hoyISO()) <= 365) mantCat[m.categoria] = (mantCat[m.categoria] || 0) + 1; });
    });
    const totalEst = vehiculos.length || 1;
    $('flota-graficos').innerHTML =
      '<div class="col-lg-8"><section class="panel chart-panel"><div class="chart-head"><div><h2>Gastos mensuales de la flota</h2><p>Consolidados desde los expedientes, últimos 6 meses.</p></div></div>' +
        UI.barrasApiladas(mesesL.map(function (m) { return UI.nombreMes(m, true); }), grupos.map(function (g) {
          return { nombre: g[0], color: g[2], valores: mesesL.map(function (m) { return g[1].reduce(function (s, cat) { return s + ((porMes[m] || {})[cat] || 0); }, 0); }) };
        }), { titulo: 'Gastos mensuales de la flota', formato: UI.dinero, eje: UI.dineroCorto }) + '</section></div>' +
      '<div class="col-lg-4"><section class="panel chart-panel"><div class="chart-head"><div><h2>Estado operativo</h2><p>' + vehiculos.length + ' vehículos.</p></div></div>' +
        '<div class="fc-stack" role="img" aria-label="' + esc(Object.keys(porEstado).map(function (e) { return e + ': ' + porEstado[e]; }).join(', ')) + '">' + Object.keys(porEstado).filter(function (e) { return porEstado[e]; }).map(function (e) {
          return '<span style="width:' + (porEstado[e] / totalEst * 100) + '%;background:' + ESTADO_OP[e].color + '" title="' + esc(e + ': ' + porEstado[e]) + '"></span>';
        }).join('') + '</div>' +
        '<ul class="fc-stack-legend">' + Object.keys(porEstado).map(function (e) { return '<li><span class="sw" style="background:' + ESTADO_OP[e].color + '"></span>' + esc(e) + '<strong>' + porEstado[e] + '</strong></li>'; }).join('') + '</ul>' +
      '</section></div>' +
      '<div class="col-lg-4"><section class="panel chart-panel"><div class="chart-head"><div><h2>Consumo de combustible</h2><p>Galones de toda la flota por mes.</p></div></div>' +
        UI.barrasApiladas(mesesL.map(function (m) { return UI.nombreMes(m, true); }), [{ nombre: 'Galones', color: '#24506B', valores: mesesL.map(function (m) { return galMes[m] || 0; }) }], { titulo: 'Galones por mes', formato: function (v) { return UI.n0(v) + ' gal'; }, eje: UI.n0, angosto: true }) +
      '</section></div>' +
      '<div class="col-lg-4"><section class="panel chart-panel"><div class="chart-head"><div><h2>Mantenimientos por categoría</h2><p>Últimos 12 meses.</p></div></div>' +
        UI.barrasH(Object.keys(mantCat).sort(function (a, b) { return mantCat[b] - mantCat[a]; }).slice(0, 7).map(function (c) { return { label: esc(c), valor: mantCat[c], color: '#F36B21' }; }), UI.n0, 'Sin mantenimientos en los últimos 12 meses.') +
      '</section></div>' +
      '<div class="col-lg-4"><section class="panel chart-panel"><div class="chart-head"><div><h2>Costos por vehículo</h2><p>Gasto acumulado y costo por km.</p></div></div>' +
        UI.barrasH(ctxs.filter(function (c) { return c.costos.total > 0; }).sort(function (a, b) { return b.costos.total - a.costos.total; }).map(function (c) {
          return { label: '<button type="button" class="plate-btn" data-fc-accion="abrir-exp|' + esc(c.placa) + '|costos"><span class="plate plate--sm">' + esc(c.placa) + '</span></button>', valor: c.costos.total, color: '#24506B', nota: c.costos.costoKm ? UI.dinero(c.costos.costoKm) + ' por km, ' + UI.dec(c.comb.rendimientoPromedio, 1) + ' km/gal' : 'Sin km suficientes' };
        }), UI.dineroCorto, 'Aún no hay gastos registrados.') +
      '</section></div>';
  }
  let dashFiltro = '';
  let dashLim = 6;

  /** Celda de alertas para la tabla de vehículos. */
  function resumenAlertas(placa) {
    const c = contexto(placa);
    const crit = c.alertas.filter(function (a) { return a.nivel === 'critical'; }).length;
    const war = c.alertas.length - crit;
    if (!c.alertas.length) return '<span class="op-badge op-ok">Al día</span>';
    return '<button type="button" class="fc-alert-cell" data-fc-accion="abrir-exp|' + esc(placa) + '|resumen">' +
      (crit ? '<span class="fc-st fc-st--bad">' + crit + (crit === 1 ? ' crítica' : ' críticas') + '</span>' : '') +
      (war ? '<span class="fc-st fc-st--warn">' + war + (war === 1 ? ' aviso' : ' avisos') + '</span>' : '') +
      '<span class="td-sub">' + esc(c.alertas[0].texto.length > 48 ? c.alertas[0].texto.slice(0, 47) + '…' : c.alertas[0].texto) + '</span></button>';
  }

  /* ============================================================
     Eventos
     ============================================================ */
  function imprimir(tab) {
    if (tab && tab !== st.tab) { st.tab = tab; render(); }
    document.body.classList.add('printing-exp');
    setTimeout(function () { global.print(); }, 50);
  }
  global.addEventListener('afterprint', function () { document.body.classList.remove('printing-exp'); });

  function exportarLinea() {
    const ev = C.lineaDeTiempo(ctx.exp, ctx.exp.envios).filter(function (e) { return !st.linea.off[e.tipo]; });
    UI.descargarCSV('cticol-fleetcare-' + st.placa.replace(' ', '') + '-expediente', ['Fecha', 'Tipo', 'Acontecimiento', 'Detalle', 'Km', 'Valor'],
      ev.map(function (e) { return [String(e.fecha).replace('T', ' '), TIPOS_EV[e.tipo][0], e.titulo, e.detalle, e.km == null ? '' : e.km, e.valor ? Math.round(e.valor) : '']; }));
    UI.toast('Expediente exportado: ' + ev.length + ' acontecimientos.', 'ok');
  }

  function accion(nombre, a, b) {
    switch (nombre) {
      case 'renovar': renovarDocumento(a); break;
      case 'evento-llanta': eventoLlanta(a); break;
      case 'retirar-llanta': retirarLlanta(a); break;
      case 'borrar-evento':
        UI.confirmar('Eliminar evento de llanta', '¿Eliminar este evento? Si era una rotación, la llanta vuelve a su posición anterior.', 'Eliminar', function () { S.eliminarEventoLlanta(a, b); UI.toast('Evento eliminado.', 'ok'); });
        break;
      case 'borrar-lectura':
        UI.confirmar('Eliminar lectura de kilometraje', '¿Eliminar esta lectura? El kilometraje actual se recalcula con los demás registros.', 'Eliminar', function () { S.eliminar('lecturas', a); UI.toast('Lectura eliminada.', 'ok'); });
        break;
      case 'pasar-mantenimiento': {
        const v = Core.getVehiculo(st.placa);
        if (v) { Core.guardarVehiculo(Object.assign({}, v, { estado: 'En mantenimiento' }), v.placa); UI.ocultarModal('modal-fc-detalle'); UI.toast(v.placa + ' pasó a mantenimiento. No se podrá asignar a despachos hasta que vuelva a estar disponible.', 'alerta'); refrescarTodo(); }
        break;
      }
      case 'km': actualizarKm(); break;
      case 'ficha': editarFicha(); break;
      case 'asignar': asignarConductor(); break;
      case 'editar-vehiculo': if (global.CTICOLAdmin && global.CTICOLAdmin.abrirVehiculo) global.CTICOLAdmin.abrirVehiculo(st.placa); break;
      case 'hoja': if (global.CTICOLReportes) global.CTICOLReportes.abrirHoja(st.placa); break;
      case 'tab': irTab(a); break;
      case 'abrir-exp': abrir(a, b || 'resumen'); break;
      case 'csv-linea': exportarLinea(); break;
      case 'imprimir': imprimir(a); break;
      case 'mas-linea': st.linea.lim += 60; $('fc-tl').innerHTML = lineaFiltrada(); break;
      case 'mas-alertas': dashLim = 999; renderDashboard(); break;
      case 'filtro-alertas': dashFiltro = a || ''; dashLim = 6; renderDashboard(); $('flota-alertas').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); break;
      case 'volver': cerrar(); break;
    }
  }

  function irTab(tab) {
    if (!PANEL[tab]) return;
    st.tab = tab;
    history.replaceState(null, '', '#expediente/' + encodeURIComponent(st.placa) + (tab !== 'resumen' ? '/' + tab : ''));
    render();
    const b = $('exp-tab-' + tab);
    if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }

  function iniciar() {
    document.addEventListener('click', function (ev) {
      const t = ev.target;
      let el;
      if ((el = t.closest('[data-fc-tab]'))) { irTab(el.dataset.fcTab); return; }
      if ((el = t.closest('[data-fc-nuevo]'))) { abrirRegistro(el.dataset.fcNuevo); return; }
      if ((el = t.closest('[data-fc-ver]'))) { const p = el.dataset.fcVer.split('|'); verDetalle(p[0], p.slice(1).join('|')); return; }
      if ((el = t.closest('[data-fc-editar]'))) { const p = el.dataset.fcEditar.split('|'); abrirRegistro(p[0], p.slice(1).join('|')); return; }
      if ((el = t.closest('[data-fc-eliminar]'))) { const p = el.dataset.fcEliminar.split('|'); eliminar(p[0], p.slice(1).join('|')); return; }
      if ((el = t.closest('[data-fc-csv]'))) { UI.exportarLista(cfg(el.dataset.fcCsv), 'cticol-fleetcare-' + String(st.placa).replace(' ', '')); return; }
      if ((el = t.closest('[data-fc-ev]'))) { verEvento(Number(el.dataset.fcEv)); return; }
      if ((el = t.closest('[data-fc-tl-tipo]'))) {
        const k = el.dataset.fcTlTipo;
        st.linea.off[k] = !st.linea.off[k];
        el.classList.toggle('is-on', !st.linea.off[k]);
        el.setAttribute('aria-pressed', String(!st.linea.off[k]));
        $('fc-tl').innerHTML = lineaFiltrada();
        return;
      }
      if ((el = t.closest('.tire[data-fc-pos]'))) { clickLlanta(el); return; }
      if ((el = t.closest('[data-fc-accion]'))) { const p = el.dataset.fcAccion.split('|'); accion(p[0], p[1], p[2]); }
    });
    document.addEventListener('keydown', function (ev) {
      const el = ev.target.closest && ev.target.closest('.tire[data-fc-pos]');
      if (el && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); clickLlanta(el); return; }
      // Navegación con flechas entre pestañas.
      if (ev.target.classList && ev.target.classList.contains('exp-tab') && (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft')) {
        const i = TABS.findIndex(function (x) { return x[0] === st.tab; });
        const j = (i + (ev.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
        irTab(TABS[j][0]);
      }
    });
    document.addEventListener('input', function (ev) {
      const t = ev.target;
      if (t.dataset.fcQ) { const c = cfg(t.dataset.fcQ); UI.estadoLista(c).q = t.value; UI.pintarFilas(c); }
      if (t.hasAttribute('data-fc-tl-q')) { st.linea.q = t.value; $('fc-tl').innerHTML = lineaFiltrada(); }
    });
    document.addEventListener('change', function (ev) {
      const t = ev.target;
      if (t.dataset.fcFiltro) { const p = t.dataset.fcFiltro.split('|'); const c = cfg(p[0]); UI.estadoLista(c).filtros[p[1]] = t.value; UI.pintarFilas(c); }
      if (t.dataset.fcOrden) { const c = cfg(t.dataset.fcOrden); UI.estadoLista(c).orden = t.value; UI.pintarFilas(c); }
      if (t.hasAttribute('data-fc-tl-orden')) { st.linea.orden = t.value; $('fc-tl').innerHTML = lineaFiltrada(); }
      if (t.hasAttribute('data-fc-estado')) {
        const v = Core.getVehiculo(st.placa);
        if (!v) return;
        const nuevo = t.value;
        const activos = Core.getEnvios().filter(function (e) { return e.vehiculo === v.placa && ['transito', 'destino', 'novedad'].indexOf(e.estado) >= 0; });
        if ((nuevo === 'En mantenimiento' || nuevo === 'Fuera de servicio') && activos.length) {
          UI.toast('Atención: ' + v.placa + ' tiene ' + activos.length + ' despacho(s) en curso. Reasígnalos desde Despachos si el vehículo no puede continuar.', 'alerta');
        }
        Core.guardarVehiculo(Object.assign({}, v, { estado: nuevo }), v.placa);
        UI.toast('Estado de ' + v.placa + ': ' + nuevo + '.', 'ok');
        refrescarTodo();
      }
      if (t.id === 'exp-selector') abrir(t.value, st.tab);
    });
    $('exp-volver').addEventListener('click', cerrar);

    S.alCambiar(refrescarTodo);
    Core.alRenombrarPlaca(function (a, b) { if (st.placa === a) { st.placa = b; history.replaceState(null, '', '#expediente/' + encodeURIComponent(b)); } });
  }

  function clickLlanta(el) {
    if (el.dataset.fcLlanta) verDetalle('llantas', el.dataset.fcLlanta);
    else abrirRegistro('llantas', null, { posicion: el.dataset.fcPos });
  }

  function refrescarTodo() {
    if (global.CTICOLAdmin && global.CTICOLAdmin.renderTodo) global.CTICOLAdmin.renderTodo();
    else { renderDashboard(); render(); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  global.CTICOLFleet = {
    abrir: abrir,
    cerrar: cerrar,
    /** Lo llama admin.js en cada render general. */
    refrescar: function () { renderDashboard(); render(); },
    resumenAlertas: resumenAlertas,
    abierto: function () { return !!st.placa && !$('vista-expediente').hidden; }
  };
})(window);
