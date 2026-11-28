/**
 * CTICOL · Seguimiento de carga — Capa de almacenamiento
 * ------------------------------------------------------------
 * Única puerta de acceso a LocalStorage. Tanto el portal público
 * (tracking.js) como el panel administrativo (admin.js) leen y escriben
 * a través de este módulo, por eso ambos ven siempre la misma información.
 *
 * - Siembra los datos de demostración solo si LocalStorage está vacío.
 * - Nunca sobrescribe cambios hechos por el administrador (salvo "restablecer").
 * - Notifica cambios a otras pestañas mediante el evento nativo `storage`.
 * - Si LocalStorage no está disponible (modo privado estricto), trabaja
 *   en memoria y lo informa con `CTICOLStore.persistente === false`.
 */
(function (global) {
  'use strict';

  const DATA = global.CTICOL_DATA;
  const KEYS = {
    envios: 'cticol.mvp.envios',
    vehiculos: 'cticol.mvp.vehiculos',
    version: 'cticol.mvp.version'
  };
  // v2: agrega el histórico de despachos entregados (módulo de indicadores).
  // v3: el estado de vehículo «En ruta» pasa a llamarse «En operación» (FleetCare).
  const VERSION = '3';

  /* ---------- Acceso seguro a LocalStorage ---------- */
  let persistente = true;
  const memoria = {};
  try {
    const k = '__cticol_test__';
    global.localStorage.setItem(k, '1');
    global.localStorage.removeItem(k);
  } catch (err) {
    persistente = false;
    console.warn('[CTICOL] LocalStorage no disponible. Los cambios no se guardarán al recargar.', err);
  }

  function leer(clave) {
    try {
      const raw = persistente ? global.localStorage.getItem(clave) : memoria[clave];
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.error('[CTICOL] Datos dañados en ' + clave + '. Se restablecerán.', err);
      return null;
    }
  }
  function escribir(clave, valor) {
    const raw = JSON.stringify(valor);
    if (!persistente) { memoria[clave] = raw; return; }
    try {
      global.localStorage.setItem(clave, raw);
    } catch (err) {
      throw new Error('No fue posible guardar en el navegador (almacenamiento lleno o bloqueado).');
    }
  }

  /* ---------- Inicialización ---------- */
  function sembrar(forzar) {
    const actuales = leer(KEYS.envios);
    if (forzar || !Array.isArray(actuales)) {
      escribir(KEYS.envios, DATA.crearEnvios().concat(DATA.crearHistorico()));
    } else if (String(leer(KEYS.version)) !== VERSION) {
      // Actualización desde una versión anterior: se agrega el histórico
      // SIN tocar los despachos que el administrador ya creó o modificó.
      const existentes = {};
      actuales.forEach(function (e) { existentes[e.remesa] = true; });
      const nuevos = DATA.crearHistorico().filter(function (e) { return !existentes[e.remesa]; });
      escribir(KEYS.envios, actuales.concat(nuevos));
    }
    if (forzar || !Array.isArray(leer(KEYS.vehiculos))) {
      escribir(KEYS.vehiculos, DATA.crearVehiculos());
    } else if (String(leer(KEYS.version)) !== VERSION) {
      // Migración v3: conserva la flota del administrador y solo renombra el estado.
      escribir(KEYS.vehiculos, leer(KEYS.vehiculos).map(function (v) {
        return v.estado === 'En ruta' ? Object.assign({}, v, { estado: 'En operación' }) : v;
      }));
    }
    escribir(KEYS.version, VERSION);
  }
  sembrar(false);

  /* ---------- Utilidades ---------- */
  const REGEX_REMESA = /^CTI-\d{4}-\d{5}$/;

  /** Normaliza lo que escribe el usuario: "cti 2026 125" → "CTI-2026-00125". */
  function normalizarRemesa(valor) {
    const limpio = String(valor || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const m = limpio.match(/^CTI(\d{4})(\d{1,5})$/);
    if (m) return 'CTI-' + m[1] + '-' + m[2].padStart(5, '0');
    return String(valor || '').trim().toUpperCase();
  }

  function ahora() { return new Date().toISOString(); }
  function uid(prefijo) { return prefijo + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* ---------- Envíos ---------- */
  function getEnvios() { return leer(KEYS.envios) || []; }
  function setEnvios(lista) { escribir(KEYS.envios, lista); }

  function getEnvio(remesa) {
    const codigo = normalizarRemesa(remesa);
    return getEnvios().find(function (e) { return e.remesa === codigo; }) || null;
  }

  function existeRemesa(remesa) { return !!getEnvio(remesa); }

  /** Siguiente consecutivo disponible para el año en curso. */
  function siguienteRemesa() {
    const anio = new Date().getFullYear();
    const max = getEnvios().reduce(function (acc, e) {
      const m = e.remesa.match(/^CTI-(\d{4})-(\d{5})$/);
      return m && Number(m[1]) === anio ? Math.max(acc, Number(m[2])) : acc;
    }, 124);
    return 'CTI-' + anio + '-' + String(max + 1).padStart(5, '0');
  }

  function crearEnvio(datos) {
    const lista = getEnvios();
    const remesa = normalizarRemesa(datos.remesa);
    if (!REGEX_REMESA.test(remesa)) throw new Error('El número de remesa debe tener el formato CTI-AAAA-NNNNN.');
    if (lista.some(function (e) { return e.remesa === remesa; })) throw new Error('Ya existe un envío con la remesa ' + remesa + '.');
    const fecha = ahora();
    const envio = Object.assign({}, datos, {
      remesa: remesa,
      estado: 'registrada',
      historial: [{ estado: 'registrada', fecha: fecha, descripcion: datos.notaInicial || DATA.ESTADOS.registrada.descripcion, ubicacion: datos.origen }],
      novedades: [],
      creado: fecha,
      actualizado: fecha
    });
    delete envio.notaInicial;
    lista.unshift(envio);
    setEnvios(lista);
    return envio;
  }

  /** Edita la información general. El estado y el historial no se tocan aquí. */
  function actualizarEnvio(remesa, cambios) {
    const lista = getEnvios();
    const i = lista.findIndex(function (e) { return e.remesa === remesa; });
    if (i < 0) throw new Error('El envío ' + remesa + ' ya no existe.');
    const permitido = ['cliente', 'origen', 'destino', 'mercancia', 'detalleCarga', 'fechaDespacho', 'fechaEntrega', 'vehiculo'];
    permitido.forEach(function (campo) { if (campo in cambios) lista[i][campo] = cambios[campo]; });
    lista[i].actualizado = ahora();
    setEnvios(lista);
    return lista[i];
  }

  /** Cambia el estado: registra fecha/hora y agrega el movimiento al historial. */
  function cambiarEstado(remesa, estado, descripcion, ubicacion) {
    if (!DATA.ESTADOS[estado]) throw new Error('Estado no válido.');
    const lista = getEnvios();
    const e = lista.find(function (x) { return x.remesa === remesa; });
    if (!e) throw new Error('El envío ' + remesa + ' ya no existe.');
    const fecha = ahora();
    e.estado = estado;
    e.historial.push({
      estado: estado, fecha: fecha,
      descripcion: (descripcion || '').trim() || DATA.ESTADOS[estado].descripcion,
      ubicacion: (ubicacion || '').trim()
    });
    // Al entregar, las novedades abiertas se dan por cerradas.
    if (estado === 'entregado') e.novedades.forEach(function (n) { n.resuelta = true; });
    e.actualizado = fecha;
    setEnvios(lista);
    return e;
  }

  /** Registra una novedad y, si se pide, pasa el envío al estado "Presenta novedad". */
  function registrarNovedad(remesa, tipo, descripcion, ubicacion, marcarEstado) {
    const lista = getEnvios();
    const e = lista.find(function (x) { return x.remesa === remesa; });
    if (!e) throw new Error('El envío ' + remesa + ' ya no existe.');
    const fecha = ahora();
    e.novedades.push({ id: uid('nov'), tipo: tipo, descripcion: descripcion.trim(), fecha: fecha, resuelta: false });
    if (marcarEstado) {
      e.estado = 'novedad';
      e.historial.push({ estado: 'novedad', fecha: fecha, descripcion: tipo + ': ' + descripcion.trim(), ubicacion: (ubicacion || '').trim() });
    }
    e.actualizado = fecha;
    setEnvios(lista);
    return e;
  }

  function resolverNovedad(remesa, idNovedad) {
    const lista = getEnvios();
    const e = lista.find(function (x) { return x.remesa === remesa; });
    if (!e) throw new Error('El envío ' + remesa + ' ya no existe.');
    const n = e.novedades.find(function (x) { return x.id === idNovedad; });
    if (!n) throw new Error('La novedad ya no existe.');
    n.resuelta = true;
    n.fechaResuelta = ahora();
    e.actualizado = n.fechaResuelta;
    setEnvios(lista);
    return e;
  }

  function eliminarEnvio(remesa) {
    const lista = getEnvios();
    const nueva = lista.filter(function (e) { return e.remesa !== remesa; });
    if (nueva.length === lista.length) throw new Error('El envío ' + remesa + ' ya no existe.');
    setEnvios(nueva);
  }

  /* ---------- Vehículos ---------- */
  function getVehiculos() { return leer(KEYS.vehiculos) || []; }
  function setVehiculos(lista) { escribir(KEYS.vehiculos, lista); }
  function getVehiculo(placa) {
    return getVehiculos().find(function (v) { return v.placa === placa; }) || null;
  }
  function normalizarPlaca(p) {
    const s = String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return s.length === 6 ? s.slice(0, 3) + ' ' + s.slice(3) : s;
  }

  function guardarVehiculo(datos, placaOriginal) {
    const lista = getVehiculos();
    const placa = normalizarPlaca(datos.placa);
    if (!/^[A-Z]{3} \d{3}$/.test(placa)) throw new Error('La placa debe tener tres letras y tres números (ej. TKM 482).');
    const duplicada = lista.some(function (v) { return v.placa === placa && v.placa !== placaOriginal; });
    if (duplicada) throw new Error('Ya existe un vehículo con la placa ' + placa + '.');
    if (DATA.ESTADOS_VEHICULO.indexOf(datos.estado) < 0) throw new Error('Estado operativo no válido.');
    const registro = { placa: placa, tipo: datos.tipo, conductor: datos.conductor.trim(), estado: datos.estado };
    if (placaOriginal) {
      const i = lista.findIndex(function (v) { return v.placa === placaOriginal; });
      if (i < 0) throw new Error('El vehículo ya no existe.');
      lista[i] = registro;
      // Si cambió la placa, actualizar los despachos que la tenían asignada
      // y avisar a otros módulos (expediente FleetCare) para que la renombren.
      if (placaOriginal !== placa) {
        const envios = getEnvios();
        envios.forEach(function (e) { if (e.vehiculo === placaOriginal) e.vehiculo = placa; });
        setEnvios(envios);
        oyentesPlaca.forEach(function (fn) { fn(placaOriginal, placa); });
      }
    } else {
      lista.push(registro);
    }
    setVehiculos(lista);
    return registro;
  }

  /** Otros módulos se suscriben para enterarse cuando una placa cambia. */
  const oyentesPlaca = [];
  function alRenombrarPlaca(fn) { oyentesPlaca.push(fn); }

  function eliminarVehiculo(placa) {
    const enUso = getEnvios().filter(function (e) { return e.vehiculo === placa && e.estado !== 'entregado'; });
    if (enUso.length) throw new Error('El vehículo ' + placa + ' está asignado a ' + enUso.length + ' despacho(s) activo(s). Reasígnelos antes de eliminarlo.');
    setVehiculos(getVehiculos().filter(function (v) { return v.placa !== placa; }));
    const envios = getEnvios();
    envios.forEach(function (e) { if (e.vehiculo === placa) e.vehiculo = ''; });
    setEnvios(envios);
  }

  /* ---------- Sincronización entre pestañas ----------
   * El evento `storage` se dispara en las OTRAS pestañas del mismo origen
   * cuando una de ellas escribe en LocalStorage. */
  function alCambiar(callback) {
    global.addEventListener('storage', function (ev) {
      if (ev.key === null || ev.key === KEYS.envios || ev.key === KEYS.vehiculos) callback(ev.key);
    });
  }

  global.CTICOLStore = {
    get persistente() { return persistente; },
    REGEX_REMESA: REGEX_REMESA,
    normalizarRemesa: normalizarRemesa,
    normalizarPlaca: normalizarPlaca,
    getEnvios: getEnvios,
    getEnvio: getEnvio,
    existeRemesa: existeRemesa,
    siguienteRemesa: siguienteRemesa,
    crearEnvio: crearEnvio,
    actualizarEnvio: actualizarEnvio,
    cambiarEstado: cambiarEstado,
    registrarNovedad: registrarNovedad,
    resolverNovedad: resolverNovedad,
    eliminarEnvio: eliminarEnvio,
    getVehiculos: getVehiculos,
    getVehiculo: getVehiculo,
    guardarVehiculo: guardarVehiculo,
    eliminarVehiculo: eliminarVehiculo,
    alRenombrarPlaca: alRenombrarPlaca,
    restablecer: function () { sembrar(true); },
    alCambiar: alCambiar
  };

  /* ---------- Formato compartido (es-CO) ---------- */
  const fFecha = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
  const fFechaHora = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  const fHora = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true });

  global.CTICOLFmt = {
    /** "2026-11-20" (fecha sin hora) → "20 nov 2026" sin desfase de zona horaria. */
    fecha: function (iso) {
      if (!iso) return '—';
      const p = String(iso).slice(0, 10).split('-');
      const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
      return isNaN(d) ? '—' : fFecha.format(d).replace('.', '');
    },
    fechaHora: function (iso) {
      const d = new Date(iso);
      return isNaN(d) ? '—' : fFechaHora.format(d).replace('.', '').replace(/\s+/g, ' ');
    },
    hora: function (iso) {
      const d = new Date(iso);
      return isNaN(d) ? '—' : fHora.format(d).replace(/\s+/g, ' ');
    },
    relativo: function (iso) {
      const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
      if (isNaN(s)) return '';
      if (s < 60) return 'hace un momento';
      if (s < 3600) return 'hace ' + Math.round(s / 60) + ' min';
      if (s < 86400) return 'hace ' + Math.round(s / 3600) + ' h';
      const d = Math.round(s / 86400);
      return d === 1 ? 'hace 1 día' : 'hace ' + d + ' días';
    },
    /** Escapa texto antes de insertarlo como HTML. */
    esc: function (txt) {
      return String(txt == null ? '' : txt)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
  };
})(window);
