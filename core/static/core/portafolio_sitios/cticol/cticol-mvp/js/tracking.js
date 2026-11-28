/**
 * CTICOL · Seguimiento de carga — Portal público (Módulo A)
 * ------------------------------------------------------------
 * - Consulta de remesas contra LocalStorage (vía CTICOLStore).
 * - Tarjeta de resumen, línea de tiempo "carretera", novedades y mapa referencial.
 * - Se actualiza sola cuando el panel administrativo modifica el envío
 *   en otra pestaña (evento `storage`).
 */
(function () {
  'use strict';

  const Store = window.CTICOLStore;
  const Fmt = window.CTICOLFmt;
  const ESTADOS = window.CTICOL_DATA.ESTADOS;
  const CIUDADES = window.CTICOL_DATA.CIUDADES;
  const Sim = window.CTICOLSim;
  const CTICOLMapa = window.CTICOLMapa;
  const esc = Fmt.esc;

  const form = document.getElementById('form-consulta');
  const input = document.getElementById('remesa');
  const errorEl = document.getElementById('remesa-error');
  const btn = document.getElementById('btn-consultar');
  const seccion = document.getElementById('resultado');
  const contenido = document.getElementById('resultado-contenido');
  const listaDemo = document.getElementById('codigos-demo');

  let remesaActual = null;   // remesa mostrada en pantalla
  let mapa = null;           // instancia de Leaflet reutilizable

  /* ============ Arranque ============ */
  pintarCodigosDemo();
  pintarLeyenda();

  // Permite enlazar directamente: rastreo.html?remesa=CTI-2026-00125
  const desdeUrl = new URLSearchParams(location.search).get('remesa');
  if (desdeUrl) {
    input.value = Store.normalizarRemesa(desdeUrl);
    consultar(input.value, { desplazar: true, inmediato: true });
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    consultar(input.value, { desplazar: true });
  });

  input.addEventListener('input', function () {
    if (errorEl.textContent) { errorEl.textContent = ''; input.classList.remove('is-invalid'); }
  });

  listaDemo.addEventListener('click', function (ev) {
    const b = ev.target.closest('[data-remesa]');
    if (!b) return;
    input.value = b.dataset.remesa;
    consultar(b.dataset.remesa, { desplazar: true });
  });

  contenido.addEventListener('click', function (ev) {
    if (ev.target.closest('[data-nueva-consulta]')) nuevaConsulta();
    const demo = ev.target.closest('[data-remesa]');
    if (demo) { input.value = demo.dataset.remesa; consultar(demo.dataset.remesa, { desplazar: true }); }
  });

  // Sincronización en vivo con el panel administrativo.
  Store.alCambiar(function () {
    pintarCodigosDemo();
    if (!remesaActual) return;
    const envio = Store.getEnvio(remesaActual);
    if (envio) {
      renderEnvio(envio);
      avisar('La información de ' + envio.remesa + ' se actualizó: ' + ESTADOS[envio.estado].nombre + '.');
    } else {
      renderNoEncontrado(remesaActual);
      avisar('El envío ' + remesaActual + ' ya no está disponible.');
    }
  });

  /* ============ Consulta ============ */
  function consultar(valor, opciones) {
    const codigo = Store.normalizarRemesa(valor);
    if (!codigo) {
      mostrarError('Escribe el número de remesa o manifiesto para consultar.');
      input.focus();
      return;
    }
    if (!/^[A-Z0-9-]{4,24}$/.test(codigo)) {
      mostrarError('El número solo puede tener letras, números y guiones. Ejemplo: CTI-2026-00125.');
      input.focus();
      return;
    }
    input.value = codigo;
    errorEl.textContent = '';
    input.classList.remove('is-invalid');

    // Pequeña espera para que la acción se sienta como una consulta.
    cargando(true);
    window.setTimeout(function () {
      cargando(false);
      let envio = null;
      try { envio = Store.getEnvio(codigo); } catch (err) { console.error(err); }
      remesaActual = codigo;
      history.replaceState(null, '', '?remesa=' + encodeURIComponent(codigo));
      if (envio) renderEnvio(envio); else renderNoEncontrado(codigo);
      if (opciones && opciones.desplazar) {
        seccion.scrollIntoView({ behavior: prefiereMenosMovimiento() ? 'auto' : 'smooth', block: 'start' });
        const titulo = contenido.querySelector('h2');
        if (titulo) titulo.focus({ preventScroll: true });
      }
    }, opciones && opciones.inmediato ? 0 : 450);
  }

  function nuevaConsulta() {
    remesaActual = null;
    seccion.hidden = true;
    contenido.innerHTML = '';
    input.value = '';
    history.replaceState(null, '', location.pathname);
    document.getElementById('consulta').scrollIntoView({ behavior: prefiereMenosMovimiento() ? 'auto' : 'smooth' });
    input.focus({ preventScroll: true });
  }

  function mostrarError(msg) {
    errorEl.textContent = msg;
    input.classList.add('is-invalid');
  }

  function cargando(si) {
    btn.disabled = si;
    btn.querySelector('.spinner-border').classList.toggle('d-none', !si);
    btn.querySelector('.btn-label').textContent = si ? 'Consultando' : 'Consultar envío';
  }

  /* ============ Render: envío encontrado ============ */
  function renderEnvio(e) {
    const estado = ESTADOS[e.estado];
    const vehiculo = e.vehiculo ? Store.getVehiculo(e.vehiculo) : null;
    const abiertas = e.novedades.filter(function (n) { return !n.resuelta; });
    const ultima = e.historial[e.historial.length - 1];

    let aviso = '';
    if (e.estado === 'entregado') {
      aviso =
        '<div class="notice notice--ok" role="status">' +
          '<i class="bi bi-patch-check-fill" aria-hidden="true"></i>' +
          '<div><p class="notice-title">Entrega confirmada</p>' +
          '<p>La mercancía fue entregada en ' + esc(e.destino) + ' (' + esc(Fmt.fechaHora(ultima.fecha)) + '). ' + esc(ultima.descripcion) + '</p></div>' +
        '</div>';
    } else if (abiertas.length) {
      const n = abiertas[abiertas.length - 1];
      aviso =
        '<div class="notice notice--alert" role="alert">' +
          '<i class="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>' +
          '<div><p class="notice-title">Este envío presenta una novedad: ' + esc(n.tipo.toLowerCase()) + '</p>' +
          '<p>' + esc(n.descripcion) + ' <span class="notice-time">(Reportada el ' + esc(Fmt.fechaHora(n.fecha)) + ')</span></p></div>' +
        '</div>';
    }

    contenido.innerHTML =
      '<div class="result-head">' +
        '<div>' +
          '<p class="result-kicker">Remesa</p>' +
          '<h2 class="result-code" tabindex="-1">' + esc(e.remesa) + '</h2>' +
          '<p class="result-route">' + esc(e.origen) + ' <i class="bi bi-arrow-right" aria-label="hacia"></i> ' + esc(e.destino) + '</p>' +
        '</div>' +
        '<div class="result-head-side">' +
          badgeEstado(e.estado, true) +
          '<button type="button" class="btn btn-outline-navy" data-nueva-consulta><i class="bi bi-search" aria-hidden="true"></i>Nueva consulta</button>' +
        '</div>' +
      '</div>' +
      aviso +
      '<div class="row g-4 mt-1">' +
        '<div class="col-lg-5">' +
          docRemesa(e, estado) +
          tarjetaVehiculo(vehiculo) +
          tarjetaNovedades(e) +
        '</div>' +
        '<div class="col-lg-7">' +
          '<div class="panel">' +
            '<h3 class="panel-title">Recorrido del envío</h3>' +
            '<p class="panel-sub">Movimientos registrados por el equipo de despachos, del más antiguo al más reciente.</p>' +
            lineaTiempo(e) +
          '</div>' +
        '</div>' +
      '</div>' +
      seccionMapa(e);

    seccion.hidden = false;
    pintarMapa(e);
  }

  function badgeEstado(clave, grande) {
    const s = ESTADOS[clave];
    return '<span class="status-badge status-' + clave + (grande ? ' status-badge--lg' : '') + '">' +
      '<i class="bi ' + s.icono + '" aria-hidden="true"></i>' + esc(s.nombre) + '</span>';
  }

  function docRemesa(e, estado) {
    function campo(etiqueta, valor, clase) {
      return '<div class="doc-field ' + (clase || '') + '"><dt>' + etiqueta + '</dt><dd>' + valor + '</dd></div>';
    }
    return '<article class="doc">' +
      '<header class="doc-head">' +
        '<span class="doc-head-name">Remesa terrestre de carga</span>' +
        '<span class="doc-head-co">CTICOL S.A.S.</span>' +
      '</header>' +
      '<dl class="doc-grid">' +
        campo('Número de seguimiento', '<span class="num">' + esc(e.remesa) + '</span>', 'doc-field--wide') +
        campo('Estado actual', '<i class="bi ' + estado.icono + ' me-1" aria-hidden="true"></i>' + esc(estado.nombre), 'doc-field--wide doc-field--status status-text-' + e.estado) +
        campo('Origen', esc(e.origen)) +
        campo('Destino', esc(e.destino)) +
        campo('Tipo de carga', esc(e.mercancia) + (e.detalleCarga ? '<small>' + esc(e.detalleCarga) + '</small>' : ''), 'doc-field--wide') +
        campo('Fecha de despacho', esc(Fmt.fecha(e.fechaDespacho))) +
        campo('Entrega estimada', esc(Fmt.fecha(e.fechaEntrega))) +
        campo('Última actualización', esc(Fmt.fechaHora(e.actualizado)) + '<small>' + esc(Fmt.relativo(e.actualizado)) + '</small>', 'doc-field--wide') +
      '</dl>' +
    '</article>';
  }

  function tarjetaVehiculo(v) {
    if (!v) {
      return '<div class="panel panel--compact mt-4"><h3 class="panel-title">Vehículo asignado</h3>' +
        '<p class="panel-empty"><i class="bi bi-hourglass-split" aria-hidden="true"></i>Estamos asignando el vehículo para este despacho.</p></div>';
    }
    return '<div class="panel panel--compact mt-4">' +
      '<h3 class="panel-title">Vehículo asignado</h3>' +
      '<div class="vehicle">' +
        '<span class="plate" aria-label="Placa ' + esc(v.placa) + '">' + esc(v.placa) + '</span>' +
        '<dl class="vehicle-data">' +
          '<div><dt>Tipo</dt><dd>' + esc(v.tipo) + '</dd></div>' +
          '<div><dt>Conductor</dt><dd>' + esc(v.conductor) + '</dd></div>' +
        '</dl>' +
      '</div>' +
    '</div>';
  }

  function tarjetaNovedades(e) {
    if (!e.novedades.length) return '';
    const items = e.novedades.slice().reverse().map(function (n) {
      return '<li class="' + (n.resuelta ? 'is-closed' : 'is-open') + '">' +
        '<div class="nov-top"><strong>' + esc(n.tipo) + '</strong>' +
        '<span class="nov-state">' + (n.resuelta ? 'Resuelta' : 'Abierta') + '</span></div>' +
        '<p>' + esc(n.descripcion) + '</p>' +
        (n.solucion ? '<p class="nov-sol"><strong>Solución:</strong> ' + esc(n.solucion) + '</p>' : '') +
        '<time datetime="' + esc(n.fecha) + '">' + esc(Fmt.fechaHora(n.fecha)) + '</time>' +
      '</li>';
    }).join('');
    return '<div class="panel panel--compact mt-4"><h3 class="panel-title">Novedades del transporte</h3><ul class="nov-list">' + items + '</ul></div>';
  }

  /* Línea de tiempo vertical con forma de carretera:
   * tramo recorrido = asfalto con demarcación; tramo pendiente = vía sin pavimentar. */
  function lineaTiempo(e) {
    const hist = e.historial;
    let maxOrden = 0;
    hist.forEach(function (h) { if (ESTADOS[h.estado].orden) maxOrden = Math.max(maxOrden, ESTADOS[h.estado].orden); });

    const items = hist.map(function (h, i) {
      const s = ESTADOS[h.estado];
      const actual = i === hist.length - 1;
      const clases = ['stop', 'is-done'];
      if (actual) clases.push('is-current');
      if (h.estado === 'novedad') clases.push('is-incident');
      return '<li class="' + clases.join(' ') + '"' + (actual ? ' aria-current="step"' : '') + '>' +
        '<span class="stop-mark"><i class="bi ' + s.icono + '" aria-hidden="true"></i></span>' +
        '<div class="stop-body">' +
          '<div class="stop-top"><h4>' + esc(s.nombre) + '</h4>' +
            (actual ? '<span class="stop-now">Estado actual</span>' : '') + '</div>' +
          '<time datetime="' + esc(h.fecha) + '">' + esc(Fmt.fechaHora(h.fecha)) + '</time>' +
          '<p>' + esc(h.descripcion) + '</p>' +
          (h.ubicacion ? '<p class="stop-place"><i class="bi bi-signpost-2" aria-hidden="true"></i>' + esc(h.ubicacion) + '</p>' : '') +
        '</div>' +
      '</li>';
    });

    if (e.estado !== 'entregado') {
      Object.keys(ESTADOS).forEach(function (k) {
        const s = ESTADOS[k];
        if (s.orden && s.orden > maxOrden) {
          items.push('<li class="stop is-pending">' +
            '<span class="stop-mark"><i class="bi ' + s.icono + '" aria-hidden="true"></i></span>' +
            '<div class="stop-body"><div class="stop-top"><h4>' + esc(s.nombre) + '</h4></div>' +
            '<p class="stop-pending">Pendiente</p></div></li>');
        }
      });
    }
    return '<ol class="road">' + items.join('') + '</ol>';
  }

  /* ============ Ubicación en el mapa (simulada) ============ */
  function seccionMapa(e) {
    return '<section class="track-map mt-4" aria-labelledby="t-mapa">' +
      '<header class="track-map-head"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i><h3 id="t-mapa">Ubicación en el mapa</h3>' +
        '<span class="sim-tag">Ubicación simulada</span></header>' +
      '<div class="track-map-grid">' +
        '<div class="map-box"><div id="mapa" class="map" role="img" aria-label="Mapa con la ruta de ' + esc(e.origen) + ' a ' + esc(e.destino) + ' y la ubicación simulada del vehículo"></div></div>' +
        '<dl class="track-stats" id="mapa-datos"></dl>' +
      '</div>' +
      '<p class="gps-note"><i class="bi bi-broadcast" aria-hidden="true"></i>La ubicación GPS en tiempo real estará disponible mediante integración con el proveedor de rastreo de CTICOL.</p>' +
    '</section>';
  }

  let seguimiento = null;
  let relojMapa = null;

  function pintarMapa(e) {
    const contenedor = document.getElementById('mapa');
    detenerMapa();
    if (!CTICOLMapa.disponible() || !CIUDADES[e.origen] || !CIUDADES[e.destino]) {
      contenedor.classList.add('map--fallback');
      contenedor.innerHTML = '<p><i class="bi bi-map" aria-hidden="true"></i>' +
        (CTICOLMapa.disponible() ? 'No hay coordenadas de referencia para esta ruta.' : 'El mapa necesita conexión a internet para cargarse.') +
        '<br><strong>' + esc(e.origen) + '</strong> hacia <strong>' + esc(e.destino) + '</strong></p>';
      datosMapa(Sim.posicion(e));
      return;
    }
    mapa = CTICOLMapa.crear(contenedor);
    seguimiento = CTICOLMapa.seguimiento(mapa, e);
    datosMapa(seguimiento && seguimiento.pos);
    window.setTimeout(function () { if (mapa) { mapa.invalidateSize(); seguimiento && seguimiento.encuadrar(); } }, 80);
    // La posición simulada avanza sola: se recalcula cada 5 segundos.
    relojMapa = window.setInterval(function () {
      const actual = remesaActual && Store.getEnvio(remesaActual);
      if (!actual || !seguimiento) return;
      datosMapa(seguimiento.actualizar(actual));
    }, 5000);
  }

  function detenerMapa() {
    if (relojMapa) { window.clearInterval(relojMapa); relojMapa = null; }
    if (mapa) { mapa.remove(); mapa = null; }
    seguimiento = null;
  }

  /** Panel de datos junto al mapa: estado del vehículo, avance, velocidad, último reporte. */
  function datosMapa(p) {
    const dl = document.getElementById('mapa-datos');
    if (!dl) return;
    if (!p) { dl.innerHTML = ''; return; }
    const pct = Math.round(p.avance * 100);
    const segs = Math.max(0, Math.round((Sim.ahora() - p.reporte) / 1000));
    dl.innerHTML =
      '<div><dt>Vehículo</dt><dd><span class="mode-dot mode-' + p.modo + '" aria-hidden="true"></span>' + esc(Sim.MODOS[p.modo]) + '</dd></div>' +
      '<div class="track-progress"><dt>Avance del recorrido</dt><dd><strong>' + pct + ' %</strong>' +
        '<span class="bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Avance del recorrido"><span style="width:' + pct + '%"></span></span>' +
        '<small>' + p.kmRecorridos + ' de ' + p.kmTotal + ' km aprox.</small></dd></div>' +
      '<div><dt>Velocidad</dt><dd>' + (p.modo === 'movimiento' ? p.velocidad + ' km/h' : 'Detenido') + '</dd></div>' +
      '<div><dt>Último reporte</dt><dd>' + esc(Fmt.hora(new Date(p.reporte).toISOString())) + '<small>' + (segs < 60 ? 'hace ' + segs + ' s' : esc(Fmt.relativo(new Date(p.reporte).toISOString()))) + '</small></dd></div>';
  }

  /* ============ Render: no encontrado ============ */
  function renderNoEncontrado(codigo) {
    const sugerencias = Store.getEnvios().filter(function (e) { return !e.historico; }).slice(0, 4).map(function (e) {
      return '<li><button type="button" class="code-chip" data-remesa="' + esc(e.remesa) + '">' + esc(e.remesa) + '</button></li>';
    }).join('');
    const formatoOk = Store.REGEX_REMESA.test(codigo);
    contenido.innerHTML =
      '<div class="not-found">' +
        '<span class="not-found-icon" aria-hidden="true"><i class="bi bi-search"></i></span>' +
        '<h2 tabindex="-1">No encontramos la remesa ' + esc(codigo) + '</h2>' +
        '<p>' + (formatoOk
          ? 'Revisa que el número coincida con el de tu documento. Si el despacho se registró hoy, puede tardar unos minutos en aparecer.'
          : 'Los números de remesa tienen el formato CTI-2026-00125. Revisa letras, guiones y la cantidad de dígitos.') + '</p>' +
        (sugerencias ? '<p class="not-found-try">Para la demostración puedes probar con:</p><ul class="demo-codes-list justify-content-center">' + sugerencias + '</ul>' : '') +
        '<button type="button" class="btn btn-outline-navy mt-3" data-nueva-consulta><i class="bi bi-search" aria-hidden="true"></i>Nueva consulta</button>' +
      '</div>';
    seccion.hidden = false;
    detenerMapa();
  }

  /* ============ Apoyos ============ */
  function pintarCodigosDemo() {
    // Solo los envíos en curso de la demostración, no el histórico de entregas.
    const envios = Store.getEnvios().filter(function (e) { return !e.historico; });
    if (!envios.length) {
      listaDemo.innerHTML = '<li class="demo-empty">No hay envíos de prueba. Restablécelos desde el panel administrativo.</li>';
      return;
    }
    listaDemo.innerHTML = envios.slice().sort(function (a, b) { return a.remesa.localeCompare(b.remesa); }).map(function (e) {
      return '<li><button type="button" class="code-chip" data-remesa="' + esc(e.remesa) + '">' +
        '<span class="code-chip-dot status-dot-' + e.estado + '" aria-hidden="true"></span>' + esc(e.remesa) +
        '<span class="visually-hidden">, ' + esc(ESTADOS[e.estado].nombre) + '</span></button></li>';
    }).join('');
  }

  function pintarLeyenda() {
    document.getElementById('leyenda-estados').innerHTML = Object.keys(ESTADOS).map(function (k) {
      const s = ESTADOS[k];
      return '<li>' + badgeEstado(k) + '<span>' + esc(s.descripcion) + '</span></li>';
    }).join('');
  }

  const toastEl = document.getElementById('toast-sync');
  function avisar(texto) {
    document.getElementById('toast-sync-text').textContent = texto;
    if (window.bootstrap) { window.bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 4000 }).show(); return; }
    // Sin Bootstrap JS (rastreo.html del sitio): se muestra con la clase .show de la hoja de Bootstrap
    toastEl.classList.add('show');
    clearTimeout(toastEl._oculta);
    toastEl._oculta = setTimeout(function () { toastEl.classList.remove('show'); }, 4000);
  }

  function prefiereMenosMovimiento() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
})();
