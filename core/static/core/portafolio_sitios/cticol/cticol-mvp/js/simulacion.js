/**
 * CTICOL · Seguimiento de carga — Ubicación SIMULADA de vehículos
 * ------------------------------------------------------------
 * Calcula dónde "va" cada vehículo a partir del estado del despacho y de sus
 * fechas. NO es GPS: es una estimación para la demostración. Cuando exista la
 * integración con el proveedor de rastreo de CTICOL, este módulo se reemplaza
 * por las posiciones reales que entregue su API.
 *
 * Reglas:
 *  - Antes de "En tránsito": el vehículo está en la ciudad de origen.
 *  - "En tránsito": avanza sobre la ruta referencial según el tiempo transcurrido
 *    entre el inicio del tránsito y la entrega estimada (máximo 95 %).
 *  - "Presenta novedad": queda detenido donde iba cuando se reportó la novedad.
 *  - "En destino" / "Entregado": en la ciudad de destino.
 *  - Sin despacho activo: en la ciudad de su último destino (o en Bogotá).
 *
 * Portal y panel usan las mismas fórmulas y el mismo reloj, así que siempre
 * muestran la misma posición. El reloj puede acelerarse para la demostración
 * (clave `cticol.mvp.sim` en LocalStorage).
 */
(function (global) {
  'use strict';

  const CIUDADES = global.CTICOL_DATA.CIUDADES;
  const SIM_KEY = 'cticol.mvp.sim';
  const FACTOR_VIA = 1.3;           // la carretera es ~30 % más larga que la línea recta
  const BASE = 'Bogotá';

  /* ---------- Reloj de la simulación ---------- */
  function leerSim() {
    try { return JSON.parse(global.localStorage.getItem(SIM_KEY)) || null; } catch (e) { return null; }
  }
  function ahora() {
    const s = leerSim();
    if (!s || !s.factor || s.factor === 1) return Date.now();
    return s.anclaSim + (Date.now() - s.anclaReal) * s.factor;
  }
  function factor() { const s = leerSim(); return s && s.factor ? s.factor : 1; }
  /** Cambia la velocidad del reloj sin saltos: el tiempo simulado continúa desde donde iba. */
  function setFactor(f) {
    const t = ahora();
    try { global.localStorage.setItem(SIM_KEY, JSON.stringify({ factor: f, anclaReal: Date.now(), anclaSim: t })); } catch (e) { /* sin persistencia */ }
  }
  function reiniciar() { try { global.localStorage.removeItem(SIM_KEY); } catch (e) { /* nada */ } }

  /* ---------- Geometría ---------- */
  /** Curva suave (bezier cuadrática) entre dos puntos: la ruta referencial. */
  function curva(a, b) {
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const dx = b[1] - a[1], dy = b[0] - a[0];
    const ctrl = [mid[0] - dx * 0.06, mid[1] + dy * 0.06];
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      pts.push([
        (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * ctrl[0] + t * t * b[0],
        (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * ctrl[1] + t * t * b[1]
      ]);
    }
    return pts;
  }

  function km(p, q) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (q[0] - p[0]) * rad, dLng = (q[1] - p[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(p[0] * rad) * Math.cos(q[0] * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  /** Punto a una fracción `f` (0..1) de la longitud de la polilínea. */
  function puntoEn(pts, f) {
    const tramos = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) { const d = km(pts[i - 1], pts[i]); tramos.push(d); total += d; }
    let objetivo = total * f;
    for (let i = 0; i < tramos.length; i++) {
      if (objetivo <= tramos[i]) {
        const t = tramos[i] ? objetivo / tramos[i] : 0;
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
      }
      objetivo -= tramos[i];
    }
    return pts[pts.length - 1];
  }

  function longitud(pts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += km(pts[i - 1], pts[i]);
    return total;
  }

  /** Recorta la polilínea hasta la fracción f (para pintar el tramo recorrido). */
  function tramoRecorrido(pts, f) {
    if (f <= 0) return [pts[0]];
    const fin = puntoEn(pts, f);
    const out = [pts[0]];
    const total = longitud(pts);
    let acum = 0;
    for (let i = 1; i < pts.length; i++) {
      acum += km(pts[i - 1], pts[i]);
      if (acum / total >= f) break;
      out.push(pts[i]);
    }
    out.push(fin);
    return out;
  }

  /* ---------- Tiempos del despacho ---------- */
  function primerMovimiento(envio, estado) {
    const h = envio.historial.find(function (x) { return x.estado === estado; });
    return h ? new Date(h.fecha).getTime() : null;
  }
  function ultimoMovimiento(envio, estado) {
    for (let i = envio.historial.length - 1; i >= 0; i--) {
      if (envio.historial[i].estado === estado) return new Date(envio.historial[i].fecha).getTime();
    }
    return null;
  }
  function finEstimado(envio, inicio) {
    const p = String(envio.fechaEntrega || '').split('-');
    let fin = p.length === 3 ? new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 17, 0, 0).getTime() : NaN;
    if (isNaN(fin) || fin < inicio + 2 * 3600000) fin = inicio + 10 * 3600000;
    return fin;
  }
  function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }

  /** Velocidad simulada estable (varía suavemente con el tiempo, distinta por placa). */
  function velocidad(placa, t) {
    let semilla = 0;
    for (let i = 0; i < placa.length; i++) semilla += placa.charCodeAt(i);
    return Math.round(52 + 14 * Math.sin(t / 420000 + semilla) + 5 * Math.sin(t / 97000 + semilla * 3));
  }

  /**
   * Posición simulada de un despacho.
   * @returns {null | {lat, lng, avance, modo, kmTotal, kmRecorridos, velocidad, reporte, ruta}}
   *   modo: 'origen' | 'movimiento' | 'detenido' | 'destino'
   */
  function posicion(envio, t) {
    const a = CIUDADES[envio.origen], b = CIUDADES[envio.destino];
    if (!a || !b) return null;
    t = t || ahora();
    const ruta = curva(a, b);
    const kmTotal = Math.round(longitud(ruta) * FACTOR_VIA);
    const inicio = primerMovimiento(envio, 'transito');
    const fin = inicio ? finEstimado(envio, inicio) : null;
    let avance = 0, modo = 'origen';

    if (envio.estado === 'transito' && inicio) {
      avance = limitar((t - inicio) / (fin - inicio), 0.02, 0.95);
      modo = 'movimiento';
    } else if (envio.estado === 'novedad') {
      const tNov = ultimoMovimiento(envio, 'novedad') || t;
      avance = inicio ? limitar((tNov - inicio) / (fin - inicio), 0.02, 0.95) : 0;
      modo = 'detenido';
    } else if (envio.estado === 'destino' || envio.estado === 'entregado') {
      avance = 1; modo = 'destino';
    }

    const punto = puntoEn(ruta, avance);
    return {
      lat: punto[0], lng: punto[1], avance: avance, modo: modo, ruta: ruta,
      kmTotal: kmTotal, kmRecorridos: Math.round(kmTotal * avance),
      velocidad: modo === 'movimiento' ? velocidad(envio.vehiculo || envio.remesa, t) : 0,
      // El "equipo" simulado reporta cada 30 segundos de reloj simulado.
      reporte: t - (t % 30000)
    };
  }

  /** Despacho activo más relevante de un vehículo. */
  function despachoActivo(placa, envios) {
    const prioridad = { transito: 0, novedad: 1, destino: 2, despacho: 3, recogida: 4, registrada: 5 };
    return envios
      .filter(function (e) { return e.vehiculo === placa && e.estado !== 'entregado'; })
      .sort(function (x, y) { return prioridad[x.estado] - prioridad[y.estado]; })[0] || null;
  }

  /** Posición simulada de cada vehículo de la flota. */
  function flota(vehiculos, envios) {
    const t = ahora();
    return vehiculos.map(function (v) {
      const envio = despachoActivo(v.placa, envios);
      if (envio) {
        const p = posicion(envio, t);
        if (p) return Object.assign({ vehiculo: v, envio: envio }, p);
      }
      // Sin despacho activo: último destino entregado, o la base.
      const ultimo = envios
        .filter(function (e) { return e.vehiculo === v.placa && e.estado === 'entregado'; })
        .sort(function (x, y) { return String(y.actualizado).localeCompare(String(x.actualizado)); })[0];
      const ciudad = ultimo && CIUDADES[ultimo.destino] ? ultimo.destino : BASE;
      const c = CIUDADES[ciudad];
      return {
        vehiculo: v, envio: null, ciudad: ciudad, lat: c[0], lng: c[1], avance: 0,
        modo: v.estado === 'En mantenimiento' || v.estado === 'Fuera de servicio' ? 'taller' : 'patio', velocidad: 0, reporte: t - (t % 30000)
      };
    });
  }

  global.CTICOLSim = {
    SIM_KEY: SIM_KEY,
    ahora: ahora, factor: factor, setFactor: setFactor, reiniciar: reiniciar,
    curva: curva, tramoRecorrido: tramoRecorrido,
    posicion: posicion, flota: flota, despachoActivo: despachoActivo,
    MODOS: {
      origen: 'En origen',
      movimiento: 'En movimiento',
      detenido: 'Detenido por novedad',
      destino: 'En destino',
      patio: 'Sin despacho activo',
      taller: 'En taller o fuera de servicio'
    }
  };
})(window);
