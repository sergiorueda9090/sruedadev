/**
 * CTICOL FleetCare — Cálculos del expediente vehicular
 * ------------------------------------------------------------
 * Funciones PURAS: reciben datos y devuelven resultados, sin tocar el DOM
 * ni el almacenamiento. Así se pueden probar con Node (tests/fleet-calc.test.js)
 * y reutilizar igual cuando los datos lleguen de una API REST.
 *
 * Convenciones de fechas:
 *  - Fecha sin hora: 'AAAA-MM-DD'.
 *  - Fecha con hora (hora local): 'AAAA-MM-DDTHH:MM'.
 *  Ambos formatos se ordenan correctamente como texto.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CTICOLFleetCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DIA = 86400000;

  /* ============================================================
     Fechas
     ============================================================ */
  function pad(n) { return String(n).padStart(2, '0'); }

  /** Fecha local de hoy en 'AAAA-MM-DD'. */
  function hoyISO(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  /** Fecha y hora local en 'AAAA-MM-DDTHH:MM'. */
  function ahoraLocal(d) {
    d = d || new Date();
    return hoyISO(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  /** Convierte un ISO con zona (p. ej. '...Z') a fecha-hora local. */
  function aLocal(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : ahoraLocal(d);
  }
  function aFecha(texto) {
    const p = String(texto || '').slice(0, 10).split('-');
    if (p.length !== 3) return null;
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d) ? null : d;
  }
  /** Días enteros de `desde` a `hasta` (negativo si `hasta` es anterior). */
  function diasEntre(desde, hasta) {
    const a = aFecha(desde), b = aFecha(hasta);
    if (!a || !b) return null;
    return Math.round((b - a) / DIA);
  }
  function sumarDias(fecha, dias) {
    const d = aFecha(fecha);
    if (!d) return '';
    d.setDate(d.getDate() + Number(dias));
    return hoyISO(d);
  }
  function mesDe(fecha) { return String(fecha || '').slice(0, 7); }
  /** Lista de los últimos `n` meses 'AAAA-MM' terminando en el mes de `hoy`. */
  function ultimosMeses(n, hoy) {
    const d = aFecha(hoy || hoyISO());
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
      out.push(x.getFullYear() + '-' + pad(x.getMonth() + 1));
    }
    return out;
  }

  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  function redondear(v, dec) { const f = Math.pow(10, dec || 0); return Math.round(v * f) / f; }
  function mediana(lista) {
    if (!lista.length) return null;
    const s = lista.slice().sort(function (a, b) { return a - b; });
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /* ============================================================
     Documentos y vencimientos
     Las alertas se calculan SOLO con las fechas registradas.
     No hay consulta a RUNT ni a aseguradoras.
     ============================================================ */
  const UMBRALES_DOC = [30, 15, 5];

  /**
   * Estado de un documento según su fecha de vencimiento.
   * claves: 'vigente' | 'proximo' | 'hoy' | 'vencido' | 'renovado' | 'sin-fecha'
   * umbral: 30, 15 o 5 cuando está próximo a vencer (la alerta más cercana alcanzada).
   */
  function estadoDocumento(doc, hoy) {
    hoy = hoy || hoyISO();
    if (doc.renovadoPor) return { clave: 'renovado', nombre: 'Renovado', dias: null, umbral: null };
    if (!doc.vencimiento) return { clave: 'sin-fecha', nombre: 'Sin vencimiento', dias: null, umbral: null };
    const dias = diasEntre(hoy, doc.vencimiento);
    if (dias < 0) return { clave: 'vencido', nombre: 'Vencido', dias: dias, umbral: null };
    if (dias === 0) return { clave: 'hoy', nombre: 'Vence hoy', dias: 0, umbral: 0 };
    let umbral = null;
    UMBRALES_DOC.forEach(function (u) { if (dias <= u) umbral = u; });
    if (umbral != null) return { clave: 'proximo', nombre: 'Próximo a vencer', dias: dias, umbral: umbral };
    return { clave: 'vigente', nombre: 'Vigente', dias: dias, umbral: null };
  }

  /** Documentos vigentes del vehículo: excluye los que ya fueron reemplazados por una renovación. */
  function documentosActuales(documentos) {
    return documentos.filter(function (d) { return !d.renovadoPor; });
  }

  /** Cadena de renovaciones de un documento (del más reciente al más antiguo). */
  function historialRenovaciones(doc, documentos) {
    const porId = {};
    documentos.forEach(function (d) { porId[d.id] = d; });
    // Subir hasta el más reciente…
    let actual = doc;
    const vistos = {};
    while (actual.renovadoPor && porId[actual.renovadoPor] && !vistos[actual.id]) { vistos[actual.id] = 1; actual = porId[actual.renovadoPor]; }
    // …y bajar por los anteriores.
    const cadena = [];
    const vistos2 = {};
    while (actual && !vistos2[actual.id]) {
      vistos2[actual.id] = 1;
      cadena.push(actual);
      actual = actual.renuevaA ? porId[actual.renuevaA] : null;
    }
    return cadena;
  }

  /* ============================================================
     Mantenimiento
     ============================================================ */
  function costoMantenimiento(m) { return num(m.costoManoObra) + num(m.costoRepuestos); }

  /**
   * Estado de una programación de mantenimiento (por km, por fecha o ambas).
   * La base es el último mantenimiento registrado de esa categoría; si no hay,
   * se usan los valores base escritos en la programación.
   */
  const AVISO_KM = 1000;   // alerta cuando faltan 1.000 km o menos
  const AVISO_DIAS = 15;   // o 15 días o menos
  function estadoProgramacion(prog, mantenimientos, kmActual, hoy) {
    hoy = hoy || hoyISO();
    const ultimos = mantenimientos
      .filter(function (m) { return m.categoria === prog.categoria; })
      .sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) || num(b.km) - num(a.km); });
    const ult = ultimos[0];
    const baseKm = ult ? num(ult.km) : (prog.baseKm != null && prog.baseKm !== '' ? num(prog.baseKm) : null);
    const baseFecha = ult ? ult.fecha : (prog.baseFecha || null);
    const r = { base: ult ? 'registro' : 'programacion', ultimoKm: baseKm, ultimaFecha: baseFecha, proximoKm: null, proximaFecha: null, kmRestantes: null, diasRestantes: null };
    if (num(prog.intervaloKm) > 0 && baseKm != null) {
      r.proximoKm = baseKm + num(prog.intervaloKm);
      r.kmRestantes = r.proximoKm - num(kmActual);
    }
    if (num(prog.intervaloDias) > 0 && baseFecha) {
      r.proximaFecha = sumarDias(baseFecha, prog.intervaloDias);
      r.diasRestantes = diasEntre(hoy, r.proximaFecha);
    }
    const vencido = (r.kmRestantes != null && r.kmRestantes <= 0) || (r.diasRestantes != null && r.diasRestantes <= 0);
    const proximo = (r.kmRestantes != null && r.kmRestantes <= AVISO_KM) || (r.diasRestantes != null && r.diasRestantes <= AVISO_DIAS);
    r.estado = vencido ? 'vencido' : proximo ? 'proximo' : 'al-dia';
    r.nombreEstado = { vencido: 'Vencido', proximo: 'Próximo', 'al-dia': 'Al día' }[r.estado];
    return r;
  }

  /* ============================================================
     Combustible
     Método de tanque lleno: el rendimiento de una carga se calcula con
     los km recorridos desde la carga anterior y los galones de ESTA carga.
     ============================================================ */
  const UMBRAL_VARIACION = 0.2; // ±20 % frente a la mediana del propio vehículo

  function valorCarga(c) { return num(c.galones) * num(c.precioGalon); }

  function analizarCombustible(cargas) {
    const ord = cargas.slice().sort(function (a, b) { return num(a.km) - num(b.km) || String(a.fecha).localeCompare(String(b.fecha)); });
    const filas = [];
    const rendimientos = [];
    let kmTot = 0, galTotCalc = 0;
    ord.forEach(function (c, i) {
      const f = { carga: c, valor: valorCarga(c), kmRecorridos: null, rendimiento: null, costoKm: null, variacion: null, anomalia: null };
      if (i > 0) {
        const km = num(c.km) - num(ord[i - 1].km);
        if (km > 0 && num(c.galones) > 0) {
          f.kmRecorridos = km;
          f.rendimiento = km / num(c.galones);
          f.costoKm = f.valor / km;
          // Referencia: mediana de hasta 6 rendimientos anteriores (mínimo 3).
          const previos = rendimientos.slice(-6);
          if (previos.length >= 3) {
            const ref = mediana(previos);
            f.variacion = (f.rendimiento - ref) / ref;
            if (Math.abs(f.variacion) > UMBRAL_VARIACION) {
              f.anomalia = { referencia: ref, tipo: f.variacion < 0 ? 'bajo' : 'alto' };
            }
          }
          rendimientos.push(f.rendimiento);
          kmTot += km; galTotCalc += num(c.galones);
        }
      }
      filas.push(f);
    });
    const galones = ord.reduce(function (s, c) { return s + num(c.galones); }, 0);
    const valor = ord.reduce(function (s, c) { return s + valorCarga(c); }, 0);
    const porMes = {};
    filas.forEach(function (f) {
      const m = mesDe(f.carga.fecha);
      porMes[m] = porMes[m] || { galones: 0, valor: 0, km: 0 };
      porMes[m].galones += num(f.carga.galones);
      porMes[m].valor += f.valor;
      porMes[m].km += f.kmRecorridos || 0;
    });
    return {
      filas: filas,
      galones: galones,
      valor: valor,
      kmRecorridos: kmTot,
      rendimientoPromedio: galTotCalc ? kmTot / galTotCalc : null,
      precioPromedio: galones ? valor / galones : null,
      costoKm: kmTot ? filas.reduce(function (s, f) { return s + (f.kmRecorridos ? f.valor : 0); }, 0) / kmTot : null,
      porMes: porMes,
      anomalias: filas.filter(function (f) { return f.anomalia; })
    };
  }

  /* ============================================================
     Llantas
     ============================================================ */
  const LABRADO = { minimoLegal: 3, revisar: 6 }; // mm de profundidad

  function nivelLabrado(mm) {
    if (mm == null || mm === '') return 'sin-dato';
    const v = num(mm);
    return v < LABRADO.minimoLegal ? 'critico' : v < LABRADO.revisar ? 'revisar' : 'bueno';
  }

  function vidaLlanta(llanta, kmActual, hoy) {
    hoy = hoy || hoyISO();
    const retiro = llanta.retiro || null;
    const kmFin = retiro && retiro.km != null && retiro.km !== '' ? num(retiro.km) : num(kmActual);
    const km = Math.max(0, kmFin - num(llanta.kmInstalacion));
    const eventos = llanta.eventos || [];
    const costoRep = eventos.reduce(function (s, e) { return s + (e.tipo === 'Reparación' ? num(e.costo) : 0); }, 0);
    const costo = num(llanta.costo) + costoRep;
    const ultMed = eventos.filter(function (e) { return e.labrado != null && e.labrado !== ''; })
      .sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); })[0];
    const labrado = ultMed ? num(ultMed.labrado) : (llanta.labrado === '' || llanta.labrado == null ? null : num(llanta.labrado));
    return {
      km: km,
      dias: diasEntre(llanta.fechaInstalacion, retiro ? retiro.fecha : hoy),
      costoReparaciones: costoRep,
      costoTotal: costo,
      costoKm: km > 0 ? costo / km : null,
      labrado: labrado,
      nivel: nivelLabrado(labrado),
      rotaciones: eventos.filter(function (e) { return e.tipo === 'Rotación'; }).length,
      reparaciones: eventos.filter(function (e) { return e.tipo === 'Reparación'; }).length,
      activa: !retiro
    };
  }

  /* ============================================================
     Inspección preoperacional
     ============================================================ */
  function evaluarInspeccion(respuestas, items) {
    const atencion = [], criticos = [];
    items.forEach(function (it) {
      if (respuestas[it.clave] === 'atencion') {
        atencion.push(it);
        if (it.critico) criticos.push(it);
      }
    });
    const resultado = criticos.length ? 'no-apto' : atencion.length ? 'observaciones' : 'apto';
    return {
      resultado: resultado,
      nombre: { 'no-apto': 'No apto para operar', observaciones: 'Apto con observaciones', apto: 'Apto' }[resultado],
      atencion: atencion,
      criticos: criticos
    };
  }

  /* ============================================================
     Kilometraje
     ============================================================ */
  /**
   * Valida que un registro de km sea coherente con la cronología del vehículo:
   * no puede ser menor que un registro anterior ni mayor que uno posterior.
   * `lecturas`: [{ id, fecha, km, fuente }]
   */
  /**
   * Compara dos fechas que pueden venir con o sin hora.
   * -1: a es anterior, 1: a es posterior, 0: mismo día sin poder saber el orden.
   */
  function compararFechas(a, b) {
    a = String(a); b = String(b);
    const da = a.slice(0, 10), db = b.slice(0, 10);
    if (da !== db) return da < db ? -1 : 1;
    if (a.length > 10 && b.length > 10) return a < b ? -1 : a > b ? 1 : 0;
    return 0;
  }

  function validarKm(lecturas, fecha, km, excluirId) {
    const valor = num(km);
    if (!(valor >= 0)) return { ok: false, mensaje: 'Escribe un kilometraje válido.' };
    let antes = null, despues = null;
    lecturas.forEach(function (l) {
      if (l.id === excluirId || l.km == null || l.km === '' || l.correccionAnterior) return;
      const c = compararFechas(l.fecha, fecha);
      // Registros del mismo día sin hora no se pueden ordenar: no se usan como límite,
      // salvo que la fecha sea idéntica (entonces el nuevo no puede ser menor).
      if (c < 0 || (c === 0 && String(l.fecha) === String(fecha))) { if (!antes || num(l.km) > num(antes.km)) antes = l; }
      else if (c > 0 && (!despues || num(l.km) < num(despues.km))) despues = l;
    });
    if (antes && valor < num(antes.km)) {
      return { ok: false, minimo: num(antes.km), referencia: antes,
        mensaje: 'El kilometraje no puede ser menor que el último registrado (' + formatoKm(antes.km) + ', ' + antes.fuente + ').' };
    }
    if (despues && valor > num(despues.km)) {
      return { ok: false, maximo: num(despues.km), referencia: despues,
        mensaje: 'Hay un registro posterior con ' + formatoKm(despues.km) + ' (' + despues.fuente + '). Revisa la fecha o el kilometraje.' };
    }
    return { ok: true };
  }
  function formatoGal(v) { return num(v).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' gal'; }
  function formatoKm(v) { return new Intl.NumberFormat('es-CO').format(Math.round(num(v))) + ' km'; }

  /* ============================================================
     Costos consolidados
     Cada gasto se toma de UN solo módulo, nunca se digita dos veces:
      - Combustible ........ cargas de combustible
      - Mantenimiento ...... mantenimientos preventivos
      - Reparaciones ....... mantenimientos correctivos + costo final de
                             incidentes SIN mantenimiento vinculado
      - Llantas ............ compra de llantas + reparaciones de llantas
      - Seguros ............ valor de SOAT y pólizas
      - Documentación ...... valor de los demás documentos
      - Peajes / Otros ..... registro de otros gastos operativos
     ============================================================ */
  const CATEGORIAS_COSTO = ['Combustible', 'Mantenimiento', 'Reparaciones', 'Llantas', 'Seguros', 'Documentación', 'Peajes', 'Otros gastos operativos'];
  const DOCS_SEGURO = ['SOAT', 'Póliza contractual', 'Póliza extracontractual'];

  function costosConsolidados(exp) {
    const items = [];
    function add(fecha, categoria, modulo, refId, descripcion, valor) {
      if (num(valor) > 0) items.push({ fecha: String(fecha || '').slice(0, 10), categoria: categoria, modulo: modulo, refId: refId, descripcion: descripcion, valor: num(valor) });
    }
    (exp.combustible || []).forEach(function (c) {
      add(c.fecha, 'Combustible', 'combustible', c.id, formatoGal(c.galones) + ' en ' + (c.estacion || 'estación'), valorCarga(c));
    });
    const incidentesCubiertos = {};
    (exp.mantenimientos || []).forEach(function (m) {
      if (m.incidenteId) incidentesCubiertos[m.incidenteId] = true;
      add(m.fecha, m.tipo === 'Correctivo' ? 'Reparaciones' : 'Mantenimiento', 'mantenimiento', m.id, m.categoria + ': ' + (m.descripcion || ''), costoMantenimiento(m));
    });
    (exp.incidentes || []).forEach(function (x) {
      if (incidentesCubiertos[x.id]) return; // ya contado en el mantenimiento vinculado
      add(x.fechaHora, 'Reparaciones', 'incidente', x.id, x.tipo + ': ' + (x.descripcion || ''), x.costoFinal);
    });
    (exp.llantas || []).forEach(function (l) {
      add(l.fechaInstalacion, 'Llantas', 'llanta', l.id, 'Llanta ' + l.codigo + ' (' + (l.marca || '') + ')', l.costo);
      (l.eventos || []).forEach(function (e) {
        if (e.tipo === 'Reparación') add(e.fecha, 'Llantas', 'llanta', l.id, 'Reparación llanta ' + l.codigo + ': ' + (e.detalle || ''), e.costo);
      });
    });
    (exp.documentos || []).forEach(function (d) {
      add(d.expedicion, DOCS_SEGURO.indexOf(d.tipo) >= 0 ? 'Seguros' : 'Documentación', 'documento', d.id, nombreDocumento(d), d.valor);
    });
    (exp.gastos || []).forEach(function (g) {
      add(g.fecha, g.categoria, 'gasto', g.id, g.descripcion, g.valor);
    });
    return items.sort(function (a, b) { return b.fecha.localeCompare(a.fecha); });
  }

  function resumenCostos(items, opciones) {
    opciones = opciones || {};
    const hoy = opciones.hoy || hoyISO();
    const mesActual = mesDe(hoy);
    const porCategoria = {};
    CATEGORIAS_COSTO.forEach(function (c) { porCategoria[c] = 0; });
    const porMes = {};
    let total = 0, mes = 0;
    items.forEach(function (it) {
      total += it.valor;
      porCategoria[it.categoria] = (porCategoria[it.categoria] || 0) + it.valor;
      const m = mesDe(it.fecha);
      porMes[m] = porMes[m] || {};
      porMes[m][it.categoria] = (porMes[m][it.categoria] || 0) + it.valor;
      if (m === mesActual) mes += it.valor;
    });
    const km = num(opciones.kmRecorridos);
    return {
      total: total, mes: mes, porCategoria: porCategoria, porMes: porMes,
      mantenimiento: porCategoria.Mantenimiento + porCategoria.Reparaciones,
      combustible: porCategoria.Combustible,
      costoKm: km > 0 ? total / km : null
    };
  }

  function nombreDocumento(d) { return d.tipo === 'Otro' ? (d.nombre || 'Otro documento') : d.tipo; }

  /* ============================================================
     Línea de tiempo (historia clínica cronológica)
     ============================================================ */
  function lineaDeTiempo(exp, envios) {
    const ev = [];
    function add(fecha, tipo, titulo, detalle, ref, extra) {
      if (!fecha) return;
      ev.push(Object.assign({ fecha: fecha, tipo: tipo, titulo: titulo, detalle: detalle || '', ref: ref }, extra || {}));
    }
    (exp.documentos || []).forEach(function (d) {
      add(d.expedicion, 'documento', (d.renuevaA ? 'Renovación de ' : 'Expedición de ') + nombreDocumento(d),
        (d.entidad ? d.entidad + '. ' : '') + 'Vence el ' + d.vencimiento + '.', { modulo: 'documentos', id: d.id }, { adjuntos: d.adjuntos });
    });
    (exp.mantenimientos || []).forEach(function (m) {
      add(m.fecha, 'mantenimiento', (m.tipo === 'Correctivo' ? 'Reparación: ' : 'Mantenimiento: ') + m.categoria,
        m.descripcion, { modulo: 'mantenimientos', id: m.id }, { km: m.km, valor: costoMantenimiento(m), adjuntos: m.adjuntos });
    });
    (exp.combustible || []).forEach(function (c) {
      add(c.fecha, 'combustible', 'Abastecimiento de combustible', formatoGal(c.galones) + ' en ' + (c.estacion || '—'),
        { modulo: 'combustible', id: c.id }, { km: c.km, valor: valorCarga(c), adjuntos: c.adjuntos });
    });
    (exp.inspecciones || []).forEach(function (i) {
      add(i.fechaHora, 'inspeccion', 'Inspección preoperacional', i.resultadoNombre || '', { modulo: 'inspecciones', id: i.id },
        { km: i.km, alerta: i.resultado === 'no-apto', adjuntos: i.adjuntos });
    });
    (exp.incidentes || []).forEach(function (x) {
      add(x.fechaHora, 'incidente', 'Incidente reportado: ' + x.tipo, x.descripcion, { modulo: 'incidentes', id: x.id },
        { alerta: x.gravedad === 'Grave', adjuntos: x.adjuntos });
    });
    (exp.llantas || []).forEach(function (l) {
      add(l.fechaInstalacion, 'llanta', 'Instalación de llanta ' + l.codigo, 'Posición ' + l.posicion + '. ' + (l.marca || ''), { modulo: 'llantas', id: l.id }, { km: l.kmInstalacion });
      (l.eventos || []).forEach(function (e) {
        add(e.fecha, 'llanta', e.tipo + ' de llanta ' + l.codigo, e.detalle, { modulo: 'llantas', id: l.id }, { km: e.km });
      });
      if (l.retiro) add(l.retiro.fecha, 'llanta', 'Retiro de llanta ' + l.codigo, l.retiro.motivo, { modulo: 'llantas', id: l.id }, { km: l.retiro.km });
    });
    (exp.asignaciones || []).forEach(function (a) {
      add(a.desde, 'conductor', 'Asignación de conductor', a.nombre || '', { modulo: 'conductores', id: a.id });
    });
    (exp.lecturas || []).forEach(function (l) {
      add(l.fecha, 'kilometraje', l.correccion ? 'Corrección de kilometraje' : 'Actualización de kilometraje', l.motivo || '', { modulo: 'lecturas', id: l.id }, { km: l.km, alerta: !!l.correccion });
    });
    (exp.gastos || []).forEach(function (g) {
      add(g.fecha, 'gasto', g.categoria, g.descripcion, { modulo: 'gastos', id: g.id }, { valor: g.valor });
    });
    // Operación (despachos): entregas y novedades ya registradas en el panel.
    (envios || []).forEach(function (e) {
      const ent = (e.historial || []).filter(function (h) { return h.estado === 'entregado'; }).pop();
      if (ent) add(aLocal(ent.fecha), 'despacho', 'Entrega de la remesa ' + e.remesa, e.origen + ' a ' + e.destino, { modulo: 'despachos', id: e.remesa });
      (e.novedades || []).forEach(function (n) {
        add(aLocal(n.fecha), 'novedad', 'Novedad en despacho: ' + n.tipo, n.descripcion, { modulo: 'despachos', id: e.remesa }, { alerta: n.tipo === 'Falla mecánica' });
      });
    });
    return ev.sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); });
  }

  return {
    hoyISO: hoyISO, ahoraLocal: ahoraLocal, aLocal: aLocal, diasEntre: diasEntre, sumarDias: sumarDias,
    mesDe: mesDe, ultimosMeses: ultimosMeses, redondear: redondear, mediana: mediana,
    UMBRALES_DOC: UMBRALES_DOC, estadoDocumento: estadoDocumento, documentosActuales: documentosActuales,
    historialRenovaciones: historialRenovaciones, nombreDocumento: nombreDocumento,
    costoMantenimiento: costoMantenimiento, estadoProgramacion: estadoProgramacion, AVISO_KM: AVISO_KM, AVISO_DIAS: AVISO_DIAS,
    UMBRAL_VARIACION: UMBRAL_VARIACION, valorCarga: valorCarga, analizarCombustible: analizarCombustible,
    LABRADO: LABRADO, nivelLabrado: nivelLabrado, vidaLlanta: vidaLlanta,
    evaluarInspeccion: evaluarInspeccion,
    validarKm: validarKm, formatoKm: formatoKm,
    CATEGORIAS_COSTO: CATEGORIAS_COSTO, costosConsolidados: costosConsolidados, resumenCostos: resumenCostos,
    lineaDeTiempo: lineaDeTiempo
  };
});
