/**
 * CTICOL · Seguimiento de carga — Panel administrativo (Módulo B)
 * ------------------------------------------------------------
 * - Acceso SIMULADO (sessionStorage). No es seguridad real.
 * - Indicadores, tabla de despachos con búsqueda y filtros.
 * - Crear, editar, eliminar, ver detalle, cambiar estado y registrar novedades.
 * - Gestión básica de vehículos y asignación a despachos.
 * Todo se guarda con CTICOLStore (LocalStorage), que el portal público lee.
 */
(function () {
  'use strict';

  const Store = window.CTICOLStore;
  const Fmt = window.CTICOLFmt;
  const D = window.CTICOL_DATA;
  const ESTADOS = D.ESTADOS;
  const esc = Fmt.esc;
  const $ = function (id) { return document.getElementById(id); };

  /* ============================================================
     1. Acceso simulado
     ============================================================ */
  const CREDENCIALES = { correo: 'admin@cticoldemo.com', clave: 'CTICOL2026' };
  const SESION = 'cticol.mvp.sesion';

  function haySesion() {
    try { return sessionStorage.getItem(SESION) === CREDENCIALES.correo; } catch (e) { return false; }
  }
  function mostrarApp() {
    $('vista-login').hidden = true;
    $('vista-app').hidden = false;
    renderTodo();
    // Enlace directo a un expediente: #expediente/TKM%20482/documentos
    const exp = location.hash.match(/^#expediente\/([^/]+)(?:\/([a-z]+))?$/);
    if (exp && window.CTICOLFleet && Store.getVehiculo(decodeURIComponent(exp[1]))) {
      window.CTICOLFleet.abrir(decodeURIComponent(exp[1]), exp[2]);
    } else {
      irAVista(['#vehiculos', '#monitoreo', '#indicadores'].indexOf(location.hash) >= 0 ? location.hash.slice(1) : 'despachos', false);
    }
    if (!Store.persistente) toast('Este navegador bloquea LocalStorage: los cambios se perderán al recargar.', 'alerta');
  }
  function mostrarLogin() {
    $('vista-app').hidden = true;
    $('vista-login').hidden = false;
    Monitor.detener();
    $('login-correo').focus();
  }

  $('form-login').addEventListener('submit', function (ev) {
    ev.preventDefault();
    const correo = $('login-correo').value.trim().toLowerCase();
    const clave = $('login-clave').value;
    const err = $('login-error');
    $('login-correo').classList.remove('is-invalid');
    $('login-clave').classList.remove('is-invalid');
    if (!correo || !clave) {
      err.textContent = 'Escribe el correo y la contraseña.';
      if (!correo) $('login-correo').classList.add('is-invalid');
      if (!clave) $('login-clave').classList.add('is-invalid');
      return;
    }
    if (correo !== CREDENCIALES.correo || clave !== CREDENCIALES.clave) {
      err.textContent = 'El correo o la contraseña no coinciden con las credenciales de demostración.';
      $('login-clave').classList.add('is-invalid');
      $('login-clave').select();
      return;
    }
    err.textContent = '';
    try { sessionStorage.setItem(SESION, CREDENCIALES.correo); } catch (e) { /* la sesión dura hasta recargar */ }
    mostrarApp();
  });

  $('usar-demo').addEventListener('click', function () {
    $('login-correo').value = CREDENCIALES.correo;
    $('login-clave').value = CREDENCIALES.clave;
    $('login-error').textContent = '';
    $('form-login').querySelector('[type=submit]').focus();
  });

  $('ver-clave').addEventListener('click', function () {
    const input = $('login-clave');
    const visible = input.type === 'text';
    input.type = visible ? 'password' : 'text';
    this.setAttribute('aria-pressed', String(!visible));
    this.setAttribute('aria-label', visible ? 'Mostrar contraseña' : 'Ocultar contraseña');
    this.querySelector('i').className = visible ? 'bi bi-eye' : 'bi bi-eye-slash';
  });

  $('btn-salir').addEventListener('click', function () {
    try { sessionStorage.removeItem(SESION); } catch (e) { /* nada */ }
    $('form-login').reset();
    history.replaceState(null, '', location.pathname);
    mostrarLogin();
  });

  /* ============================================================
     2. Navegación entre vistas
     ============================================================ */
  function irAVista(vista, foco) {
    $('vista-despachos').hidden = vista !== 'despachos';
    $('vista-vehiculos').hidden = vista !== 'vehiculos';
    $('vista-expediente').hidden = true;
    $('vista-monitoreo').hidden = vista !== 'monitoreo';
    $('vista-indicadores').hidden = vista !== 'indicadores';
    if (vista === 'indicadores' && window.CTICOLReportes) window.CTICOLReportes.render();
    if (vista === 'monitoreo') Monitor.iniciar(); else Monitor.detener();
    document.querySelectorAll('.tabs-nav .nav-link').forEach(function (a) {
      const activa = a.dataset.vista === vista;
      a.classList.toggle('active', activa);
      if (activa) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    history.replaceState(null, '', '#' + vista);
    const menu = bootstrap.Offcanvas.getInstance($('menu-admin'));
    if (menu) menu.hide();
    window.scrollTo(0, 0);
    if (foco) $('contenido').focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-vista]').forEach(function (a) {
    a.addEventListener('click', function (ev) { ev.preventDefault(); irAVista(a.dataset.vista, true); });
  });

  /* ============================================================
     3. Indicadores y tabla de despachos
     ============================================================ */
  const GRUPOS = {
    'g:transito': { nombre: 'En tránsito', nota: 'En carretera o en destino', estados: ['transito', 'destino'], icono: 'bi-truck' },
    'g:pendientes': { nombre: 'Pendientes', nota: 'Por salir de origen', estados: ['registrada', 'recogida', 'despacho'], icono: 'bi-hourglass-split' },
    'g:entregados': { nombre: 'Entregados', nota: 'Remesas cumplidas', estados: ['entregado'], icono: 'bi-check2-circle' },
    'g:novedad': { nombre: 'Con novedades', nota: 'Requieren seguimiento', estados: null, icono: 'bi-exclamation-triangle' }
  };
  const filtro = { texto: '', estado: '' };
  const PAGINA = 15;
  let limite = PAGINA;

  function tieneNovedad(e) {
    return e.estado === 'novedad' || e.novedades.some(function (n) { return !n.resuelta; });
  }
  function cumpleEstado(e, valor) {
    if (!valor) return true;
    if (valor === 'g:novedad') return tieneNovedad(e);
    if (GRUPOS[valor]) return GRUPOS[valor].estados.indexOf(e.estado) >= 0;
    return e.estado === valor;
  }

  function llenarFiltroEstados() {
    const sel = $('filtro-estado');
    let html = '<option value="">Todos los estados</option><optgroup label="Estado">';
    Object.keys(ESTADOS).forEach(function (k) { html += '<option value="' + k + '">' + esc(ESTADOS[k].nombre) + '</option>'; });
    html += '</optgroup><optgroup label="Indicadores">';
    Object.keys(GRUPOS).forEach(function (k) { html += '<option value="' + k + '">' + esc(GRUPOS[k].nombre) + '</option>'; });
    sel.innerHTML = html + '</optgroup>';
  }

  function renderKpis(envios) {
    const total = envios.length;
    const tarjetas = [{ clave: '', nombre: 'Total de envíos', nota: 'Registrados en la plataforma', valor: total, icono: 'bi-boxes' }];
    Object.keys(GRUPOS).forEach(function (k) {
      tarjetas.push({
        clave: k, nombre: GRUPOS[k].nombre, nota: GRUPOS[k].nota, icono: GRUPOS[k].icono,
        valor: envios.filter(function (e) { return cumpleEstado(e, k); }).length
      });
    });
    $('kpis').innerHTML = tarjetas.map(function (t) {
      const activo = filtro.estado === t.clave;
      const parte = total ? Math.round(t.valor / total * 100) : 0;
      return '<button type="button" class="kpi kpi-' + (t.clave.replace('g:', '') || 'total') + (activo ? ' is-active' : '') + '" data-kpi="' + t.clave + '" aria-pressed="' + activo + '">' +
        '<span class="kpi-top"><span class="kpi-icon"><i class="bi ' + t.icono + '" aria-hidden="true"></i></span>' +
          (t.clave ? '<span class="kpi-share-txt">' + parte + ' %</span>' : '<span class="kpi-share-txt">Ver todos</span>') + '</span>' +
        '<span class="kpi-value">' + t.valor + '</span>' +
        '<span class="kpi-name">' + esc(t.nombre) + '</span>' +
        '<span class="kpi-note">' + esc(t.nota) + '</span>' +
        '<span class="kpi-share" aria-hidden="true"><span style="width:' + (t.clave ? parte : 100) + '%"></span></span>' +
      '</button>';
    }).join('');
  }

  $('kpis').addEventListener('click', function (ev) {
    const b = ev.target.closest('[data-kpi]');
    if (!b) return;
    filtro.estado = filtro.estado === b.dataset.kpi ? '' : b.dataset.kpi;
    limite = PAGINA;
    $('filtro-estado').value = filtro.estado;
    renderDespachos();
  });

  $('buscar').addEventListener('input', function () { filtro.texto = this.value; limite = PAGINA; renderDespachos(); });
  $('filtro-estado').addEventListener('change', function () { filtro.estado = this.value; limite = PAGINA; renderDespachos(); });

  /** Contadores de la barra lateral. */
  function contadoresMenu(envios) {
    const activos = envios.filter(function (e) { return e.estado !== 'entregado'; }).length;
    $('cnt-despachos').textContent = activos ? activos : '';
    $('cnt-vehiculos').textContent = Store.getVehiculos().length;
    const mov = Sim.flota(Store.getVehiculos(), envios).filter(function (i) { return i.modo === 'movimiento'; }).length;
    $('cnt-monitoreo').textContent = mov ? mov : '';
  }

  /* Barra superior: fecha y hora, e indicador de sincronización con el portal. */
  const fReloj = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true });
  function reloj() {
    const t = fReloj.format(new Date()).replace(/\s+/g, ' ');
    $('reloj').textContent = t.charAt(0).toUpperCase() + t.slice(1);
  }
  reloj();
  setInterval(reloj, 30000);
  let syncTimer = null;
  function marcarSync(texto) {
    const pill = $('sync');
    $('sync-texto').textContent = texto || 'Portal actualizado';
    pill.classList.remove('is-flash'); void pill.offsetWidth; pill.classList.add('is-flash');
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () { $('sync-texto').textContent = 'Portal sincronizado'; pill.classList.remove('is-flash'); }, 4000);
  }

  function renderDespachos() {
    const envios = Store.getEnvios();
    renderKpis(envios);
    contadoresMenu(envios);

    const q = filtro.texto.trim().toLowerCase();
    const lista = envios
      .filter(function (e) { return cumpleEstado(e, filtro.estado); })
      .filter(function (e) {
        if (!q) return true;
        return [e.remesa, e.cliente, e.origen, e.destino, e.vehiculo, ESTADOS[e.estado].nombre]
          .join(' ').toLowerCase().indexOf(q) >= 0;
      })
      .sort(function (a, b) { return b.remesa.localeCompare(a.remesa); });

    $('conteo').textContent = lista.length === envios.length
      ? envios.length + (envios.length === 1 ? ' despacho' : ' despachos')
      : lista.length + ' de ' + envios.length + ' despachos';

    const tbody = $('tabla-envios');
    if (!envios.length) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="empty"><i class="bi bi-inbox" aria-hidden="true"></i>' +
        '<p>No hay despachos registrados.</p>' +
        '<button type="button" class="btn btn-brand btn-sm" data-accion-tabla="crear"><i class="bi bi-plus-lg" aria-hidden="true"></i>Nuevo despacho</button></div></td></tr>';
      return;
    }
    if (!lista.length) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="empty"><i class="bi bi-funnel" aria-hidden="true"></i>' +
        '<p>Ningún despacho coincide con la búsqueda o el filtro.</p>' +
        '<button type="button" class="btn btn-outline-navy btn-sm" data-accion-tabla="limpiar">Limpiar filtros</button></div></td></tr>';
      return;
    }

    const visibles = lista.slice(0, limite);
    tbody.innerHTML = visibles.map(function (e) {
      const v = e.vehiculo ? Store.getVehiculo(e.vehiculo) : null;
      const r = esc(e.remesa);
      return '<tr' + (tieneNovedad(e) ? ' class="row-alert"' : '') + '>' +
        '<td data-label="Remesa"><button type="button" class="link-remesa" data-accion="detalle" data-remesa="' + r + '">' + r + '</button></td>' +
        '<td class="td-cliente" data-label="Cliente">' + esc(e.cliente) + '</td>' +
        '<td data-label="Origen">' + esc(e.origen) + '</td>' +
        '<td data-label="Destino">' + esc(e.destino) + '</td>' +
        '<td data-label="Vehículo">' + (v ? '<span class="plate plate--sm">' + esc(v.placa) + '</span><span class="td-sub">' + esc(v.conductor) + '</span>'
                    : (e.vehiculo ? '<span class="plate plate--sm">' + esc(e.vehiculo) + '</span>' : '<span class="td-muted">Sin asignar</span>')) + '</td>' +
        '<td data-label="Estado">' + badge(e.estado) + '</td>' +
        '<td class="td-fecha" data-label="Fecha"><span>' + esc(Fmt.fecha(e.fechaDespacho)) + '</span><span class="td-sub">Act. ' + esc(Fmt.relativo(e.actualizado)) + '</span></td>' +
        '<td class="text-end td-actions"><div class="row-actions">' +
          '<button type="button" class="btn btn-sm btn-outline-navy" data-accion="estado" data-remesa="' + r + '"><i class="bi bi-signpost-split" aria-hidden="true"></i><span class="d-none d-xl-inline">Estado</span><span class="visually-hidden d-xl-none">Cambiar estado de ' + r + '</span></button>' +
          '<div class="dropdown">' +
            '<button type="button" class="btn btn-sm btn-outline-navy" data-bs-toggle="dropdown" data-bs-popper-config=\'{"strategy":"fixed"}\' aria-expanded="false"><i class="bi bi-three-dots" aria-hidden="true"></i><span class="visually-hidden">Más acciones para ' + r + '</span></button>' +
            '<ul class="dropdown-menu dropdown-menu-end">' +
              '<li><button class="dropdown-item" type="button" data-accion="detalle" data-remesa="' + r + '"><i class="bi bi-eye" aria-hidden="true"></i>Ver detalle</button></li>' +
              '<li><button class="dropdown-item" type="button" data-accion="editar" data-remesa="' + r + '"><i class="bi bi-pencil" aria-hidden="true"></i>Editar información</button></li>' +
              '<li><button class="dropdown-item" type="button" data-accion="novedad" data-remesa="' + r + '"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i>Registrar novedad</button></li>' +
              '<li><a class="dropdown-item" href="../rastreo.html?remesa=' + encodeURIComponent(e.remesa) + '" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right" aria-hidden="true"></i>Ver en el portal</a></li>' +
              '<li><hr class="dropdown-divider"></li>' +
              '<li><button class="dropdown-item text-danger" type="button" data-accion="eliminar" data-remesa="' + r + '"><i class="bi bi-trash" aria-hidden="true"></i>Eliminar</button></li>' +
            '</ul>' +
          '</div>' +
        '</div></td>' +
      '</tr>';
    }).join('') +
    (lista.length > visibles.length
      ? '<tr class="row-more"><td colspan="8"><button type="button" class="btn btn-outline-navy btn-sm" data-accion-tabla="mas">Mostrar ' + Math.min(PAGINA, lista.length - visibles.length) + ' más</button>' +
        '<span class="td-muted ms-2">Mostrando ' + visibles.length + ' de ' + lista.length + '</span></td></tr>'
      : '');
  }

  function badge(clave) {
    const s = ESTADOS[clave];
    return '<span class="status-badge status-' + clave + '"><i class="bi ' + s.icono + '" aria-hidden="true"></i>' + esc(s.nombre) + '</span>';
  }

  // Delegación de acciones de la tabla
  $('tabla-envios').addEventListener('click', function (ev) {
    const t = ev.target.closest('[data-accion-tabla]');
    if (t) {
      if (t.dataset.accionTabla === 'crear') abrirFormEnvio(null);
      if (t.dataset.accionTabla === 'mas') { limite += PAGINA; renderDespachos(); }
      if (t.dataset.accionTabla === 'limpiar') {
        filtro.texto = ''; filtro.estado = '';
        $('buscar').value = ''; $('filtro-estado').value = '';
        renderDespachos();
      }
      return;
    }
    const b = ev.target.closest('[data-accion]');
    if (b && b.dataset.remesa) ejecutar(b.dataset.accion, b.dataset.remesa);
  });

  function ejecutar(accion, remesa) {
    if (!Store.getEnvio(remesa)) { toast('El despacho ' + remesa + ' ya no existe.', 'error'); renderTodo(); return; }
    if (accion === 'detalle') abrirDetalle(remesa);
    else if (accion === 'editar') abrirFormEnvio(remesa);
    else if (accion === 'estado') abrirEstado(remesa);
    else if (accion === 'novedad') abrirNovedad(remesa);
    else if (accion === 'eliminar') confirmarEliminarEnvio(remesa);
  }

  $('btn-nuevo').addEventListener('click', function () { abrirFormEnvio(null); });

  /* ============================================================
     4. Modales: utilidades para encadenarlos
     Bootstrap no apila modales; si se abre uno desde el detalle,
     se cierra el detalle primero y se vuelve a él al terminar.
     ============================================================ */
  const modal = {
    envio: new bootstrap.Modal($('modal-envio')),
    detalle: new bootstrap.Modal($('modal-detalle')),
    estado: new bootstrap.Modal($('modal-estado')),
    novedad: new bootstrap.Modal($('modal-novedad')),
    vehiculo: new bootstrap.Modal($('modal-vehiculo')),
    confirmar: new bootstrap.Modal($('modal-confirmar'))
  };
  let volverADetalle = null;  // remesa a la que regresar tras otro modal

  function abrirDesdeDetalle(fn) {
    const el = $('modal-detalle');
    if (el.classList.contains('show')) {
      volverADetalle = remesaDetalle;
      el.addEventListener('hidden.bs.modal', function una() { el.removeEventListener('hidden.bs.modal', una); fn(); });
      modal.detalle.hide();
    } else {
      fn();
    }
  }
  ['modal-envio', 'modal-estado', 'modal-novedad'].forEach(function (id) {
    $(id).addEventListener('hidden.bs.modal', function () {
      if (volverADetalle && Store.getEnvio(volverADetalle)) {
        const r = volverADetalle; volverADetalle = null; abrirDetalle(r);
      } else { volverADetalle = null; }
    });
  });

  function marcarInvalido(input, invalido) { input.classList.toggle('is-invalid', !!invalido); return !invalido; }

  /* ============================================================
     5. Crear / editar despacho
     ============================================================ */
  let remesaEditando = null;

  function opciones(lista, placeholder, seleccion) {
    return (placeholder ? '<option value="">' + esc(placeholder) + '</option>' : '') +
      lista.map(function (x) { return '<option value="' + esc(x) + '"' + (x === seleccion ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('');
  }

  function opcionesVehiculos(seleccion) {
    const activos = {};
    Store.getEnvios().forEach(function (e) { if (e.vehiculo && e.estado !== 'entregado') activos[e.vehiculo] = (activos[e.vehiculo] || 0) + 1; });
    return '<option value="">Sin asignar</option>' + Store.getVehiculos().map(function (v) {
      const mant = (v.estado === 'En mantenimiento' || v.estado === 'Fuera de servicio') && v.placa !== seleccion;
      const carga = activos[v.placa] ? ', ' + activos[v.placa] + ' despacho(s) activo(s)' : '';
      return '<option value="' + esc(v.placa) + '"' + (v.placa === seleccion ? ' selected' : '') + (mant ? ' disabled' : '') + '>' +
        esc(v.placa + ', ' + v.tipo + ', ' + v.conductor + (mant ? ' (' + v.estado.toLowerCase() + ')' : carga)) + '</option>';
    }).join('');
  }

  function hoyMas(dias) {
    const d = new Date(); d.setDate(d.getDate() + dias);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function abrirFormEnvio(remesa) {
    abrirDesdeDetalle(function () {
      const form = $('form-envio');
      form.reset();
      form.querySelectorAll('.is-invalid').forEach(function (x) { x.classList.remove('is-invalid'); });
      $('envio-error').textContent = '';
      const ciudades = Object.keys(D.CIUDADES);
      const e = remesa ? Store.getEnvio(remesa) : null;
      remesaEditando = e ? e.remesa : null;

      $('t-modal-envio').textContent = e ? 'Editar despacho ' + e.remesa : 'Nuevo despacho';
      $('btn-guardar-envio').textContent = e ? 'Guardar cambios' : 'Crear despacho';
      $('f-remesa').value = e ? e.remesa : Store.siguienteRemesa();
      $('f-remesa').readOnly = !!e;
      $('f-remesa-ayuda').textContent = e ? 'El número de remesa no se puede cambiar.' : 'Formato CTI-AAAA-NNNNN. Se propone el siguiente consecutivo.';
      $('f-cliente').value = e ? e.cliente : '';
      $('f-origen').innerHTML = opciones(ciudades, 'Selecciona una ciudad', e && e.origen);
      $('f-destino').innerHTML = opciones(ciudades, 'Selecciona una ciudad', e && e.destino);
      $('f-mercancia').innerHTML = opciones(D.TIPOS_MERCANCIA, 'Selecciona el tipo', e && e.mercancia);
      $('f-detalle').value = e ? (e.detalleCarga || '') : '';
      $('f-despacho').value = e ? e.fechaDespacho : hoyMas(0);
      $('f-entrega').value = e ? e.fechaEntrega : hoyMas(2);
      $('f-vehiculo').innerHTML = opcionesVehiculos(e ? e.vehiculo : '');
      $('grupo-nota').hidden = !!e;
      infoVehiculo();
      modal.envio.show();
    });
  }
  $('modal-envio').addEventListener('shown.bs.modal', function () {
    (remesaEditando ? $('f-cliente') : $('f-cliente')).focus();
  });

  function infoVehiculo() {
    const v = Store.getVehiculo($('f-vehiculo').value);
    $('f-vehiculo-info').textContent = v
      ? 'Conductor: ' + v.conductor + '. Estado operativo: ' + v.estado.toLowerCase() + '.'
      : 'Puedes dejarlo sin asignar y hacerlo después.';
  }
  $('f-vehiculo').addEventListener('change', infoVehiculo);
  $('form-envio').addEventListener('input', function (ev) { ev.target.classList.remove('is-invalid'); });
  $('form-envio').addEventListener('change', function (ev) { ev.target.classList.remove('is-invalid'); });

  $('form-envio').addEventListener('submit', function (ev) {
    ev.preventDefault();
    const remesa = Store.normalizarRemesa($('f-remesa').value);
    $('f-remesa').value = remesa;
    const datos = {
      remesa: remesa,
      cliente: $('f-cliente').value.trim(),
      origen: $('f-origen').value,
      destino: $('f-destino').value,
      mercancia: $('f-mercancia').value,
      detalleCarga: $('f-detalle').value.trim(),
      fechaDespacho: $('f-despacho').value,
      fechaEntrega: $('f-entrega').value,
      vehiculo: $('f-vehiculo').value,
      notaInicial: $('f-nota').value.trim()
    };

    let ok = true;
    if (!remesaEditando) {
      const duplicada = Store.existeRemesa(remesa);
      $('f-remesa-fb').textContent = duplicada ? 'Ya existe un despacho con la remesa ' + remesa + '.' : 'Escribe una remesa con el formato CTI-2026-00132.';
      ok = marcarInvalido($('f-remesa'), !Store.REGEX_REMESA.test(remesa) || duplicada) && ok;
    }
    ok = marcarInvalido($('f-cliente'), datos.cliente.length < 3) && ok;
    ok = marcarInvalido($('f-origen'), !datos.origen) && ok;
    $('f-destino-fb').textContent = datos.destino && datos.destino === datos.origen ? 'El destino debe ser distinto al origen.' : 'Selecciona la ciudad de destino.';
    ok = marcarInvalido($('f-destino'), !datos.destino || datos.destino === datos.origen) && ok;
    ok = marcarInvalido($('f-mercancia'), !datos.mercancia) && ok;
    ok = marcarInvalido($('f-despacho'), !datos.fechaDespacho) && ok;
    $('f-entrega-fb').textContent = datos.fechaEntrega ? 'La entrega no puede ser anterior al despacho.' : 'Indica la fecha estimada de entrega.';
    ok = marcarInvalido($('f-entrega'), !datos.fechaEntrega || (datos.fechaDespacho && datos.fechaEntrega < datos.fechaDespacho)) && ok;

    if (!ok) {
      $('envio-error').textContent = 'Revisa los campos marcados.';
      const primero = $('form-envio').querySelector('.is-invalid');
      if (primero) primero.focus();
      return;
    }

    try {
      if (remesaEditando) {
        delete datos.remesa; delete datos.notaInicial;
        Store.actualizarEnvio(remesaEditando, datos);
        toast('Cambios guardados en ' + remesaEditando + '.', 'ok');
      } else {
        const nuevo = Store.crearEnvio(datos);
        toast('Despacho ' + nuevo.remesa + ' creado en estado «Solicitud registrada».', 'ok');
      }
      modal.envio.hide();
      renderTodo();
    } catch (err) {
      $('envio-error').textContent = err.message;
    }
  });

  /* ============================================================
     6. Detalle
     ============================================================ */
  let remesaDetalle = null;

  function abrirDetalle(remesa) {
    remesaDetalle = remesa;
    if (!renderDetalle()) return;
    modal.detalle.show();
  }

  function renderDetalle() {
    const e = Store.getEnvio(remesaDetalle);
    if (!e) return false;
    const v = e.vehiculo ? Store.getVehiculo(e.vehiculo) : null;
    $('t-modal-detalle').textContent = 'Despacho ' + e.remesa;
    $('detalle-portal').href = '../rastreo.html?remesa=' + encodeURIComponent(e.remesa);

    function f(etq, val) { return '<div><dt>' + etq + '</dt><dd>' + val + '</dd></div>'; }
    const historial = e.historial.slice().reverse().map(function (h, i) {
      return '<li class="' + (i === 0 ? 'is-last' : '') + (h.estado === 'novedad' ? ' is-incident' : '') + '">' +
        '<span class="hist-icon"><i class="bi ' + ESTADOS[h.estado].icono + '" aria-hidden="true"></i></span>' +
        '<div><p class="hist-title">' + esc(ESTADOS[h.estado].nombre) + (i === 0 ? ' <span class="hist-now">Actual</span>' : '') + '</p>' +
        '<p class="hist-meta">' + esc(Fmt.fechaHora(h.fecha)) + (h.ubicacion ? ', ' + esc(h.ubicacion) : '') + '</p>' +
        '<p class="hist-desc">' + esc(h.descripcion) + '</p></div></li>';
    }).join('');

    const novedades = e.novedades.length ? e.novedades.slice().reverse().map(function (n) {
      return '<li class="' + (n.resuelta ? 'is-closed' : 'is-open') + '">' +
        '<div class="nov-top"><strong>' + esc(n.tipo) + '</strong><span class="nov-state">' + (n.resuelta ? 'Resuelta' : 'Abierta') + '</span></div>' +
        '<p>' + esc(n.descripcion) + '</p>' +
        (n.solucion ? '<p class="nov-sol"><strong>Solución:</strong> ' + esc(n.solucion) + '</p>' : '') +
        '<div class="nov-foot"><time>' + esc(Fmt.fechaHora(n.fecha)) + '</time>' +
        (n.resuelta ? '' : '<button type="button" class="btn btn-sm btn-outline-navy" data-resolver="' + esc(n.id) + '"><i class="bi bi-check2" aria-hidden="true"></i>Marcar como resuelta</button>') +
        '</div></li>';
    }).join('') : '';

    $('detalle-cuerpo').innerHTML =
      '<div class="detail-head">' + badge(e.estado) + '<span class="detail-route">' + esc(e.origen) + ' <i class="bi bi-arrow-right" aria-label="hacia"></i> ' + esc(e.destino) + '</span></div>' +
      '<div class="row g-4">' +
        '<div class="col-lg-5">' +
          '<dl class="detail-grid">' +
            f('Cliente', esc(e.cliente)) +
            f('Tipo de mercancía', esc(e.mercancia) + (e.detalleCarga ? '<small>' + esc(e.detalleCarga) + '</small>' : '')) +
            f('Fecha de despacho', esc(Fmt.fecha(e.fechaDespacho))) +
            f('Entrega estimada', esc(Fmt.fecha(e.fechaEntrega))) +
            f('Vehículo', v ? '<span class="plate plate--sm">' + esc(v.placa) + '</span> ' + esc(v.tipo) : '<span class="td-muted">Sin asignar</span>') +
            f('Conductor', v ? esc(v.conductor) : '<span class="td-muted">Sin asignar</span>') +
            f('Creado', esc(Fmt.fechaHora(e.creado))) +
            f('Última actualización', esc(Fmt.fechaHora(e.actualizado))) +
          '</dl>' +
          (window.CTICOLReportes ? window.CTICOLReportes.resumenTiempos(e) : '') +
          '<h3 class="detail-h">Novedades del transporte</h3>' +
          (novedades ? '<ul class="nov-list">' + novedades + '</ul>' : '<p class="td-muted">Sin novedades registradas.</p>') +
        '</div>' +
        '<div class="col-lg-7">' +
          '<h3 class="detail-h">Historial de movimientos</h3>' +
          '<ol class="hist">' + historial + '</ol>' +
        '</div>' +
      '</div>' +
      '<section class="track-map mt-4" aria-labelledby="t-mapa-detalle">' +
        '<header class="track-map-head"><i class="bi bi-geo-alt-fill" aria-hidden="true"></i><h3 id="t-mapa-detalle">Ubicación en el mapa</h3><span class="sim-tag">Ubicación simulada</span></header>' +
        '<div class="map-box"><div id="mapa-detalle" class="map"></div></div>' +
        '<div id="mapa-detalle-datos" class="monitor-data"></div>' +
      '</section>';
    if ($('modal-detalle').classList.contains('show')) MapaDetalle.pintar(e);
    return true;
  }

  /* Mapa dentro del detalle: se crea cuando el modal ya es visible (Leaflet necesita medidas). */
  const MapaDetalle = (function () {
    let m = null, seg = null, reloj = null;
    function destruir() {
      if (reloj) { clearInterval(reloj); reloj = null; }
      if (m) { m.remove(); m = null; }
      seg = null;
    }
    function pintar(e) {
      destruir();
      const el = $('mapa-detalle');
      if (!el) return;
      if (!CTICOLMapa.disponible()) { el.classList.add('map--fallback'); el.innerHTML = '<p>El mapa necesita conexión a internet.</p>'; return; }
      m = CTICOLMapa.crear(el);
      seg = CTICOLMapa.seguimiento(m, e);
      $('mapa-detalle-datos').innerHTML = datosPosicion(seg && seg.pos, e);
      reloj = setInterval(function () {
        const actual = Store.getEnvio(e.remesa);
        if (actual && seg) $('mapa-detalle-datos').innerHTML = datosPosicion(seg.actualizar(actual), actual);
      }, 3000);
    }
    return { pintar: pintar, destruir: destruir };
  })();
  $('modal-detalle').addEventListener('shown.bs.modal', function () {
    const e = Store.getEnvio(remesaDetalle);
    if (e) MapaDetalle.pintar(e);
  });
  $('modal-detalle').addEventListener('hidden.bs.modal', function () { MapaDetalle.destruir(); });

  $('detalle-cuerpo').addEventListener('click', function (ev) {
    const b = ev.target.closest('[data-resolver]');
    if (!b) return;
    try {
      Store.resolverNovedad(remesaDetalle, b.dataset.resolver);
      toast('Novedad marcada como resuelta. Actualiza el estado del envío si el recorrido continúa.', 'ok');
      renderDetalle(); renderDespachos();
    } catch (err) { toast(err.message, 'error'); }
  });

  document.querySelector('.detalle-acciones').addEventListener('click', function (ev) {
    const b = ev.target.closest('[data-accion]');
    if (b) ejecutar(b.dataset.accion, remesaDetalle);
  });

  /* ============================================================
     7. Cambiar estado
     ============================================================ */
  let remesaEstado = null;
  let descripcionTocada = false;

  function abrirEstado(remesa) {
    abrirDesdeDetalle(function () {
      const e = Store.getEnvio(remesa);
      if (!e) return;
      remesaEstado = remesa;
      descripcionTocada = false;
      $('estado-error').textContent = '';
      $('estado-contexto').innerHTML = '<strong>' + esc(e.remesa) + '</strong>, ' + esc(e.origen) + ' a ' + esc(e.destino) + '. Estado actual: ' + badge(e.estado);
      $('estado-opciones').innerHTML = Object.keys(ESTADOS).map(function (k) {
        const s = ESTADOS[k];
        const actual = k === e.estado;
        return '<label class="state-opt' + (actual ? ' is-current' : '') + (k === 'novedad' ? ' state-opt--alert' : '') + '">' +
          '<input type="radio" name="nuevo-estado" value="' + k + '"' + (actual ? ' disabled' : '') + '>' +
          '<i class="bi ' + s.icono + '" aria-hidden="true"></i>' +
          '<span>' + esc(s.nombre) + (actual ? '<small>Estado actual</small>' : '') + '</span>' +
        '</label>';
      }).join('');
      // Sugerir el siguiente estado del recorrido normal.
      const orden = ESTADOS[e.estado].orden;
      let sugerido = null;
      if (orden && orden < 6) sugerido = Object.keys(ESTADOS).find(function (k) { return ESTADOS[k].orden === orden + 1; });
      if (e.estado === 'novedad') sugerido = 'transito';
      $('estado-desc').value = '';
      $('estado-ubicacion').value = '';
      if (sugerido) {
        const r = $('estado-opciones').querySelector('input[value="' + sugerido + '"]');
        if (r) { r.checked = true; $('estado-desc').value = ESTADOS[sugerido].descripcion; }
      }
      $('estado-hora').textContent = Fmt.fechaHora(new Date().toISOString());
      modal.estado.show();
    });
  }

  $('estado-opciones').addEventListener('change', function (ev) {
    if (ev.target.name !== 'nuevo-estado') return;
    $('estado-error').textContent = '';
    if (!descripcionTocada) $('estado-desc').value = ESTADOS[ev.target.value].descripcion;
  });
  $('estado-desc').addEventListener('input', function () { descripcionTocada = true; });

  $('form-estado').addEventListener('submit', function (ev) {
    ev.preventDefault();
    const sel = $('form-estado').querySelector('input[name="nuevo-estado"]:checked');
    if (!sel) { $('estado-error').textContent = 'Selecciona el nuevo estado.'; return; }
    try {
      const e = Store.cambiarEstado(remesaEstado, sel.value, $('estado-desc').value, $('estado-ubicacion').value);
      sincronizarVehiculo(e);
      toast(e.remesa + ' ahora está en «' + ESTADOS[e.estado].nombre + '». El portal público ya muestra el cambio.', 'ok');
      modal.estado.hide();
      renderTodo();
    } catch (err) { $('estado-error').textContent = err.message; }
  });

  /** Ajusta el estado operativo del vehículo según el avance del despacho. */
  function sincronizarVehiculo(e) {
    if (!e.vehiculo) return;
    const v = Store.getVehiculo(e.vehiculo);
    if (!v || v.estado === 'En mantenimiento' || v.estado === 'Fuera de servicio') return;
    try {
      if (['transito', 'destino'].indexOf(e.estado) >= 0 && v.estado !== 'En operación') {
        Store.guardarVehiculo(Object.assign({}, v, { estado: 'En operación' }), v.placa);
      } else if (e.estado === 'entregado') {
        const otros = Store.getEnvios().some(function (x) {
          return x.vehiculo === v.placa && x.remesa !== e.remesa && ['transito', 'destino', 'novedad'].indexOf(x.estado) >= 0;
        });
        if (!otros) Store.guardarVehiculo(Object.assign({}, v, { estado: 'Disponible' }), v.placa);
      }
    } catch (err) { console.warn(err); }
  }

  /* ============================================================
     8. Registrar novedad
     ============================================================ */
  let remesaNovedad = null;

  function abrirNovedad(remesa) {
    abrirDesdeDetalle(function () {
      const e = Store.getEnvio(remesa);
      if (!e) return;
      remesaNovedad = remesa;
      const form = $('form-novedad');
      form.reset();
      form.querySelectorAll('.is-invalid').forEach(function (x) { x.classList.remove('is-invalid'); });
      $('novedad-contexto').innerHTML = '<strong>' + esc(e.remesa) + '</strong>, ' + esc(e.origen) + ' a ' + esc(e.destino) + '. Estado actual: ' + badge(e.estado);
      $('nov-tipo').innerHTML = opciones(D.TIPOS_NOVEDAD, 'Selecciona el tipo');
      $('nov-marcar').checked = e.estado !== 'entregado';
      $('novedad-hora').textContent = Fmt.fechaHora(new Date().toISOString());
      modal.novedad.show();
    });
  }
  $('modal-novedad').addEventListener('shown.bs.modal', function () { $('nov-tipo').focus(); });
  $('form-novedad').addEventListener('input', function (ev) { ev.target.classList.remove('is-invalid'); });

  $('form-novedad').addEventListener('submit', function (ev) {
    ev.preventDefault();
    const tipo = $('nov-tipo').value;
    const desc = $('nov-desc').value.trim();
    let ok = marcarInvalido($('nov-tipo'), !tipo);
    ok = marcarInvalido($('nov-desc'), desc.length < 10) && ok;
    if (!ok) { $('form-novedad').querySelector('.is-invalid').focus(); return; }
    try {
      const e = Store.registrarNovedad(remesaNovedad, tipo, desc, $('nov-ubicacion').value, $('nov-marcar').checked);
      toast('Novedad registrada en ' + e.remesa + '. El cliente la verá al consultar.', 'alerta');
      modal.novedad.hide();
      renderTodo();
    } catch (err) { toast(err.message, 'error'); }
  });

  /* ============================================================
     9. Eliminar y restablecer (con confirmación)
     ============================================================ */
  let accionConfirmada = null;
  function confirmar(titulo, texto, boton, fn) {
    abrirDesdeDetalle(function () {
      volverADetalle = null; // no regresar a un detalle que pudo eliminarse
      $('t-modal-confirmar').textContent = titulo;
      $('confirmar-texto').innerHTML = texto;
      $('confirmar-ok').textContent = boton;
      accionConfirmada = fn;
      modal.confirmar.show();
    });
  }
  $('confirmar-ok').addEventListener('click', function () {
    const fn = accionConfirmada;
    accionConfirmada = null;
    modal.confirmar.hide();
    if (fn) {
      try { fn(); } catch (err) { toast(err.message, 'error'); }
    }
  });

  function confirmarEliminarEnvio(remesa) {
    confirmar('Eliminar despacho',
      'Se eliminará el despacho <strong>' + esc(remesa) + '</strong> con su historial y novedades. Los clientes ya no podrán consultarlo. Esta acción no se puede deshacer, salvo restableciendo los datos de demostración.',
      'Eliminar despacho',
      function () { Store.eliminarEnvio(remesa); toast('Despacho ' + remesa + ' eliminado.', 'ok'); renderTodo(); });
  }

  $('btn-restablecer').addEventListener('click', function () {
    confirmar('Restablecer datos de demostración',
      'Se borrarán todos los cambios hechos en este navegador y se cargarán de nuevo los despachos, los 7 vehículos de ejemplo y sus historias clínicas de demostración. También se borran los archivos adjuntos.',
      'Restablecer datos',
      function () {
        Store.restablecer();
        if (window.CTICOLFleetStore) window.CTICOLFleetStore.restablecer();
        CTICOLSim.reiniciar();
        filtro.texto = ''; filtro.estado = '';
        $('buscar').value = ''; $('filtro-estado').value = '';
        toast('Datos de demostración restablecidos.', 'ok');
        renderTodo();
      });
  });

  /* ============================================================
     10. Vehículos
     ============================================================ */
  let placaEditando = null;

  function renderVehiculos() {
    const vehiculos = Store.getVehiculos();
    const envios = Store.getEnvios();
    const tbody = $('tabla-vehiculos');
    if (!vehiculos.length) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="empty"><i class="bi bi-truck" aria-hidden="true"></i><p>No hay vehículos registrados.</p></div></td></tr>';
      return;
    }
    tbody.innerHTML = vehiculos.map(function (v) {
      const activos = envios.filter(function (e) { return e.vehiculo === v.placa && e.estado !== 'entregado'; });
      const p = esc(v.placa);
      const claseEstado = { 'Disponible': 'op-ok', 'En operación': 'op-route', 'En mantenimiento': 'op-maint', 'Fuera de servicio': 'op-out' }[v.estado] || 'op-maint';
      const h = window.CTICOLReportes.resumenVehiculo(v.placa);
      return '<tr>' +
        '<td><button type="button" class="plate-btn" data-expediente="' + p + '" aria-label="Historia clínica de ' + p + '"><span class="plate plate--sm">' + p + '</span></button></td>' +
        '<td>' + esc(v.tipo) + '</td>' +
        '<td>' + esc(v.conductor) + '</td>' +
        '<td><span class="op-badge ' + claseEstado + '">' + esc(v.estado) + '</span></td>' +
        '<td>' + (activos.length
          ? activos.map(function (e) { return '<button type="button" class="link-remesa link-remesa--sm" data-ver-envio="' + esc(e.remesa) + '">' + esc(e.remesa) + '</button>'; }).join(' ')
          : '<span class="td-muted">Ninguno</span>') + '</td>' +
        '<td>' + (window.CTICOLFleet ? window.CTICOLFleet.resumenAlertas(v.placa) : '') + '</td>' +
        '<td class="veh-hist">' + (h.entregas
          ? '<span class="veh-hist-main">' + h.entregas + (h.entregas === 1 ? ' entrega' : ' entregas') +
            ', <span class="lvl-text lvl-' + h.nivel + '">' + h.pct + ' % a tiempo</span></span>' +
            '<span class="td-sub">' + (h.fallas ? '<span class="' + (h.fallas >= 3 ? 'txt-critical' : '') + '">' + h.fallas + (h.fallas === 1 ? ' falla mecánica' : ' fallas mecánicas') + '</span>' : 'Sin fallas mecánicas') + '</span>'
          : '<span class="td-muted">Sin entregas aún</span>') + '</td>' +
        '<td class="text-end"><div class="row-actions">' +
          '<button type="button" class="btn btn-sm btn-brand" data-expediente="' + p + '"><i class="bi bi-clipboard2-pulse" aria-hidden="true"></i>Historia clínica<span class="visually-hidden"> de ' + p + '</span></button>' +
          '<button type="button" class="btn btn-sm btn-outline-navy" data-hoja-vehiculo="' + p + '" title="Entregas y novedades en despachos"><i class="bi bi-journal-text" aria-hidden="true"></i><span class="visually-hidden">Entregas y novedades de ' + p + '</span></button>' +
          '<button type="button" class="btn btn-sm btn-outline-navy" data-mapa-vehiculo="' + p + '"><i class="bi bi-geo-alt" aria-hidden="true"></i><span class="visually-hidden">Ver ' + p + ' en el mapa</span></button>' +
          '<button type="button" class="btn btn-sm btn-outline-navy" data-editar-vehiculo="' + p + '"><i class="bi bi-pencil" aria-hidden="true"></i><span class="visually-hidden">Editar ' + p + '</span></button>' +
          '<button type="button" class="btn btn-sm btn-outline-danger" data-eliminar-vehiculo="' + p + '"><i class="bi bi-trash" aria-hidden="true"></i><span class="visually-hidden">Eliminar ' + p + '</span></button>' +
        '</div></td>' +
      '</tr>';
    }).join('');
  }

  $('tabla-vehiculos').addEventListener('click', function (ev) {
    const ver = ev.target.closest('[data-ver-envio]');
    const ed = ev.target.closest('[data-editar-vehiculo]');
    const del = ev.target.closest('[data-eliminar-vehiculo]');
    const mapaV = ev.target.closest('[data-mapa-vehiculo]');
    const hoja = ev.target.closest('[data-hoja-vehiculo]');
    const expediente = ev.target.closest('[data-expediente]');
    if (expediente) { window.CTICOLFleet.abrir(expediente.dataset.expediente); return; }
    if (hoja) { window.CTICOLReportes.abrirHoja(hoja.dataset.hojaVehiculo); return; }
    if (mapaV) { Monitor.seleccionar(mapaV.dataset.mapaVehiculo); irAVista('monitoreo', true); return; }
    if (ver) abrirDetalle(ver.dataset.verEnvio);
    if (ed) abrirVehiculo(ed.dataset.editarVehiculo);
    if (del) {
      const placa = del.dataset.eliminarVehiculo;
      confirmar('Eliminar vehículo', '¿Eliminar el vehículo <strong>' + esc(placa) + '</strong> de la flota de demostración? También se borra su historia clínica: documentos, mantenimientos, combustible, llantas, incidentes e inspecciones.', 'Eliminar vehículo', function () {
        Store.eliminarVehiculo(placa);
        if (window.CTICOLFleetStore) window.CTICOLFleetStore.eliminarVehiculo(placa);
        toast('Vehículo ' + placa + ' eliminado.', 'ok');
        renderTodo();
      });
    }
  });

  $('btn-nuevo-vehiculo').addEventListener('click', function () { abrirVehiculo(null); });

  function abrirVehiculo(placa) {
    const v = placa ? Store.getVehiculo(placa) : null;
    placaEditando = v ? v.placa : null;
    const form = $('form-vehiculo');
    form.reset();
    form.querySelectorAll('.is-invalid').forEach(function (x) { x.classList.remove('is-invalid'); });
    $('vehiculo-error').textContent = '';
    $('t-modal-vehiculo').textContent = v ? 'Editar vehículo ' + v.placa : 'Agregar vehículo';
    $('btn-guardar-vehiculo').textContent = v ? 'Guardar cambios' : 'Agregar vehículo';
    $('v-placa').value = v ? v.placa : '';
    $('v-tipo').innerHTML = opciones(D.TIPOS_VEHICULO, 'Selecciona el tipo', v && v.tipo);
    $('v-conductor').value = v ? v.conductor : '';
    if (window.CTICOLFleetStore) {
      $('v-conductores').innerHTML = window.CTICOLFleetStore.todos('conductores')
        .filter(function (c) { return c.estado === 'Activo'; })
        .map(function (c) { return '<option value="' + esc(c.nombre) + '"></option>'; }).join('');
    }
    $('v-estado').innerHTML = opciones(D.ESTADOS_VEHICULO, null, v ? v.estado : 'Disponible');
    modal.vehiculo.show();
  }
  $('modal-vehiculo').addEventListener('shown.bs.modal', function () { $('v-placa').focus(); });
  $('form-vehiculo').addEventListener('input', function (ev) { ev.target.classList.remove('is-invalid'); });

  $('form-vehiculo').addEventListener('submit', function (ev) {
    ev.preventDefault();
    const placa = Store.normalizarPlaca($('v-placa').value);
    $('v-placa').value = placa;
    let ok = marcarInvalido($('v-placa'), !/^[A-Z]{3} \d{3}$/.test(placa));
    ok = marcarInvalido($('v-tipo'), !$('v-tipo').value) && ok;
    ok = marcarInvalido($('v-conductor'), $('v-conductor').value.trim().length < 5) && ok;
    if (!ok) { $('form-vehiculo').querySelector('.is-invalid').focus(); return; }
    try {
      Store.guardarVehiculo({ placa: placa, tipo: $('v-tipo').value, conductor: $('v-conductor').value, estado: $('v-estado').value }, placaEditando);
      // Relaciona el nombre con el registro de conductores de FleetCare (sin duplicar).
      if (window.CTICOLFleetStore) window.CTICOLFleetStore.sincronizarConductor(placa, $('v-conductor').value);
      toast(placaEditando ? 'Vehículo ' + placa + ' actualizado.' : 'Vehículo ' + placa + ' agregado a la flota.', 'ok');
      modal.vehiculo.hide();
      renderTodo();
    } catch (err) { $('vehiculo-error').textContent = err.message; }
  });


  /* ============================================================
     10b. Monitoreo de flota (ubicación SIMULADA)
     ============================================================ */
  const Sim = window.CTICOLSim;
  const CTICOLMapa = window.CTICOLMapa;

  /** Bloque de datos de posición (compartido por el detalle y el monitoreo). */
  function datosPosicion(p, e) {
    if (!p) return '';
    const pct = Math.round(p.avance * 100);
    const segs = Math.max(0, Math.round((Sim.ahora() - p.reporte) / 1000));
    return '<dl class="track-stats track-stats--row">' +
      '<div><dt>Vehículo</dt><dd><span class="mode-dot mode-' + p.modo + '" aria-hidden="true"></span>' + esc(Sim.MODOS[p.modo]) + '</dd></div>' +
      (e ? '<div class="track-progress"><dt>Avance del recorrido</dt><dd><strong>' + pct + ' %</strong>' +
        '<span class="bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Avance"><span style="width:' + pct + '%"></span></span>' +
        '<small>' + p.kmRecorridos + ' de ' + p.kmTotal + ' km aprox.</small></dd></div>' : '') +
      '<div><dt>Velocidad</dt><dd>' + (p.modo === 'movimiento' ? p.velocidad + ' km/h' : 'Detenido') + '</dd></div>' +
      '<div><dt>Último reporte</dt><dd>' + esc(Fmt.hora(new Date(p.reporte).toISOString())) + '<small>' + (segs < 60 ? 'hace ' + segs + ' s' : esc(Fmt.relativo(new Date(p.reporte).toISOString()))) + '</small></dd></div>' +
    '</dl>';
  }

  const Monitor = (function () {
    let m = null, capa = null, seg = null, segPlaca = null, reloj = null, seleccion = '';

    function iniciar() {
      if (!m) {
        if (!CTICOLMapa.disponible()) {
          $('mapa-flota').classList.add('map--fallback');
          $('mapa-flota').innerHTML = '<p><i class="bi bi-map" aria-hidden="true"></i>El mapa necesita conexión a internet para cargarse.</p>';
        } else {
          m = CTICOLMapa.crear($('mapa-flota'));
        }
      }
      pintarFactor();
      render(true);
      setTimeout(function () { if (m) { m.invalidateSize(); render(true); } }, 80);
      if (!reloj) reloj = setInterval(function () { render(false); }, 3000);
    }
    function detener() { if (reloj) { clearInterval(reloj); reloj = null; } }
    function seleccionar(placa) { seleccion = placa || ''; if (reloj) render(true); }

    function render(encuadrar) {
      const items = Sim.flota(Store.getVehiculos(), Store.getEnvios());
      if (seleccion && !items.some(function (i) { return i.vehiculo.placa === seleccion; })) seleccion = '';
      renderLista(items);
      const it = items.find(function (i) { return i.vehiculo.placa === seleccion; });
      $('mapa-flota-titulo').textContent = it
        ? it.vehiculo.placa + (it.envio ? ', ' + it.envio.origen + ' a ' + it.envio.destino : ', ' + it.ciudad)
        : 'Toda la flota';
      $('mapa-flota-datos').innerHTML = it ? datosSeleccion(it) : resumenFlota(items);
      if (!m) return;

      // Vehículo con despacho: seguimiento con origen, destino y ruta.
      if (it && it.envio) {
        if (capa) { m.removeLayer(capa); capa = null; }
        const clave = it.vehiculo.placa + '|' + it.envio.remesa + '|' + it.envio.origen + '|' + it.envio.destino;
        if (!seg || segPlaca !== clave) {
          if (seg) m.removeLayer(seg.grupo);
          seg = CTICOLMapa.seguimiento(m, it.envio);
          segPlaca = clave;
          encuadrar = true;
        }
        if (seg) { seg.actualizar(it.envio); if (encuadrar) seg.encuadrar(); }
        return;
      }
      if (seg) { m.removeLayer(seg.grupo); seg = null; segPlaca = null; }
      if (capa) m.removeLayer(capa);
      capa = CTICOLMapa.flota(m, it ? [it] : items, seleccion, function (placa) { seleccionar(placa); });
      if (encuadrar) {
        if (it) m.setView([it.lat, it.lng], 9);
        else m.fitBounds(L.latLngBounds(items.map(function (i) { return [i.lat, i.lng]; })), { padding: [50, 50], maxZoom: 8 });
      }
    }

    function renderLista(items) {
      const enRuta = items.filter(function (i) { return i.modo === 'movimiento'; }).length;
      $('lista-flota').innerHTML =
        '<li><button type="button" class="fleet-item fleet-item--all' + (!seleccion ? ' is-active' : '') + '" data-placa="" aria-pressed="' + !seleccion + '">' +
          '<span class="fleet-all-icon" aria-hidden="true"><i class="bi bi-grid-3x3-gap"></i></span>' +
          '<span class="fleet-main"><strong>Toda la flota</strong><small>' + items.length + ' vehículos, ' + enRuta + ' en movimiento</small></span></button></li>' +
        items.map(function (i) {
          const v = i.vehiculo, act = v.placa === seleccion;
          const pct = Math.round(i.avance * 100);
          return '<li><button type="button" class="fleet-item' + (act ? ' is-active' : '') + '" data-placa="' + esc(v.placa) + '" aria-pressed="' + act + '">' +
            '<span class="fleet-truck mode-bg-' + i.modo + '" aria-hidden="true">' + CTICOLMapa.svgCamion('#fff') + '</span>' +
            '<span class="fleet-main">' +
              '<span class="fleet-top"><span class="plate plate--sm">' + esc(v.placa) + '</span><span class="fleet-mode mode-text-' + i.modo + '">' + esc(Sim.MODOS[i.modo]) + '</span></span>' +
              '<small>' + esc(v.conductor) + '</small>' +
              (i.envio
                ? '<small class="fleet-route">' + esc(i.envio.remesa) + ': ' + esc(i.envio.origen) + ' a ' + esc(i.envio.destino) + '</small>' +
                  '<span class="bar bar--sm" aria-hidden="true"><span style="width:' + pct + '%"></span></span>'
                : '<small class="fleet-route">En ' + esc(i.ciudad) + '</small>') +
            '</span></button></li>';
        }).join('');
    }

    function datosSeleccion(it) {
      return datosPosicion(it, it.envio) +
        '<div class="monitor-actions">' +
          (it.envio ? '<button type="button" class="btn btn-sm btn-outline-navy" data-monitor-detalle="' + esc(it.envio.remesa) + '"><i class="bi bi-eye" aria-hidden="true"></i>Ver despacho ' + esc(it.envio.remesa) + '</button>' +
            '<a class="btn btn-sm btn-outline-navy" href="../rastreo.html?remesa=' + encodeURIComponent(it.envio.remesa) + '" target="_blank" rel="noopener"><i class="bi bi-box-arrow-up-right" aria-hidden="true"></i>Ver en el portal</a>' : '') +
          '<button type="button" class="btn btn-sm btn-outline-navy" data-placa=""><i class="bi bi-arrows-fullscreen" aria-hidden="true"></i>Ver toda la flota</button>' +
        '</div>';
    }

    function resumenFlota(items) {
      const cuenta = {};
      items.forEach(function (i) { cuenta[i.modo] = (cuenta[i.modo] || 0) + 1; });
      return '<ul class="fleet-legend">' + Object.keys(Sim.MODOS).map(function (k) {
        return '<li><span class="mode-dot mode-' + k + '" aria-hidden="true"></span>' + esc(Sim.MODOS[k]) + ': <strong>' + (cuenta[k] || 0) + '</strong></li>';
      }).join('') + '</ul><p class="monitor-hint">Elige un vehículo en la lista o en el mapa para ver su ruta.</p>';
    }

    function pintarFactor() {
      const f = Sim.factor();
      $('sim-factor').querySelectorAll('[data-factor]').forEach(function (b) {
        const on = Number(b.dataset.factor) === f;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', String(on));
      });
    }

    $('lista-flota').addEventListener('click', function (ev) {
      const b = ev.target.closest('[data-placa]');
      if (b) seleccionar(b.dataset.placa);
    });
    $('mapa-flota-datos').addEventListener('click', function (ev) {
      const d = ev.target.closest('[data-monitor-detalle]');
      if (d) { abrirDetalle(d.dataset.monitorDetalle); return; }
      const b = ev.target.closest('[data-placa]');
      if (b) seleccionar(b.dataset.placa);
    });
    $('sim-factor').addEventListener('click', function (ev) {
      const b = ev.target.closest('[data-factor]');
      if (!b) return;
      Sim.setFactor(Number(b.dataset.factor));
      pintarFactor();
      render(false);
      toast(Number(b.dataset.factor) === 1 ? 'La simulación avanza en tiempo real.' : 'Simulación acelerada: ' + b.textContent.trim() + '. El portal público usa el mismo reloj.', 'ok');
    });

    return { iniciar: iniciar, detener: detener, seleccionar: seleccionar, render: render };
  })();

  /* ============================================================
     11. Avisos (toasts) y render general
     ============================================================ */
  function toast(texto, tipo) {
    const iconos = { ok: 'bi-check-circle-fill', alerta: 'bi-exclamation-triangle-fill', error: 'bi-x-octagon-fill' };
    const el = document.createElement('div');
    el.className = 'toast toast-admin toast-' + (tipo || 'ok');
    el.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    el.innerHTML = '<div class="toast-body"><i class="bi ' + (iconos[tipo] || iconos.ok) + '" aria-hidden="true"></i><span>' + esc(texto) + '</span>' +
      '<button type="button" class="btn-close btn-close-white ms-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>';
    $('toasts').appendChild(el);
    const t = new bootstrap.Toast(el, { delay: 4500 });
    el.addEventListener('hidden.bs.toast', function () { el.remove(); });
    t.show();
    if (tipo !== 'error') marcarSync('Portal actualizado');
  }

  function renderTodo() {
    renderDespachos();
    renderVehiculos();
    if (!$('vista-monitoreo').hidden) Monitor.render(false);
    if (!$('vista-indicadores').hidden && window.CTICOLReportes) window.CTICOLReportes.render();
    if (window.CTICOLFleet) window.CTICOLFleet.refrescar();
    if ($('modal-detalle').classList.contains('show')) {
      if (!renderDetalle()) modal.detalle.hide();
    }
  }

  // Cambios hechos desde otra pestaña (otro administrador de la demo).
  Store.alCambiar(function () { if (haySesion()) { renderTodo(); marcarSync('Cambios recibidos'); } });

  // Funciones que usa el módulo de indicadores (reportes.js).
  window.CTICOLAdmin = { abrirDetalle: abrirDetalle, toast: toast, irAVista: irAVista, abrirVehiculo: abrirVehiculo, renderTodo: renderTodo };

  /* ---------- Inicio ---------- */
  llenarFiltroEstados();
  if (haySesion()) mostrarApp(); else mostrarLogin();
})();
