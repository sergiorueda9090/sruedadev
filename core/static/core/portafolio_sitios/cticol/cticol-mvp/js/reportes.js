/**
 * CTICOL · Seguimiento de carga — Indicadores de operación
 * ------------------------------------------------------------
 * Calcula y presenta, a partir de los despachos guardados en LocalStorage:
 *  - Cumplimiento (entregas a tiempo vs con retraso) y tiempos de entrega.
 *  - Desempeño por vehículo y su hoja de vida (entregas, fallas e incidentes).
 *  - Reporte de novedades: qué pasó, cómo se resolvió, cuánto detuvo el envío.
 *  - Tiempos de cada despacho y tiempos por etapa (para el detalle).
 *  - Exportación CSV (para Excel) e impresión del informe.
 *
 * Definiciones (se muestran también en pantalla):
 *  - Duración total: de la solicitud registrada a la entrega.
 *  - Tiempo en ruta: del inicio del tránsito a la llegada a destino.
 *  - A tiempo: entregado antes de las 6:00 p. m. del día de entrega estimada.
 *  - Tiempo detenido: suma de la duración de las novedades.
 */
(function (global) {
  'use strict';

  const Store = global.CTICOLStore;
  const Fmt = global.CTICOLFmt;
  const D = global.CTICOL_DATA;
  const Sim = global.CTICOLSim;
  const esc = Fmt.esc;
  const H = 3600000;
  const $ = function (id) { return document.getElementById(id); };

  const COLOR = { aTiempo: '#1F5FD6', retraso: '#E8890C', barra: '#24506B' };
  const ICONO_NOV = {
    'Cierre vial': 'bi-sign-stop', 'Condiciones climáticas': 'bi-cloud-rain-heavy', 'Falla mecánica': 'bi-wrench-adjustable',
    'Retraso en cargue o descargue': 'bi-box-seam', 'Documentación': 'bi-file-earmark-text', 'Otra': 'bi-three-dots'
  };

  const estado = { dias: 90, placa: '', limNov: 8, limDes: 10, imprimir: false };

  /* ============================================================
     Cálculos
     ============================================================ */
  function t(iso) { return new Date(iso).getTime(); }
  function primero(e, est) { const h = e.historial.find(function (x) { return x.estado === est; }); return h ? t(h.fecha) : null; }
  function ultimo(e, est) { for (let i = e.historial.length - 1; i >= 0; i--) if (e.historial[i].estado === est) return t(e.historial[i].fecha); return null; }
  function plazo(e) {
    const p = String(e.fechaEntrega || '').split('-');
    return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2], 18, 0, 0).getTime() : null;
  }
  function horasNovedad(n) {
    const fin = n.fechaResuelta ? t(n.fechaResuelta) : Date.now();
    return Math.max(0, (fin - t(n.fecha)) / H);
  }

  /** Tiempo que el envío pasó en cada etapa (entre un movimiento y el siguiente). */
  function etapas(e) {
    const out = [];
    for (let i = 0; i < e.historial.length - 1; i++) {
      const a = e.historial[i], b = e.historial[i + 1];
      out.push({ estado: a.estado, desde: a.fecha, horas: Math.max(0, (t(b.fecha) - t(a.fecha)) / H), descripcion: a.descripcion });
    }
    return out;
  }

  /** Métricas de un despacho entregado. */
  function analizar(e) {
    const tReg = primero(e, 'registrada') || t(e.creado);
    const tEnt = ultimo(e, 'entregado');
    const tTra = primero(e, 'transito');
    const tDst = primero(e, 'destino');
    const lim = plazo(e);
    const retraso = lim && tEnt > lim ? (tEnt - lim) / H : 0;
    const pos = Sim.posicion(e);
    return {
      envio: e, tEnt: tEnt,
      total: (tEnt - tReg) / H,
      enRuta: tTra && tDst ? (tDst - tTra) / H : null,
      plazo: lim, retraso: retraso, aTiempo: retraso === 0,
      novedades: e.novedades,
      detenido: e.novedades.reduce(function (s, n) { return s + horasNovedad(n); }, 0),
      fallas: e.novedades.filter(function (n) { return n.tipo === 'Falla mecánica'; }).length,
      km: pos ? pos.kmTotal : 0
    };
  }

  function desde() { return estado.dias ? Date.now() - estado.dias * 24 * H : 0; }

  function datos() {
    const corte = desde();
    const envios = Store.getEnvios();
    const entregas = envios
      .filter(function (e) { return e.estado === 'entregado' && ultimo(e, 'entregado'); })
      .filter(function (e) { return !estado.placa || e.vehiculo === estado.placa; })
      .map(analizar)
      .filter(function (a) { return a.tEnt >= corte; })
      .sort(function (a, b) { return b.tEnt - a.tEnt; });
    const novedades = [];
    envios.forEach(function (e) {
      if (estado.placa && e.vehiculo !== estado.placa) return;
      e.novedades.forEach(function (n) { if (t(n.fecha) >= corte) novedades.push({ n: n, e: e }); });
    });
    novedades.sort(function (a, b) { return t(b.n.fecha) - t(a.n.fecha); });
    return { entregas: entregas, novedades: novedades };
  }

  function prom(lista, campo) {
    const v = lista.map(function (x) { return x[campo]; }).filter(function (x) { return x != null; });
    return v.length ? v.reduce(function (s, x) { return s + x; }, 0) / v.length : null;
  }

  function porVehiculo(entregas, novedades) {
    const mapa = {};
    Store.getVehiculos().forEach(function (v) { mapa[v.placa] = { v: v, entregas: [], novedades: [] }; });
    entregas.forEach(function (a) { if (mapa[a.envio.vehiculo]) mapa[a.envio.vehiculo].entregas.push(a); });
    novedades.forEach(function (x) { if (mapa[x.e.vehiculo]) mapa[x.e.vehiculo].novedades.push(x); });
    return Object.keys(mapa).map(function (k) {
      const r = mapa[k];
      const aT = r.entregas.filter(function (a) { return a.aTiempo; }).length;
      return {
        v: r.v, n: r.entregas.length,
        pctATiempo: r.entregas.length ? Math.round(aT / r.entregas.length * 100) : null,
        total: prom(r.entregas, 'total'), enRuta: prom(r.entregas, 'enRuta'),
        km: r.entregas.reduce(function (s, a) { return s + a.km; }, 0),
        novedades: r.novedades.length,
        fallas: r.novedades.filter(function (x) { return x.n.tipo === 'Falla mecánica'; }).length,
        detenido: r.novedades.reduce(function (s, x) { return s + horasNovedad(x.n); }, 0),
        ultima: r.novedades[0] || null
      };
    }).filter(function (r) { return !estado.placa || r.v.placa === estado.placa; })
      .sort(function (a, b) { return b.n - a.n; });
  }

  /* ============================================================
     Formato
     ============================================================ */
  function dur(h) {
    if (h == null || isNaN(h)) return '—';
    if (h < 1) return Math.round(h * 60) + ' min';
    const hr = Math.round(h);
    if (hr < 24) return hr + ' h';
    const d = Math.floor(hr / 24), r = hr - d * 24;
    return d + ' d' + (r ? ' ' + r + ' h' : '');
  }
  function num(n) { return new Intl.NumberFormat('es-CO').format(Math.round(n)); }
  function pct(n) { return n == null ? '—' : n + ' %'; }
  function nivel(p) { return p == null ? '' : p >= 90 ? 'good' : p >= 75 ? 'warning' : 'critical'; }
  function textoNivel(p) { return p == null ? '' : p >= 90 ? 'Bueno' : p >= 75 ? 'Aceptable' : 'Bajo'; }
  function resultado(a) {
    return a.aTiempo
      ? '<span class="res res--ok"><i class="bi bi-check-circle-fill" aria-hidden="true"></i>A tiempo</span>'
      : '<span class="res res--late"><i class="bi bi-clock-history" aria-hidden="true"></i>' + esc(dur(a.retraso)) + ' de retraso</span>';
  }
  function linkRemesa(r) { return '<button type="button" class="link-remesa link-remesa--sm" data-rep-detalle="' + esc(r) + '">' + esc(r) + '</button>'; }
  function placa(p) { return p ? '<span class="plate plate--sm">' + esc(p) + '</span>' : '<span class="td-muted">Sin asignar</span>'; }
  function tipoNov(tipo) { return '<span class="nov-type"><i class="bi ' + (ICONO_NOV[tipo] || 'bi-exclamation-triangle') + '" aria-hidden="true"></i>' + esc(tipo) + '</span>'; }

  /* ============================================================
     Render principal
     ============================================================ */
  function render() {
    const cont = $('rep-contenido');
    if (!cont) return;
    llenarVehiculos();
    pintarPeriodo();
    const d = datos();
    const etiquetaPeriodo = estado.dias ? 'últimos ' + estado.dias + ' días' : 'todo el histórico';
    $('rep-alcance').textContent = 'Mostrando ' + etiquetaPeriodo + (estado.placa ? ', vehículo ' + estado.placa : ', todos los vehículos') + '.';

    if (!d.entregas.length) {
      cont.innerHTML = '<div class="panel empty"><i class="bi bi-bar-chart" aria-hidden="true"></i>' +
        '<p>No hay entregas en el periodo elegido. Amplía el periodo o elige otro vehículo.</p>' +
        '<button type="button" class="btn btn-outline-navy btn-sm" data-rep-todo>Ver todo el histórico</button></div>';
      return;
    }

    const vehiculos = porVehiculo(d.entregas, d.novedades);
    cont.innerHTML =
      hallazgos(d, vehiculos) +
      kpis(d) +
      '<div class="row g-3 mb-3">' +
        '<div class="col-lg-7">' + graficoSemanas(d.entregas) + '</div>' +
        '<div class="col-lg-5">' + graficoTipos(d.novedades) + '</div>' +
      '</div>' +
      tablaVehiculos(vehiculos) +
      tablaNovedades(d) +
      tablaDespachos(d.entregas) +
      '<p class="report-notes"><strong>Cómo se calculan.</strong> Duración total: de la solicitud a la entrega. ' +
      'Tiempo en ruta: del inicio del tránsito a la llegada a destino. A tiempo: entregado antes de las 6:00 p. m. del día de entrega estimada. ' +
      'Tiempo detenido: suma de la duración de las novedades. Kilómetros aproximados sobre la ruta referencial.</p>';
  }

  /* ---------- Lo más importante (hallazgos automáticos) ---------- */
  function hallazgos(d, vehiculos) {
    const items = [];
    const n = d.entregas.length, aT = d.entregas.filter(function (a) { return a.aTiempo; }).length;
    const p = Math.round(aT / n * 100);
    items.push({ icono: p >= 90 ? 'bi-check-circle' : 'bi-exclamation-circle', nivel: nivel(p),
      texto: 'El <strong>' + p + ' %</strong> de las entregas llegó a tiempo (' + aT + ' de ' + n + ').' });

    const totalFallas = vehiculos.reduce(function (s, v) { return s + v.fallas; }, 0);
    if (totalFallas) {
      const top = vehiculos.slice().sort(function (a, b) { return b.fallas - a.fallas; })[0];
      if (!estado.placa && top.fallas >= 2 && top.fallas / totalFallas >= .4) {
        items.push({ icono: 'bi-wrench-adjustable', nivel: 'critical',
          texto: '<strong>' + esc(top.v.placa) + '</strong> concentra ' + top.fallas + ' de las ' + totalFallas + ' fallas mecánicas. Conviene revisar su plan de mantenimiento.' });
      } else {
        items.push({ icono: 'bi-wrench-adjustable', nivel: 'warning', texto: totalFallas === 1 ? 'Se registró <strong>1</strong> falla mecánica en el periodo.' : 'Se registraron <strong>' + totalFallas + '</strong> fallas mecánicas en el periodo.' });
      }
    }

    const horasTipo = {};
    let horasTot = 0;
    d.novedades.forEach(function (x) { const h = horasNovedad(x.n); horasTipo[x.n.tipo] = (horasTipo[x.n.tipo] || 0) + h; horasTot += h; });
    const tipoTop = Object.keys(horasTipo).sort(function (a, b) { return horasTipo[b] - horasTipo[a]; })[0];
    if (tipoTop && horasTot > 0) {
      items.push({ icono: ICONO_NOV[tipoTop] || 'bi-exclamation-triangle', nivel: 'warning',
        texto: 'La causa que más tiempo detuvo los envíos fue <strong>' + esc(tipoTop.toLowerCase()) + '</strong>: ' + Math.round(horasTipo[tipoTop] / horasTot * 100) + ' % del tiempo detenido (' + dur(horasTipo[tipoTop]) + ').' });
    }

    const tardeRuta = {};
    d.entregas.filter(function (a) { return !a.aTiempo; }).forEach(function (a) {
      const k = a.envio.origen + ' a ' + a.envio.destino; tardeRuta[k] = (tardeRuta[k] || 0) + 1;
    });
    const rutaTop = Object.keys(tardeRuta).sort(function (a, b) { return tardeRuta[b] - tardeRuta[a]; })[0];
    if (rutaTop && tardeRuta[rutaTop] >= 2) {
      items.push({ icono: 'bi-signpost-split', nivel: 'warning',
        texto: 'La ruta <strong>' + esc(rutaTop) + '</strong> acumula ' + tardeRuta[rutaTop] + ' de las ' + (n - aT) + ' entregas con retraso.' });
    }

    return '<section class="insights" aria-labelledby="t-hallazgos"><h2 id="t-hallazgos">Lo más importante</h2><ul>' +
      items.slice(0, 4).map(function (i) {
        return '<li class="lvl-' + i.nivel + '"><i class="bi ' + i.icono + '" aria-hidden="true"></i><span>' + i.texto + '</span></li>';
      }).join('') + '</ul></section>';
  }

  /* ---------- Indicadores ---------- */
  function kpis(d) {
    const n = d.entregas.length;
    const aT = d.entregas.filter(function (a) { return a.aTiempo; }).length;
    const p = Math.round(aT / n * 100);
    const tarde = d.entregas.filter(function (a) { return !a.aTiempo; });
    const fallas = d.novedades.filter(function (x) { return x.n.tipo === 'Falla mecánica'; });
    const vehFallas = {}; fallas.forEach(function (x) { vehFallas[x.e.vehiculo] = 1; });
    const detenido = d.novedades.reduce(function (s, x) { return s + horasNovedad(x.n); }, 0);
    const afectados = {}; d.novedades.forEach(function (x) { afectados[x.e.remesa] = 1; });

    return '<div class="rep-kpis">' +
      '<div class="rep-kpi rep-kpi--hero">' +
        '<p class="rep-kpi-label">Entregas a tiempo</p>' +
        '<p class="rep-kpi-value">' + p + ' %</p>' +
        '<span class="meter meter--' + nivel(p) + '" aria-hidden="true"><span style="width:' + p + '%"></span></span>' +
        '<p class="rep-kpi-note"><span class="lvl-text lvl-' + nivel(p) + '">' + textoNivel(p) + '</span>, ' + aT + ' de ' + n + ' entregas. Meta sugerida: 90 %.</p>' +
      '</div>' +
      tile('Entregas completadas', num(n), 'En el periodo') +
      tile('Tiempo promedio de entrega', dur(prom(d.entregas, 'total')), 'En ruta: ' + dur(prom(d.entregas, 'enRuta'))) +
      tile('Retraso promedio', tarde.length ? dur(prom(tarde, 'retraso')) : '0 h', tarde.length ? 'En las ' + tarde.length + ' entregas tardías' : 'Sin entregas tardías') +
      tile('Novedades', num(d.novedades.length), Object.keys(afectados).length + ' envíos afectados, ' + dur(detenido) + ' detenidos') +
      tile('Fallas mecánicas', num(fallas.length), fallas.length ? 'En ' + Object.keys(vehFallas).length + ' vehículo(s)' : 'Sin fallas reportadas') +
    '</div>';
  }
  function tile(label, valor, nota) {
    return '<div class="rep-kpi"><p class="rep-kpi-label">' + label + '</p><p class="rep-kpi-value">' + valor + '</p><p class="rep-kpi-note">' + nota + '</p></div>';
  }

  /* ---------- Gráfico: entregas por semana (columnas apiladas) ---------- */
  function lunes(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); }

  function graficoSemanas(entregas) {
    const fin = lunes(Date.now());
    const ini = lunes(Math.min.apply(null, entregas.map(function (a) { return a.tEnt; })));
    const semanas = [];
    for (let s = ini; s <= fin; s += 7 * 24 * H) {
      const ss = lunes(s + 12 * H); // tolera cambios de horario
      if (semanas.length && semanas[semanas.length - 1].ini === ss) continue;
      semanas.push({ ini: ss, ok: 0, tarde: 0 });
    }
    entregas.forEach(function (a) {
      const w = semanas.find(function (s) { return s.ini === lunes(a.tEnt); });
      if (w) { if (a.aTiempo) w.ok++; else w.tarde++; }
    });

    const W = 640, Hh = 230, ml = 30, mr = 8, mt = 14, mb = 30;
    const max = Math.max(1, Math.max.apply(null, semanas.map(function (s) { return s.ok + s.tarde; })));
    const paso = max <= 5 ? 1 : max <= 10 ? 2 : 5;
    const tope = Math.ceil(max / paso) * paso;
    const y = function (v) { return mt + (Hh - mt - mb) * (1 - v / tope); };
    const banda = (W - ml - mr) / semanas.length;
    const ancho = Math.min(24, banda * .62);
    const fmtSemana = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' });
    const cadaN = Math.ceil(semanas.length / 7);

    let svg = '';
    for (let v = 0; v <= tope; v += paso) {
      svg += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="grid"/>' +
        '<text x="' + (ml - 8) + '" y="' + (y(v) + 4) + '" class="tick" text-anchor="end">' + v + '</text>';
    }
    semanas.forEach(function (s, i) {
      const cx = ml + banda * i + banda / 2, x = cx - ancho / 2;
      const hOk = y(0) - y(s.ok), hT = y(0) - y(s.tarde);
      if (s.ok) svg += barra(x, y(s.ok), ancho, hOk, COLOR.aTiempo, !s.tarde);
      if (s.tarde) svg += barra(x, y(s.ok + s.tarde), ancho, hT - (s.ok ? 2 : 0), COLOR.retraso, true);
      const etiqueta = fmtSemana.format(new Date(s.ini)).replace('.', '');
      if (i % cadaN === 0) svg += '<text x="' + cx + '" y="' + (Hh - 10) + '" class="tick" text-anchor="middle">' + etiqueta + '</text>';
      svg += '<rect class="hit" x="' + (ml + banda * i) + '" y="' + mt + '" width="' + banda + '" height="' + (Hh - mt - mb) + '" tabindex="0" ' +
        'data-tip="' + esc('<strong>Semana del ' + etiqueta + '</strong><br><span class="sw" style="background:' + COLOR.aTiempo + '"></span>A tiempo: ' + s.ok + '<br><span class="sw" style="background:' + COLOR.retraso + '"></span>Con retraso: ' + s.tarde) + '" ' +
        'aria-label="Semana del ' + etiqueta + ': ' + s.ok + ' a tiempo, ' + s.tarde + ' con retraso"/>';
    });
    svg += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y(0) + '" y2="' + y(0) + '" class="axis"/>';

    return '<section class="panel chart-panel" aria-labelledby="t-semanas">' +
      '<div class="chart-head"><div><h2 id="t-semanas">Entregas por semana</h2><p>Cuántas llegaron a tiempo y cuántas con retraso.</p></div>' +
      '<ul class="legend"><li><span class="sw" style="background:' + COLOR.aTiempo + '"></span>A tiempo</li><li><span class="sw" style="background:' + COLOR.retraso + '"></span>Con retraso</li></ul></div>' +
      '<div class="chart-wrap"><svg viewBox="0 0 ' + W + ' ' + Hh + '" class="chart" role="img" aria-label="Gráfico de entregas por semana, a tiempo y con retraso">' + svg + '</svg>' +
      '<div class="chart-tip" role="tooltip" hidden></div></div></section>';
  }

  /** Barra con extremo superior redondeado (4px) y base recta. */
  function barra(x, yTop, w, h, color, redondo) {
    if (h <= 0) return '';
    const r = redondo ? Math.min(4, h, w / 2) : 0;
    return '<path fill="' + color + '" d="M' + x + ',' + (yTop + h) + ' V' + (yTop + r) + ' Q' + x + ',' + yTop + ' ' + (x + r) + ',' + yTop +
      ' H' + (x + w - r) + ' Q' + (x + w) + ',' + yTop + ' ' + (x + w) + ',' + (yTop + r) + ' V' + (yTop + h) + ' Z"/>';
  }

  /* ---------- Gráfico: novedades por tipo (barras horizontales) ---------- */
  function graficoTipos(novedades) {
    const tipos = {};
    novedades.forEach(function (x) {
      const k = x.n.tipo;
      tipos[k] = tipos[k] || { n: 0, h: 0 };
      tipos[k].n++; tipos[k].h += horasNovedad(x.n);
    });
    const lista = Object.keys(tipos).map(function (k) { return { tipo: k, n: tipos[k].n, h: tipos[k].h }; })
      .sort(function (a, b) { return b.n - a.n || b.h - a.h; });
    const max = lista.length ? lista[0].n : 1;
    return '<section class="panel chart-panel" aria-labelledby="t-tipos">' +
      '<div class="chart-head"><div><h2 id="t-tipos">Novedades por tipo</h2><p>Cantidad de novedades y tiempo que detuvieron los envíos.</p></div></div>' +
      (lista.length ? '<ul class="hbars">' + lista.map(function (r) {
        return '<li><span class="hbar-label">' + tipoNov(r.tipo) + '</span>' +
          '<span class="hbar-track"><span class="hbar" style="width:' + Math.max(4, r.n / max * 100) + '%;background:' + COLOR.barra + '"></span>' +
          '<span class="hbar-value">' + r.n + '</span></span>' +
          '<span class="hbar-sub">' + dur(r.h) + ' detenidos</span></li>';
      }).join('') + '</ul>'
        : '<p class="td-muted">Sin novedades en el periodo.</p>') +
    '</section>';
  }

  /* ---------- Tabla: desempeño por vehículo ---------- */
  function tablaVehiculos(vs) {
    return '<section class="panel table-panel mb-3" aria-labelledby="t-rep-veh">' +
      '<div class="section-head"><h2 id="t-rep-veh">Desempeño por vehículo</h2><p>Abre la hoja de vida para ver cada entrega, falla e incidente.</p></div>' +
      '<div class="table-responsive"><table class="table align-middle mb-0 rep-table"><thead><tr>' +
        '<th scope="col">Vehículo</th><th scope="col" class="num">Entregas</th><th scope="col">A tiempo</th>' +
        '<th scope="col" class="num">Prom. entrega</th><th scope="col" class="num col-opt">Prom. en ruta</th><th scope="col" class="num col-opt">Km aprox.</th>' +
        '<th scope="col" class="num">Novedades</th><th scope="col" class="num">Fallas mecánicas</th><th scope="col" class="num">Tiempo detenido</th><th scope="col" class="no-print"><span class="visually-hidden">Acciones</span></th>' +
      '</tr></thead><tbody>' +
      vs.map(function (r) {
        const alertas = [];
        if (r.fallas >= 3) alertas.push('<span class="flag flag--critical"><i class="bi bi-wrench-adjustable" aria-hidden="true"></i>Revisar mantenimiento</span>');
        if (r.pctATiempo != null && r.pctATiempo < 75 && r.n >= 3) alertas.push('<span class="flag flag--warning"><i class="bi bi-clock-history" aria-hidden="true"></i>Cumplimiento bajo</span>');
        return '<tr>' +
          '<td><button type="button" class="plate-btn" data-hoja="' + esc(r.v.placa) + '" aria-label="Hoja de vida de ' + esc(r.v.placa) + '">' + placa(r.v.placa) + '</button><span class="td-sub">' + esc(r.v.tipo) + ', ' + esc(r.v.conductor) + '</span>' + (alertas.length ? '<span class="flags">' + alertas.join('') + '</span>' : '') + '</td>' +
          '<td class="num">' + r.n + '</td>' +
          '<td>' + (r.pctATiempo == null ? '<span class="td-muted">Sin entregas</span>'
            : '<span class="meter-cell"><span class="meter meter--' + nivel(r.pctATiempo) + '" aria-hidden="true"><span style="width:' + r.pctATiempo + '%"></span></span><span class="meter-val">' + r.pctATiempo + ' %</span></span>') + '</td>' +
          '<td class="num">' + dur(r.total) + '</td><td class="num col-opt">' + dur(r.enRuta) + '</td><td class="num col-opt">' + num(r.km) + '</td>' +
          '<td class="num">' + r.novedades + '</td><td class="num' + (r.fallas >= 3 ? ' txt-critical' : '') + '">' + r.fallas + '</td><td class="num">' + (r.detenido ? dur(r.detenido) : '0 h') + '</td>' +
          '<td class="text-end no-print"><button type="button" class="btn btn-sm btn-outline-navy" data-hoja="' + esc(r.v.placa) + '" title="Ver hoja de vida de ' + esc(r.v.placa) + '"><i class="bi bi-journal-text" aria-hidden="true"></i><span class="visually-hidden">Hoja de vida de ' + esc(r.v.placa) + '</span></button></td>' +
        '</tr>';
      }).join('') + '</tbody></table></div></section>';
  }

  /* ---------- Tabla: reporte de novedades ---------- */
  function impacto(e) {
    if (e.estado !== 'entregado') return '<span class="td-muted">Envío en curso</span>';
    return resultado(analizar(e));
  }
  function tablaNovedades(d) {
    const lim = estado.imprimir ? Infinity : estado.limNov;
    const vis = d.novedades.slice(0, lim);
    return '<section class="panel table-panel mb-3" aria-labelledby="t-rep-nov">' +
      '<div class="section-head"><h2 id="t-rep-nov">Reporte de novedades</h2><p>Qué pasó en cada incidente, cómo se resolvió y cómo afectó la entrega.</p></div>' +
      (d.novedades.length ? '<div class="table-responsive"><table class="table align-middle mb-0 rep-table rep-table--wrap"><thead><tr>' +
        '<th scope="col">Fecha</th><th scope="col">Despacho</th><th scope="col">Tipo</th><th scope="col">Qué pasó</th>' +
        '<th scope="col" class="num">Tiempo detenido</th><th scope="col">Impacto en la entrega</th><th scope="col">Estado</th>' +
      '</tr></thead><tbody>' +
      vis.map(function (x) {
        const n = x.n, e = x.e;
        return '<tr' + (n.resuelta ? '' : ' class="row-alert"') + '>' +
          '<td class="nowrap">' + esc(Fmt.fechaHora(n.fecha)) + '</td>' +
          '<td class="nowrap">' + linkRemesa(e.remesa) + '<span class="td-sub">' + placa(e.vehiculo) + '</span></td>' +
          '<td class="nowrap">' + tipoNov(n.tipo) + '</td>' +
          '<td class="what">' + esc(n.descripcion) + (n.solucion ? '<span class="td-sub"><strong>Solución:</strong> ' + esc(n.solucion) + '</span>' : '') +
            '<span class="td-sub">' + esc(e.origen) + ' a ' + esc(e.destino) + '</span></td>' +
          '<td class="num">' + dur(horasNovedad(n)) + (n.resuelta ? '' : '<span class="td-sub">y contando</span>') + '</td>' +
          '<td class="nowrap">' + impacto(e) + '</td>' +
          '<td class="nowrap">' + (n.resuelta ? '<span class="res res--muted"><i class="bi bi-check2" aria-hidden="true"></i>Resuelta</span>' : '<span class="res res--open"><i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>Abierta</span>') + '</td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>' + masFilas(d.novedades.length, vis.length, 'nov')
        : '<p class="empty-inline">Sin novedades en el periodo.</p>') +
    '</section>';
  }

  /* ---------- Tabla: tiempos por despacho ---------- */
  function tablaDespachos(entregas) {
    const lim = estado.imprimir ? Infinity : estado.limDes;
    const vis = entregas.slice(0, lim);
    return '<section class="panel table-panel mb-3" aria-labelledby="t-rep-des">' +
      '<div class="section-head"><h2 id="t-rep-des">Tiempos de entrega por despacho</h2><p>Entrega estimada frente a entrega real. Abre un despacho para ver cuánto duró cada etapa.</p></div>' +
      '<div class="table-responsive"><table class="table align-middle mb-0 rep-table"><thead><tr>' +
        '<th scope="col">Remesa</th><th scope="col">Cliente</th><th scope="col">Ruta</th><th scope="col">Vehículo</th>' +
        '<th scope="col">Entrega estimada</th><th scope="col">Entrega real</th><th scope="col" class="num">Duración total</th><th scope="col" class="num col-opt">En ruta</th>' +
        '<th scope="col">Resultado</th><th scope="col" class="num">Novedades</th>' +
      '</tr></thead><tbody>' +
      vis.map(function (a) {
        const e = a.envio;
        return '<tr>' +
          '<td class="nowrap">' + linkRemesa(e.remesa) + '</td>' +
          '<td class="td-client">' + esc(e.cliente) + '</td>' +
          '<td class="route">' + esc(e.origen) + ' a ' + esc(e.destino) + '<span class="td-sub">' + esc(e.mercancia) + '</span></td>' +
          '<td>' + placa(e.vehiculo) + '</td>' +
          '<td class="nowrap">' + esc(Fmt.fecha(e.fechaEntrega)) + '</td>' +
          '<td class="nowrap">' + esc(Fmt.fechaHora(new Date(a.tEnt).toISOString())) + '</td>' +
          '<td class="num">' + dur(a.total) + '</td><td class="num col-opt">' + dur(a.enRuta) + '</td>' +
          '<td class="nowrap">' + resultado(a) + '</td>' +
          '<td class="num">' + (e.novedades.length ? e.novedades.length + '<span class="td-sub">' + esc(e.novedades.map(function (n) { return n.tipo; }).join(', ')) + '</span>' : '0') + '</td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>' + masFilas(entregas.length, vis.length, 'des') +
    '</section>';
  }

  function masFilas(total, visibles, cual) {
    if (visibles >= total) return '';
    return '<div class="more-row no-print"><button type="button" class="btn btn-outline-navy btn-sm" data-rep-mas="' + cual + '">Mostrar más</button>' +
      '<span class="td-muted">Mostrando ' + visibles + ' de ' + total + '</span></div>';
  }

  /* ============================================================
     Hoja de vida del vehículo
     ============================================================ */
  function abrirHoja(placaV) {
    const v = Store.getVehiculo(placaV);
    if (!v) return;
    const envios = Store.getEnvios().filter(function (e) { return e.vehiculo === placaV; });
    const entregas = envios.filter(function (e) { return e.estado === 'entregado' && ultimo(e, 'entregado'); }).map(analizar)
      .sort(function (a, b) { return b.tEnt - a.tEnt; });
    const incidentes = [];
    envios.forEach(function (e) { e.novedades.forEach(function (n) { incidentes.push({ n: n, e: e }); }); });
    incidentes.sort(function (a, b) { return t(b.n.fecha) - t(a.n.fecha); });
    const aT = entregas.filter(function (a) { return a.aTiempo; }).length;
    const p = entregas.length ? Math.round(aT / entregas.length * 100) : null;
    const fallas = incidentes.filter(function (x) { return x.n.tipo === 'Falla mecánica'; });
    const activo = Sim.despachoActivo(placaV, Store.getEnvios());

    $('t-modal-hoja').textContent = 'Hoja de vida del vehículo ' + v.placa;
    $('hoja-cuerpo').innerHTML =
      '<div class="sheet-head">' +
        '<span class="plate">' + esc(v.placa) + '</span>' +
        '<dl class="sheet-meta"><div><dt>Tipo</dt><dd>' + esc(v.tipo) + '</dd></div><div><dt>Conductor</dt><dd>' + esc(v.conductor) + '</dd></div>' +
        '<div><dt>Estado operativo</dt><dd>' + esc(v.estado) + '</dd></div>' +
        '<div><dt>Despacho actual</dt><dd>' + (activo ? linkRemesa(activo.remesa) : 'Ninguno') + '</dd></div></dl>' +
      '</div>' +
      (fallas.length >= 3 ? '<div class="notice notice--alert mb-3"><i class="bi bi-wrench-adjustable" aria-hidden="true"></i><div><p class="notice-title">Fallas mecánicas repetidas</p><p>Este vehículo registra ' + fallas.length + ' fallas mecánicas. Se recomienda una revisión preventiva completa antes de asignarle nuevos despachos.</p></div></div>' : '') +
      '<p class="sheet-scope">Todo el histórico registrado.</p>' +
      '<div class="rep-kpis rep-kpis--compact">' +
        tile('Entregas', num(entregas.length), entregas.length ? 'Última: ' + esc(Fmt.fecha(new Date(entregas[0].tEnt).toISOString().slice(0, 10))) : 'Sin entregas') +
        tile('A tiempo', pct(p), p == null ? '' : '<span class="lvl-text lvl-' + nivel(p) + '">' + textoNivel(p) + '</span>, ' + aT + ' de ' + entregas.length) +
        tile('Tiempo promedio de entrega', dur(prom(entregas, 'total')), 'En ruta: ' + dur(prom(entregas, 'enRuta'))) +
        tile('Km recorridos aprox.', num(entregas.reduce(function (s, a) { return s + a.km; }, 0)), 'En entregas completadas') +
        tile('Fallas mecánicas', num(fallas.length), incidentes.length + ' novedades en total') +
      '</div>' +
      '<div class="row g-4">' +
        '<div class="col-lg-6"><h3 class="detail-h">Fallas e incidentes</h3>' +
          (incidentes.length ? '<ol class="incidents">' + incidentes.map(function (x) {
            const n = x.n;
            return '<li class="' + (n.tipo === 'Falla mecánica' ? 'is-failure' : '') + '">' +
              '<span class="inc-icon"><i class="bi ' + (ICONO_NOV[n.tipo] || 'bi-exclamation-triangle') + '" aria-hidden="true"></i></span>' +
              '<div><p class="inc-title">' + esc(n.tipo) + ' <span class="inc-meta">' + esc(Fmt.fechaHora(n.fecha)) + ', ' + linkRemesa(x.e.remesa) + '</span></p>' +
              '<p>' + esc(n.descripcion) + '</p>' +
              (n.solucion ? '<p class="inc-sol"><strong>Solución:</strong> ' + esc(n.solucion) + '</p>' : '') +
              '<p class="inc-meta">Detuvo el envío ' + dur(horasNovedad(n)) + (n.resuelta ? '' : ', sigue abierta') + '.</p></div></li>';
          }).join('') + '</ol>' : '<p class="td-muted">Sin novedades registradas.</p>') +
        '</div>' +
        '<div class="col-lg-6"><h3 class="detail-h">Entregas</h3>' +
          (entregas.length ? '<div class="table-responsive"><table class="table table-sm align-middle rep-table"><thead><tr><th>Remesa</th><th>Ruta</th><th class="num">Duración</th><th>Resultado</th></tr></thead><tbody>' +
            entregas.map(function (a) {
              return '<tr><td>' + linkRemesa(a.envio.remesa) + '<span class="td-sub">' + esc(Fmt.fecha(new Date(a.tEnt).toISOString().slice(0, 10))) + '</span></td>' +
                '<td>' + esc(a.envio.origen) + ' a ' + esc(a.envio.destino) + '</td><td class="num">' + dur(a.total) + '</td><td class="nowrap">' + resultado(a) + '</td></tr>';
            }).join('') + '</tbody></table></div>' : '<p class="td-muted">Sin entregas registradas.</p>') +
        '</div>' +
      '</div>';
    bootstrap.Modal.getOrCreateInstance($('modal-hoja')).show();
  }

  /* ============================================================
     Tiempos por etapa (se muestra en el detalle del despacho)
     ============================================================ */
  function resumenTiempos(e) {
    const et = etapas(e);
    if (!et.length) return '';
    const max = Math.max.apply(null, et.map(function (x) { return x.horas; })) || 1;
    let cabecera;
    if (e.estado === 'entregado' && ultimo(e, 'entregado')) {
      const a = analizar(e);
      cabecera = '<p class="times-result">' + resultado(a) + '<span>Duración total ' + dur(a.total) + (a.enRuta != null ? ', en ruta ' + dur(a.enRuta) : '') + '</span></p>';
    } else {
      const h = (Date.now() - t(e.historial[0].fecha)) / H;
      cabecera = '<p class="times-result"><span class="res res--muted"><i class="bi bi-hourglass-split" aria-hidden="true"></i>En curso</span><span>' + dur(h) + ' desde la solicitud</span></p>';
    }
    return '<h3 class="detail-h">Tiempos por etapa</h3>' + cabecera +
      '<ul class="stage-times">' + et.map(function (x) {
        return '<li class="' + (x.estado === 'novedad' ? 'is-incident' : '') + '"><span class="st-name">' + esc(D.ESTADOS[x.estado].nombre) + '</span>' +
          '<span class="st-bar"><span style="width:' + Math.max(2, x.horas / max * 100) + '%"></span></span><span class="st-val">' + dur(x.horas) + '</span></li>';
      }).join('') + '</ul>';
  }

  /* ============================================================
     Exportar e imprimir
     ============================================================ */
  function exportarCSV() {
    const d = datos();
    const dec = function (h) { return h == null ? '' : (Math.round(h * 10) / 10).toString().replace('.', ','); };
    const fila = function (cols) { return cols.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(';'); };
    const lineas = [fila(['Remesa', 'Cliente', 'Origen', 'Destino', 'Tipo de mercancía', 'Vehículo', 'Conductor', 'Solicitud', 'Entrega estimada', 'Entrega real',
      'Duración total (h)', 'En ruta (h)', 'Resultado', 'Retraso (h)', 'Novedades', 'Tipos de novedad', 'Qué pasó', 'Tiempo detenido (h)', 'Km aprox.'])];
    d.entregas.forEach(function (a) {
      const e = a.envio, v = Store.getVehiculo(e.vehiculo);
      lineas.push(fila([e.remesa, e.cliente, e.origen, e.destino, e.mercancia, e.vehiculo, v ? v.conductor : '',
        Fmt.fechaHora(e.historial[0].fecha), e.fechaEntrega, Fmt.fechaHora(new Date(a.tEnt).toISOString()),
        dec(a.total), dec(a.enRuta), a.aTiempo ? 'A tiempo' : 'Con retraso', dec(a.retraso), e.novedades.length,
        e.novedades.map(function (n) { return n.tipo; }).join(', '),
        e.novedades.map(function (n) { return n.descripcion + (n.solucion ? ' Solución: ' + n.solucion : ''); }).join(' | '),
        dec(a.detenido), a.km]));
    });
    const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cticol-indicadores-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    global.CTICOLAdmin.toast('Informe exportado: ' + d.entregas.length + ' despachos en CSV para Excel.', 'ok');
  }

  function imprimir() {
    estado.imprimir = true;
    render();
    document.body.classList.add('printing-report');
    global.print();
  }
  global.addEventListener('afterprint', function () {
    if (!estado.imprimir) return;
    estado.imprimir = false;
    document.body.classList.remove('printing-report');
    render();
  });

  /* ============================================================
     Controles
     ============================================================ */
  function llenarVehiculos() {
    const sel = $('rep-vehiculo');
    const placas = Store.getVehiculos().map(function (v) { return v.placa; });
    if (estado.placa && placas.indexOf(estado.placa) < 0) estado.placa = '';
    sel.innerHTML = '<option value="">Todos los vehículos</option>' + Store.getVehiculos().map(function (v) {
      return '<option value="' + esc(v.placa) + '"' + (v.placa === estado.placa ? ' selected' : '') + '>' + esc(v.placa + ', ' + v.tipo) + '</option>';
    }).join('');
  }
  function pintarPeriodo() {
    $('rep-periodo').querySelectorAll('[data-dias]').forEach(function (b) {
      const on = Number(b.dataset.dias) === estado.dias;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function iniciar() {
    $('rep-periodo').addEventListener('click', function (ev) {
      const b = ev.target.closest('[data-dias]');
      if (!b) return;
      estado.dias = Number(b.dataset.dias); estado.limNov = 8; estado.limDes = 10;
      render();
    });
    $('rep-vehiculo').addEventListener('change', function () {
      estado.placa = this.value; estado.limNov = 8; estado.limDes = 10;
      render();
    });
    $('btn-csv').addEventListener('click', exportarCSV);
    $('btn-imprimir').addEventListener('click', imprimir);

    // Clics dentro del informe y de la hoja de vida.
    function clics(ev) {
      const det = ev.target.closest('[data-rep-detalle]');
      if (det) {
        const hoja = $('modal-hoja');
        if (hoja.classList.contains('show')) {
          hoja.addEventListener('hidden.bs.modal', function una() { hoja.removeEventListener('hidden.bs.modal', una); global.CTICOLAdmin.abrirDetalle(det.dataset.repDetalle); });
          bootstrap.Modal.getInstance(hoja).hide();
        } else {
          global.CTICOLAdmin.abrirDetalle(det.dataset.repDetalle);
        }
        return;
      }
      const hojaBtn = ev.target.closest('[data-hoja]');
      if (hojaBtn) { abrirHoja(hojaBtn.dataset.hoja); return; }
      const mas = ev.target.closest('[data-rep-mas]');
      if (mas) {
        if (mas.dataset.repMas === 'nov') estado.limNov += 10; else estado.limDes += 15;
        render();
        return;
      }
      if (ev.target.closest('[data-rep-todo]')) { estado.dias = 0; render(); }
    }
    $('rep-contenido').addEventListener('click', clics);
    $('hoja-cuerpo').addEventListener('click', clics);

    // Tooltip del gráfico semanal (mouse y teclado).
    function tip(ev, mostrar) {
      const hit = ev.target.closest && ev.target.closest('.hit');
      const wrap = hit && hit.closest('.chart-wrap');
      if (!wrap) return;
      const box = wrap.querySelector('.chart-tip');
      if (!mostrar) { box.hidden = true; wrap.querySelectorAll('.hit.is-on').forEach(function (h) { h.classList.remove('is-on'); }); return; }
      hit.classList.add('is-on');
      box.innerHTML = hit.getAttribute('data-tip');
      box.hidden = false;
      const r = hit.getBoundingClientRect(), w = wrap.getBoundingClientRect();
      let x = r.left - w.left + r.width / 2;
      x = Math.max(box.offsetWidth / 2, Math.min(w.width - box.offsetWidth / 2, x));
      box.style.left = x + 'px';
    }
    $('rep-contenido').addEventListener('mouseover', function (ev) { tip(ev, true); });
    $('rep-contenido').addEventListener('mouseout', function (ev) { tip(ev, false); });
    $('rep-contenido').addEventListener('focusin', function (ev) { tip(ev, true); });
    $('rep-contenido').addEventListener('focusout', function (ev) { tip(ev, false); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  /** Resumen histórico de un vehículo (para la tabla de la pestaña Vehículos). */
  function resumenVehiculo(placaV) {
    const envios = Store.getEnvios().filter(function (e) { return e.vehiculo === placaV; });
    const entregas = envios.filter(function (e) { return e.estado === 'entregado' && ultimo(e, 'entregado'); }).map(analizar);
    const aT = entregas.filter(function (a) { return a.aTiempo; }).length;
    const p = entregas.length ? Math.round(aT / entregas.length * 100) : null;
    let fallas = 0;
    envios.forEach(function (e) { e.novedades.forEach(function (n) { if (n.tipo === 'Falla mecánica') fallas++; }); });
    return { entregas: entregas.length, pct: p, nivel: nivel(p), fallas: fallas };
  }

  global.CTICOLReportes = { render: render, resumenTiempos: resumenTiempos, abrirHoja: abrirHoja, resumenVehiculo: resumenVehiculo };
})(window);
