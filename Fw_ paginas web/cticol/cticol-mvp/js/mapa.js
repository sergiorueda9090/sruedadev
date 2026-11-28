/**
 * CTICOL · Seguimiento de carga — Mapas (Leaflet + OpenStreetMap)
 * ------------------------------------------------------------
 * Componente compartido por el portal y el panel:
 *  - Mapa base con proveedor de respaldo.
 *  - Seguimiento de un despacho: pin verde de origen, pin rojo de destino,
 *    ruta azul y camión en la ubicación SIMULADA (ver simulacion.js).
 *  - Vista de flota: todos los camiones con su placa.
 *  - Recuadro fijo que aclara que no es rastreo en tiempo real.
 */
(function (global) {
  'use strict';

  const Sim = global.CTICOLSim;
  const esc = global.CTICOLFmt.esc;
  const COLOR_RUTA = '#2F6FED';

  /* tile.openstreetmap.org bloquea las peticiones sin Referer (al abrir el HTML desde
   * el disco, file://). Se usa el espejo alemán de OSM y Esri como respaldo. */
  const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  const PROVEEDORES = [
    { url: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png', attr: OSM_ATTR },
    { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      attr: 'Mapa base &copy; Esri, HERE, Garmin, &copy; OpenStreetMap' }
  ];

  function disponible() { return typeof global.L !== 'undefined'; }

  function agregarTeselas(m, i, el) {
    const p = PROVEEDORES[i];
    if (!p) {
      const aviso = document.createElement('div');
      aviso.className = 'map-offline';
      aviso.innerHTML = '<i class="bi bi-map" aria-hidden="true"></i>El mapa base no está disponible. La ruta se muestra sin fondo.';
      el.appendChild(aviso);
      return;
    }
    let errores = 0, cargadas = 0;
    const capa = L.tileLayer(p.url, { maxZoom: 13, minZoom: 4, attribution: p.attr });
    capa.on('tileload', function () { cargadas++; });
    capa.on('tileerror', function () {
      if (++errores >= 3 && cargadas === 0 && m._loaded !== false) { m.removeLayer(capa); agregarTeselas(m, i + 1, el); }
    });
    capa.addTo(m);
  }

  /** Crea un mapa con el recuadro "No es rastreo en tiempo real". */
  function crear(el, opciones) {
    const m = L.map(el, Object.assign({ scrollWheelZoom: false, zoomControl: true }, opciones || {}));
    agregarTeselas(m, 0, el);
    const Info = L.Control.extend({
      options: { position: 'topright' },
      onAdd: function () {
        const d = L.DomUtil.create('div', 'map-info');
        d.innerHTML = 'Ruta referencial y ubicación simulada.<br>No es rastreo en tiempo real.';
        return d;
      }
    });
    m.addControl(new Info());
    m.setView([4.8, -74.3], 6);
    return m;
  }

  /* ---------- Íconos ---------- */
  function pin(color, titulo) {
    return L.divIcon({
      className: 'mk-pin', iconSize: [28, 38], iconAnchor: [14, 38], tooltipAnchor: [0, -34],
      html: '<svg viewBox="0 0 24 34" width="28" height="38" aria-hidden="true"><path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 34 12 34s12-13.2 12-22.1C24 5.3 18.6 0 12 0z" fill="' + color + '" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="4.4" fill="#fff"/></svg>' +
        '<span class="visually-hidden">' + esc(titulo) + '</span>'
    });
  }

  const COLOR_MODO = { movimiento: '#1F5FD6', origen: '#1F5FD6', destino: '#1F5FD6', detenido: '#D99A00', patio: '#7A8794', taller: '#7A8794' };

  function svgCamion(color) {
    return '<svg viewBox="0 0 42 28" width="42" height="28" aria-hidden="true">' +
      '<rect x="1.5" y="3" width="24" height="16" rx="2" fill="' + color + '" stroke="#fff" stroke-width="1.5"/>' +
      '<path d="M26.5 8.5h7.2l5.3 5.4v5.1H26.5z" fill="' + color + '" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M28.6 10.6h4.3l3.1 3.2h-7.4z" fill="#fff" opacity=".9"/>' +
      '<circle cx="9" cy="21.5" r="3.9" fill="#0B1928" stroke="#fff" stroke-width="1.6"/>' +
      '<circle cx="32" cy="21.5" r="3.9" fill="#0B1928" stroke="#fff" stroke-width="1.6"/></svg>';
  }

  /** Camión. `haciaOeste` voltea el dibujo para que mire hacia donde va. */
  function camion(modo, haciaOeste, placa, seleccionado) {
    const alerta = modo === 'detenido' ? '<span class="truck-alert" aria-hidden="true">!</span>' : '';
    return L.divIcon({
      className: 'mk-truck' + (seleccionado ? ' is-selected' : ''),
      iconSize: [42, 28], iconAnchor: [21, 16], tooltipAnchor: [0, -14],
      html: '<div class="truck-body' + (haciaOeste ? ' is-flipped' : '') + (modo === 'movimiento' ? ' is-moving' : '') + '">' + svgCamion(COLOR_MODO[modo] || COLOR_MODO.movimiento) + '</div>' + alerta +
        (placa ? '<span class="truck-plate">' + esc(placa) + '</span>' : '')
    });
  }

  /* ---------- Seguimiento de un despacho ---------- */
  /**
   * Dibuja origen, destino, ruta y camión de un despacho.
   * @returns {{grupo, actualizar: function(envio), encuadrar: function(), pos}}
   */
  function seguimiento(m, envio) {
    const grupo = L.layerGroup().addTo(m);
    const C = global.CTICOL_DATA.CIUDADES;
    const a = C[envio.origen], b = C[envio.destino];
    if (!a || !b) return null;
    const ruta = Sim.curva(a, b);
    const haciaOeste = b[1] < a[1];

    L.polyline(ruta, { color: COLOR_RUTA, weight: 5, opacity: .35 }).addTo(grupo);
    const recorrido = L.polyline([a], { color: COLOR_RUTA, weight: 5, opacity: .95 }).addTo(grupo);
    L.marker(a, { icon: pin('#2E9E63', 'Origen'), keyboard: false })
      .bindTooltip('Origen: ' + envio.origen, { direction: 'top' }).addTo(grupo);
    L.marker(b, { icon: pin('#D93025', 'Destino'), keyboard: false })
      .bindTooltip('Destino: ' + envio.destino, { direction: 'top' }).addTo(grupo);
    const marcador = L.marker(a, { icon: camion('origen', haciaOeste), zIndexOffset: 1000, keyboard: false }).addTo(grupo);

    const ctl = { grupo: grupo, pos: null };
    ctl.actualizar = function (e) {
      const p = Sim.posicion(e || envio);
      if (!p) return null;
      ctl.pos = p;
      marcador.setLatLng([p.lat, p.lng]);
      marcador.setIcon(camion(p.modo, haciaOeste));
      marcador.bindTooltip(Sim.MODOS[p.modo] + (p.modo === 'movimiento' ? ', ' + p.velocidad + ' km/h' : ''), { direction: 'top' });
      recorrido.setLatLngs(Sim.tramoRecorrido(ruta, p.avance));
      return p;
    };
    ctl.encuadrar = function () { m.fitBounds(L.latLngBounds(ruta), { padding: [40, 40] }); };
    ctl.actualizar(envio);
    ctl.encuadrar();
    return ctl;
  }

  /* ---------- Flota ---------- */
  /** Pinta todos los camiones; `alElegir(placa)` se llama al hacer clic en uno. */
  function flota(m, items, seleccion, alElegir) {
    const grupo = L.layerGroup().addTo(m);
    const C = global.CTICOL_DATA.CIUDADES;
    items.forEach(function (it) {
      const e = it.envio;
      const haciaOeste = e && C[e.origen] && C[e.destino] ? C[e.destino][1] < C[e.origen][1] : false;
      const mk = L.marker([it.lat, it.lng], {
        icon: camion(it.modo, haciaOeste, it.vehiculo.placa, it.vehiculo.placa === seleccion),
        zIndexOffset: it.vehiculo.placa === seleccion ? 1000 : 0,
        title: it.vehiculo.placa
      }).addTo(grupo);
      mk.on('click', function () { if (alElegir) alElegir(it.vehiculo.placa); });
    });
    return grupo;
  }

  global.CTICOLMapa = {
    disponible: disponible, crear: crear, seguimiento: seguimiento, flota: flota, camion: camion, svgCamion: svgCamion
  };
})(window);
