/**
 * CTICOL FleetCare — Capa de datos del expediente vehicular
 * ------------------------------------------------------------
 * MODO DEMO: guarda en LocalStorage (registros) e IndexedDB (archivos adjuntos)
 * de ESTE navegador. No es una solución para información productiva,
 * documentos legales ni datos personales reales.
 *
 * Para conectar un backend, solo hay que reemplazar el objeto `Repo`
 * (abajo) por uno que llame a la API REST. Cada colección corresponde a un
 * recurso; los endpoints sugeridos están documentados en el README:
 *   GET    /api/vehiculos/{placa}/{coleccion}
 *   POST   /api/vehiculos/{placa}/{coleccion}
 *   PUT    /api/{coleccion}/{id}
 *   DELETE /api/{coleccion}/{id}
 * Las reglas de negocio (kilometraje, renovaciones, asignaciones, costos)
 * deben repetirse en el servidor: aquí solo son la primera validación.
 */
(function (global) {
  'use strict';

  const SEED = global.CTICOL_FLEET_DATA;
  const Calc = global.CTICOLFleetCalc;
  const Core = global.CTICOLStore;

  const PREFIJO = 'cticol.fleet.';
  const VERSION = '1';
  const COLECCIONES = ['documentos', 'mantenimientos', 'programaciones', 'combustible', 'incidentes', 'llantas',
    'conductores', 'asignaciones', 'inspecciones', 'gastos', 'lecturas'];

  /* ============================================================
     Repositorio LocalStorage (reemplazable por API REST)
     ============================================================ */
  const memoria = {};
  const Repo = {
    leer: function (col) {
      try {
        const raw = Core.persistente ? global.localStorage.getItem(PREFIJO + col) : memoria[col];
        return raw ? JSON.parse(raw) : null;
      } catch (err) { console.error('[FleetCare] Datos dañados en ' + col, err); return null; }
    },
    escribir: function (col, valor) {
      const raw = JSON.stringify(valor);
      if (!Core.persistente) { memoria[col] = raw; return; }
      try { global.localStorage.setItem(PREFIJO + col, raw); }
      catch (err) { throw new Error('No fue posible guardar en el navegador (almacenamiento lleno o bloqueado).'); }
    }
  };

  function sembrar(forzar) {
    const ya = Repo.leer('version');
    if (!forzar && String(ya) === VERSION) return;
    const datos = SEED.crear(Core.getVehiculos());
    Repo.escribir('fichas', datos.fichas);
    COLECCIONES.forEach(function (c) { Repo.escribir(c, datos[c]); });
    Repo.escribir('version', VERSION);
  }
  sembrar(false);

  /* ---------- Utilidades ---------- */
  function uid(p) { return p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function todos(col) { return Repo.leer(col) || []; }
  function dePlaca(col, placa) { return todos(col).filter(function (x) { return x.placa === placa; }); }
  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  const oyentes = [];
  function avisar() { oyentes.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }

  /* ============================================================
     Ficha técnica y kilometraje
     ============================================================ */
  function ficha(placa) {
    const f = (Repo.leer('fichas') || {})[placa];
    return f || { placa: placa, marca: '', modelo: '', anio: '', chasis: '', motor: '', capacidadTon: '', combustible: 'ACPM (diésel)', km: 0, kmFecha: '', fotoId: '' };
  }
  function guardarFicha(placa, datos) {
    const fichas = Repo.leer('fichas') || {};
    const actual = ficha(placa);
    const anio = Number(datos.anio);
    const max = new Date().getFullYear() + 1;
    if (datos.anio !== '' && datos.anio != null && (!(anio >= 1980) || anio > max)) throw new Error('El año del modelo debe estar entre 1980 y ' + max + '.');
    if (datos.capacidadTon !== '' && datos.capacidadTon != null && !(Number(datos.capacidadTon) > 0)) throw new Error('La capacidad de carga debe ser mayor que cero.');
    const campos = ['marca', 'modelo', 'anio', 'chasis', 'motor', 'capacidadTon', 'combustible', 'fotoId'];
    campos.forEach(function (k) { if (k in datos) actual[k] = typeof datos[k] === 'string' ? datos[k].trim() : datos[k]; });
    actual.placa = placa;
    fichas[placa] = actual;
    Repo.escribir('fichas', fichas);
    avisar();
    return actual;
  }

  /** Todas las lecturas de kilometraje del vehículo, de cualquier módulo. */
  function lecturasKm(placa) {
    const out = [];
    function add(id, fecha, km, fuente, extra) {
      if (km === '' || km == null || !fecha) return;
      out.push(Object.assign({ id: id, fecha: String(fecha), km: num(km), fuente: fuente }, extra || {}));
    }
    dePlaca('mantenimientos', placa).forEach(function (m) { add(m.id, m.fecha, m.km, 'mantenimiento del ' + m.fecha); });
    dePlaca('combustible', placa).forEach(function (c) { add(c.id, c.fecha, c.km, 'abastecimiento del ' + c.fecha); });
    dePlaca('inspecciones', placa).forEach(function (i) { add(i.id, i.fechaHora, i.km, 'inspección del ' + String(i.fechaHora).slice(0, 10)); });
    dePlaca('llantas', placa).forEach(function (l) {
      add(l.id, l.fechaInstalacion, l.kmInstalacion, 'instalación de llanta ' + l.codigo);
      (l.eventos || []).forEach(function (e) { add(e.id, e.fecha, e.km, String(e.tipo).toLowerCase() + ' de llanta ' + l.codigo); });
      if (l.retiro) add(l.id + ':retiro', l.retiro.fecha, l.retiro.km, 'retiro de llanta ' + l.codigo);
    });
    dePlaca('lecturas', placa).forEach(function (l) { add(l.id, l.fecha, l.km, l.correccion ? 'corrección del ' + String(l.fecha).slice(0, 10) : 'lectura del ' + String(l.fecha).slice(0, 10), { correccion: !!l.correccion }); });
    // Después de una corrección justificada, las lecturas anteriores ya no son referencia.
    const ultimaCorr = out.filter(function (l) { return l.correccion; }).sort(function (a, b) { return b.fecha.localeCompare(a.fecha); })[0];
    if (ultimaCorr) out.forEach(function (l) { if (l !== ultimaCorr && l.fecha < ultimaCorr.fecha) l.correccionAnterior = true; });
    return out.sort(function (a, b) { return a.fecha.localeCompare(b.fecha) || a.km - b.km; });
  }

  /** Recalcula el km actual: la lectura más reciente (o el mayor km de esa fecha). */
  function recalcularKm(placa) {
    const fichas = Repo.leer('fichas') || {};
    const f = fichas[placa] || ficha(placa);
    const lect = lecturasKm(placa).filter(function (l) { return !l.correccionAnterior; });
    if (lect.length) {
      const ult = lect[lect.length - 1];
      f.km = Math.max.apply(null, lect.filter(function (l) { return l.fecha.slice(0, 10) === ult.fecha.slice(0, 10); }).map(function (l) { return l.km; }).concat([ult.km]));
      f.kmFecha = ult.fecha.slice(0, 10);
    }
    fichas[placa] = f;
    Repo.escribir('fichas', fichas);
  }

  function validarKm(placa, fecha, km, excluirId) {
    return Calc.validarKm(lecturasKm(placa), fecha, km, excluirId);
  }

  /** Actualización manual del odómetro. Una corrección a la baja exige justificación. */
  function actualizarKm(placa, datos) {
    const km = num(datos.km);
    const fecha = datos.fecha || Calc.ahoraLocal();
    if (!(km >= 0) || datos.km === '' || datos.km == null) throw new Error('Escribe el kilometraje del odómetro.');
    if (!datos.correccion) {
      const v = validarKm(placa, fecha, km);
      if (!v.ok) throw new Error(v.mensaje + ' Si el odómetro fue cambiado o hubo un error de digitación, marca «Corrección justificada».');
    } else if (String(datos.motivo || '').trim().length < 15) {
      throw new Error('Explica la corrección (mínimo 15 caracteres): cambio de odómetro, error de digitación, etc.');
    }
    const lista = todos('lecturas');
    lista.push({ id: uid('lec'), placa: placa, fecha: fecha, km: km, correccion: !!datos.correccion, motivo: String(datos.motivo || '').trim(), creado: new Date().toISOString() });
    Repo.escribir('lecturas', lista);
    recalcularKm(placa);
    avisar();
  }

  /* ============================================================
     Operaciones genéricas por colección
     ============================================================ */
  // Campo de fecha y de km de cada colección (para validar el odómetro).
  const KM = {
    mantenimientos: { fecha: 'fecha', km: 'km' },
    combustible: { fecha: 'fecha', km: 'km' },
    inspecciones: { fecha: 'fechaHora', km: 'km' },
    llantas: { fecha: 'fechaInstalacion', km: 'kmInstalacion' }
  };

  function obtener(col, id) { return todos(col).find(function (x) { return x.id === id; }) || null; }

  function guardar(col, datos, id) {
    if (COLECCIONES.indexOf(col) < 0) throw new Error('Colección desconocida: ' + col);
    const lista = todos(col);
    const ahora = new Date().toISOString();
    const reg = KM[col];
    const placa = datos.placa || (id && (obtener(col, id) || {}).placa);
    if (reg && datos[reg.km] !== '' && datos[reg.km] != null && placa) {
      const v = validarKm(placa, datos[reg.fecha], datos[reg.km], id);
      if (!v.ok) { const e = new Error(v.mensaje); e.campo = reg.km; throw e; }
    }
    let resultado;
    if (id) {
      const i = lista.findIndex(function (x) { return x.id === id; });
      if (i < 0) throw new Error('El registro ya no existe. Es posible que se haya eliminado en otra pestaña.');
      resultado = Object.assign({}, lista[i], datos, { id: id, actualizado: ahora });
      lista[i] = resultado;
    } else {
      resultado = Object.assign({ adjuntos: [] }, datos, { id: uid(col.slice(0, 3)), creado: ahora, actualizado: ahora });
      lista.push(resultado);
    }
    Repo.escribir(col, lista);
    if (reg && placa) recalcularKm(placa);
    avisar();
    return resultado;
  }

  function eliminar(col, id) {
    const lista = todos(col);
    const reg = lista.find(function (x) { return x.id === id; });
    if (!reg) throw new Error('El registro ya no existe.');
    if (col === 'conductores' && todos('asignaciones').some(function (a) { return a.conductorId === id && !a.hasta; })) {
      throw new Error('El conductor está asignado a un vehículo. Asigna otro conductor antes de eliminarlo.');
    }
    if (col === 'incidentes') {
      // Quitar el vínculo de los mantenimientos que lo reparaban.
      const ms = todos('mantenimientos');
      ms.forEach(function (m) { if (m.incidenteId === id) m.incidenteId = ''; });
      Repo.escribir('mantenimientos', ms);
    }
    if (col === 'documentos') {
      // Mantener la cadena de renovaciones coherente.
      const ds = lista.filter(function (x) { return x.id !== id; });
      ds.forEach(function (d) {
        if (d.renovadoPor === id) d.renovadoPor = reg.renovadoPor || '';
        if (d.renuevaA === id) d.renuevaA = reg.renuevaA || '';
      });
      Repo.escribir(col, ds);
    } else {
      Repo.escribir(col, lista.filter(function (x) { return x.id !== id; }));
    }
    (reg.adjuntos || []).forEach(function (a) { Archivos.eliminar(a.id); });
    if (KM[col] && reg.placa) recalcularKm(reg.placa);
    if (col === 'lecturas' && reg.placa) recalcularKm(reg.placa);
    avisar();
  }

  /* ============================================================
     Reglas específicas
     ============================================================ */
  /** Renovar: crea el documento nuevo y deja el anterior en el historial. */
  function renovarDocumento(idAnterior, datos) {
    const ant = obtener('documentos', idAnterior);
    if (!ant) throw new Error('El documento que intentas renovar ya no existe.');
    if (ant.renovadoPor) throw new Error('Este documento ya fue renovado.');
    if (datos.vencimiento && ant.vencimiento && datos.vencimiento <= ant.vencimiento) {
      throw new Error('La nueva fecha de vencimiento debe ser posterior a la del documento anterior (' + ant.vencimiento + ').');
    }
    const nuevo = guardar('documentos', Object.assign({}, datos, { placa: ant.placa, renuevaA: ant.id }));
    const lista = todos('documentos');
    lista.forEach(function (d) { if (d.id === ant.id) d.renovadoPor = nuevo.id; });
    Repo.escribir('documentos', lista);
    avisar();
    return nuevo;
  }

  /** Llantas: registrar rotación, reparación o medición. La rotación cambia la posición. */
  function eventoLlanta(idLlanta, ev) {
    const lista = todos('llantas');
    const l = lista.find(function (x) { return x.id === idLlanta; });
    if (!l) throw new Error('La llanta ya no existe.');
    if (l.retiro) throw new Error('La llanta ya fue retirada.');
    if (ev.fecha < l.fechaInstalacion) throw new Error('La fecha no puede ser anterior a la instalación (' + l.fechaInstalacion + ').');
    if (ev.km !== '' && ev.km != null) {
      if (num(ev.km) < num(l.kmInstalacion)) throw new Error('El kilometraje no puede ser menor que el de instalación.');
      const v = validarKm(l.placa, ev.fecha, ev.km);
      if (!v.ok) { const e = new Error(v.mensaje); e.campo = 'km'; throw e; }
    }
    const evento = Object.assign({ id: uid('lev') }, ev);
    if (ev.tipo === 'Rotación') {
      if (!ev.hacia || ev.hacia === l.posicion) throw new Error('Elige una posición distinta a la actual.');
      const ocupante = lista.find(function (x) { return x.placa === l.placa && !x.retiro && x.posicion === ev.hacia && x.id !== l.id; });
      evento.desde = l.posicion;
      evento.detalle = (ev.detalle ? ev.detalle + ' ' : '') + 'De ' + l.posicion + ' a ' + ev.hacia + (ocupante ? ' (intercambio con ' + ocupante.codigo + ')' : '') + '.';
      if (ocupante) {
        ocupante.eventos = (ocupante.eventos || []).concat([{ id: uid('lev'), tipo: 'Rotación', fecha: ev.fecha, km: ev.km, desde: ocupante.posicion, hacia: l.posicion, detalle: 'De ' + ocupante.posicion + ' a ' + l.posicion + ' (intercambio con ' + l.codigo + ').', costo: 0 }]);
        ocupante.posicion = l.posicion;
      }
      l.posicion = ev.hacia;
    }
    if (ev.tipo === 'Medición') {
      if (ev.labrado !== '' && ev.labrado != null) l.labrado = num(ev.labrado);
      if (ev.presion !== '' && ev.presion != null) l.presion = num(ev.presion);
    }
    l.eventos = (l.eventos || []).concat([evento]);
    l.actualizado = new Date().toISOString();
    Repo.escribir('llantas', lista);
    recalcularKm(l.placa);
    avisar();
    return l;
  }
  function retirarLlanta(idLlanta, retiro) {
    const lista = todos('llantas');
    const l = lista.find(function (x) { return x.id === idLlanta; });
    if (!l) throw new Error('La llanta ya no existe.');
    if (retiro.fecha < l.fechaInstalacion) throw new Error('La fecha de retiro no puede ser anterior a la instalación.');
    if (num(retiro.km) < num(l.kmInstalacion)) throw new Error('El kilometraje de retiro no puede ser menor que el de instalación (' + Calc.formatoKm(l.kmInstalacion) + ').');
    const v = validarKm(l.placa, retiro.fecha, retiro.km, l.id + ':retiro');
    if (!v.ok) { const e = new Error(v.mensaje); e.campo = 'km'; throw e; }
    l.retiro = { fecha: retiro.fecha, km: num(retiro.km), motivo: retiro.motivo, observaciones: retiro.observaciones || '' };
    l.actualizado = new Date().toISOString();
    Repo.escribir('llantas', lista);
    recalcularKm(l.placa);
    avisar();
    return l;
  }
  function eliminarEventoLlanta(idLlanta, idEvento) {
    const lista = todos('llantas');
    const l = lista.find(function (x) { return x.id === idLlanta; });
    if (!l) throw new Error('La llanta ya no existe.');
    const ev = (l.eventos || []).find(function (e) { return e.id === idEvento; });
    if (ev && ev.tipo === 'Rotación' && ev.desde) l.posicion = ev.desde;
    l.eventos = (l.eventos || []).filter(function (e) { return e.id !== idEvento; });
    Repo.escribir('llantas', lista);
    recalcularKm(l.placa);
    avisar();
  }
  /** Una posición solo puede tener una llanta activa. */
  function posicionOcupada(placa, posicion, excluirId) {
    return todos('llantas').find(function (l) { return l.placa === placa && !l.retiro && l.posicion === posicion && l.id !== excluirId; }) || null;
  }

  /* ---------- Conductores ---------- */
  function conductorActual(placa) {
    const a = todos('asignaciones').filter(function (x) { return x.placa === placa && !x.hasta; })
      .sort(function (x, y) { return String(y.desde).localeCompare(String(x.desde)); })[0];
    return a ? { asignacion: a, conductor: obtener('conductores', a.conductorId) } : null;
  }

  /** Asigna un conductor: cierra la asignación vigente y actualiza el vehículo del panel. */
  function asignarConductor(placa, conductorId, desde) {
    const c = obtener('conductores', conductorId);
    if (!c) throw new Error('Selecciona un conductor registrado.');
    if (c.estado !== 'Activo') throw new Error('El conductor está ' + c.estado.toLowerCase() + '. Solo se pueden asignar conductores activos.');
    if (!desde) throw new Error('Indica la fecha de asignación.');
    const lista = todos('asignaciones');
    const vigente = lista.find(function (a) { return a.placa === placa && !a.hasta; });
    if (vigente && vigente.conductorId === conductorId) throw new Error(c.nombre + ' ya es el conductor asignado.');
    if (vigente && desde < vigente.desde) throw new Error('La fecha no puede ser anterior a la asignación vigente (' + vigente.desde + ').');
    // Si el conductor tenía otro vehículo, se cierra esa asignación.
    lista.forEach(function (a) {
      if (!a.hasta && (a.placa === placa || a.conductorId === conductorId)) a.hasta = desde;
    });
    lista.push({ id: uid('asg'), placa: placa, conductorId: conductorId, nombre: c.nombre, desde: desde, hasta: '', creado: new Date().toISOString(), adjuntos: [] });
    Repo.escribir('asignaciones', lista);
    // Compatibilidad con el módulo existente: el vehículo guarda el nombre.
    const v = Core.getVehiculo(placa);
    if (v && v.conductor !== c.nombre) Core.guardarVehiculo(Object.assign({}, v, { conductor: c.nombre }), placa);
    avisar();
  }

  /**
   * Cuando el formulario original de vehículos cambia el nombre del conductor,
   * se relaciona con el registro de conductores (sin duplicar si ya existe).
   */
  function sincronizarConductor(placa, nombre) {
    nombre = String(nombre || '').trim();
    if (!nombre) return;
    const actual = conductorActual(placa);
    if (actual && actual.conductor && actual.conductor.nombre.toLowerCase() === nombre.toLowerCase()) return;
    let c = todos('conductores').find(function (x) { return x.nombre.toLowerCase() === nombre.toLowerCase(); });
    if (!c) {
      c = guardar('conductores', { nombre: nombre, identificacion: '', telefono: '', licencia: '', categoria: '', vencimientoLicencia: '', estado: 'Activo', incompleto: true });
    }
    try { asignarConductor(placa, c.id, Calc.hoyISO()); } catch (err) { console.warn('[FleetCare]', err.message); }
  }

  /* ---------- Vehículos: cambio de placa y eliminación ---------- */
  function renombrarPlaca(anterior, nueva) {
    const fichas = Repo.leer('fichas') || {};
    if (fichas[anterior]) { fichas[nueva] = Object.assign({}, fichas[anterior], { placa: nueva }); delete fichas[anterior]; }
    Repo.escribir('fichas', fichas);
    COLECCIONES.forEach(function (col) {
      const lista = todos(col);
      let cambio = false;
      lista.forEach(function (x) { if (x.placa === anterior) { x.placa = nueva; cambio = true; } });
      if (cambio) Repo.escribir(col, lista);
    });
    avisar();
  }
  function eliminarVehiculo(placa) {
    const fichas = Repo.leer('fichas') || {};
    if (fichas[placa] && fichas[placa].fotoId) Archivos.eliminar(fichas[placa].fotoId);
    delete fichas[placa];
    Repo.escribir('fichas', fichas);
    COLECCIONES.forEach(function (col) {
      if (col === 'conductores') return; // los conductores no pertenecen a un vehículo
      const lista = todos(col);
      lista.filter(function (x) { return x.placa === placa; }).forEach(function (x) { (x.adjuntos || []).forEach(function (a) { Archivos.eliminar(a.id); }); });
      Repo.escribir(col, lista.filter(function (x) { return x.placa !== placa; }));
    });
    avisar();
  }
  Core.alRenombrarPlaca(renombrarPlaca);

  /* ============================================================
     Expediente completo (lo que consume la interfaz)
     ============================================================ */
  function expediente(placa) {
    const exp = { placa: placa, vehiculo: Core.getVehiculo(placa), ficha: ficha(placa) };
    COLECCIONES.forEach(function (col) { if (col !== 'conductores') exp[col] = dePlaca(col, placa); });
    exp.envios = Core.getEnvios().filter(function (e) { return e.vehiculo === placa; });
    return exp;
  }

  /* ============================================================
     Archivos adjuntos (IndexedDB, solo para la demostración)
     ============================================================ */
  const MAX_ARCHIVO = 5 * 1024 * 1024;
  const TIPOS_ARCHIVO = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  const Archivos = (function () {
    let dbp = null;
    function db() {
      if (dbp) return dbp;
      dbp = new Promise(function (ok, fallo) {
        if (!global.indexedDB) { fallo(new Error('Este navegador no permite guardar archivos.')); return; }
        const req = global.indexedDB.open('cticol-fleetcare', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('adjuntos'); };
        req.onsuccess = function () { ok(req.result); };
        req.onerror = function () { fallo(req.error || new Error('No fue posible abrir el almacén de archivos.')); };
      });
      return dbp;
    }
    function tx(modo, fn) {
      return db().then(function (d) {
        return new Promise(function (ok, fallo) {
          const t = d.transaction('adjuntos', modo);
          const r = fn(t.objectStore('adjuntos'));
          t.oncomplete = function () { ok(r && r.result); };
          t.onerror = function () { fallo(t.error); };
        });
      });
    }
    function validar(file) {
      if (TIPOS_ARCHIVO.indexOf(file.type) < 0) return 'El archivo «' + file.name + '» no es PDF ni imagen (JPG, PNG o WEBP).';
      if (file.size > MAX_ARCHIVO) return 'El archivo «' + file.name + '» pesa más de 5 MB.';
      return '';
    }
    function guardarArchivo(file) {
      const err = validar(file);
      if (err) return Promise.reject(new Error(err));
      const meta = { id: uid('adj'), nombre: file.name, tipo: file.type, tamano: file.size, fecha: new Date().toISOString() };
      return tx('readwrite', function (s) { return s.put(file, meta.id); }).then(function () { return meta; });
    }
    function obtenerArchivo(id) { return tx('readonly', function (s) { return s.get(id); }); }
    function eliminarArchivo(id) { return tx('readwrite', function (s) { return s.delete(id); }).catch(function () {}); }
    function limpiar() { return tx('readwrite', function (s) { return s.clear(); }).catch(function () {}); }
    return { guardar: guardarArchivo, obtener: obtenerArchivo, eliminar: eliminarArchivo, validar: validar, limpiar: limpiar, MAX: MAX_ARCHIVO };
  })();

  /* ---------- Sincronización entre pestañas ---------- */
  global.addEventListener('storage', function (ev) {
    if (ev.key === null || String(ev.key).indexOf(PREFIJO) === 0) avisar();
  });

  global.CTICOLFleetStore = {
    get persistente() { return Core.persistente; },
    COLECCIONES: COLECCIONES,
    ficha: ficha, guardarFicha: guardarFicha,
    lecturasKm: lecturasKm, validarKm: validarKm, actualizarKm: actualizarKm,
    todos: todos, dePlaca: dePlaca, obtener: obtener, guardar: guardar, eliminar: eliminar,
    renovarDocumento: renovarDocumento,
    eventoLlanta: eventoLlanta, retirarLlanta: retirarLlanta, eliminarEventoLlanta: eliminarEventoLlanta, posicionOcupada: posicionOcupada,
    conductorActual: conductorActual, asignarConductor: asignarConductor, sincronizarConductor: sincronizarConductor,
    eliminarVehiculo: eliminarVehiculo,
    expediente: expediente,
    Archivos: Archivos,
    alCambiar: function (fn) { oyentes.push(fn); },
    restablecer: function () { Archivos.limpiar(); sembrar(true); avisar(); }
  };
})(window);
