/**
 * CTICOL FleetCare — Componentes reutilizables de interfaz
 * ------------------------------------------------------------
 * - Formatos (dinero, km, fechas).
 * - Formulario genérico a partir de una lista de campos (con validaciones).
 * - Tabla genérica con búsqueda, filtros, orden, detalle, edición,
 *   eliminación con confirmación y exportación CSV.
 * - Gráficos SVG sencillos (barras apiladas y barras horizontales).
 * - Modales que no se apilan (Bootstrap no lo permite).
 */
(function (global) {
  'use strict';

  const S = global.CTICOLFleetStore;
  const Fmt = global.CTICOLFmt;
  const esc = Fmt.esc;
  const $ = function (id) { return document.getElementById(id); };

  /* ============================================================
     Formatos
     ============================================================ */
  const fNum = new Intl.NumberFormat('es-CO');
  function n0(v) { return fNum.format(Math.round(Number(v) || 0)); }
  function dec(v, d) {
    if (v == null || v === '' || !isFinite(v)) return '—';
    return Number(v).toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function dinero(v) { return v == null || v === '' ? '—' : '$ ' + n0(v); }
  function dineroCorto(v) {
    v = Number(v) || 0;
    if (Math.abs(v) >= 1e6) return '$ ' + dec(v / 1e6, 1) + ' M';
    if (Math.abs(v) >= 1e3) return '$ ' + n0(v / 1e3) + ' mil';
    return '$ ' + n0(v);
  }
  function km(v) { return v === '' || v == null ? '—' : n0(v) + ' km'; }
  function fecha(f) { return f ? Fmt.fecha(String(f).slice(0, 10)) : '—'; }
  function fechaHora(f) {
    if (!f) return '—';
    if (String(f).length <= 10) return fecha(f);
    const d = new Date(f);
    return isNaN(d) ? '—' : fecha(f) + ', ' + Fmt.hora(d.toISOString());
  }
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function nombreMes(ym, corto) {
    const p = String(ym).split('-');
    return corto ? MESES_C[Number(p[1]) - 1] : MESES[Number(p[1]) - 1] + ' de ' + p[0];
  }
  function tamano(b) { return b > 1048576 ? dec(b / 1048576, 1) + ' MB' : n0(b / 1024) + ' KB'; }

  /* ============================================================
     Modales sin apilar
     ============================================================ */
  function modal(id) { return bootstrap.Modal.getOrCreateInstance($(id)); }
  function mostrarModal(id) {
    const abierto = document.querySelector('.modal.show');
    if (abierto && abierto.id !== id) {
      abierto.addEventListener('hidden.bs.modal', function una() {
        abierto.removeEventListener('hidden.bs.modal', una);
        modal(id).show();
      });
      bootstrap.Modal.getInstance(abierto).hide();
    } else {
      modal(id).show();
    }
  }
  function ocultarModal(id) { const m = bootstrap.Modal.getInstance($(id)); if (m) m.hide(); }

  function toast(texto, tipo) {
    if (global.CTICOLAdmin && global.CTICOLAdmin.toast) global.CTICOLAdmin.toast(texto, tipo);
  }

  /* ---------- Confirmación ---------- */
  let accionConfirmada = null;
  function confirmar(titulo, html, boton, fn) {
    $('t-fc-confirmar').textContent = titulo;
    $('fc-confirmar-texto').innerHTML = html;
    $('fc-confirmar-ok').textContent = boton;
    accionConfirmada = fn;
    mostrarModal('modal-fc-confirmar');
  }

  /* ============================================================
     Formulario genérico
     Campo: { k, t, tipo, req, opciones, min, max, step, minLen, maxLen,
              col, ayuda, placeholder, si(datos), accept, multiple, info(datos) }
     tipos: text, number, money, date, datetime, select, textarea,
            checkbox, files, checklist, info
     ============================================================ */
  let formActual = null;

  function opcionesHTML(opciones, valor, placeholder) {
    const ops = (opciones || []).map(function (o) { return Array.isArray(o) ? o : [o, o]; });
    return (placeholder != null ? '<option value="">' + esc(placeholder) + '</option>' : '') +
      ops.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(valor == null ? '' : valor) ? ' selected' : '') + (o[2] ? ' disabled' : '') + '>' + esc(o[1]) + '</option>';
      }).join('');
  }

  function campoHTML(c, valor) {
    const id = 'fcf-' + c.k;
    const req = c.req ? ' required' : '';
    const opt = c.req ? '' : ' <span class="text-optional">(opcional)</span>';
    const ayuda = c.ayuda ? '<div class="form-text" id="' + id + '-ayuda">' + c.ayuda + '</div>' : '';
    const desc = c.ayuda ? ' aria-describedby="' + id + '-ayuda"' : '';
    const v = valor == null ? '' : valor;
    let control = '';
    switch (c.tipo) {
      case 'select':
        control = '<select class="form-select" id="' + id + '" name="' + c.k + '"' + req + desc + '>' + opcionesHTML(c.opciones, v, c.placeholder != null ? c.placeholder : 'Selecciona una opción') + '</select>';
        break;
      case 'textarea':
        control = '<textarea class="form-control" id="' + id + '" name="' + c.k + '" rows="' + (c.rows || 3) + '"' + req + desc +
          (c.maxLen ? ' maxlength="' + c.maxLen + '"' : '') + (c.placeholder ? ' placeholder="' + esc(c.placeholder) + '"' : '') + '>' + esc(v) + '</textarea>';
        break;
      case 'checkbox':
        return '<div class="' + (c.col || 'col-12') + ' fc-field" data-campo="' + c.k + '"><div class="form-check">' +
          '<input class="form-check-input" type="checkbox" id="' + id + '" name="' + c.k + '"' + (v ? ' checked' : '') + desc + '>' +
          '<label class="form-check-label" for="' + id + '">' + c.t + '</label></div>' + ayuda + '<div class="invalid-feedback d-block" data-error="' + c.k + '"></div></div>';
      case 'files':
        return '<div class="' + (c.col || 'col-12') + ' fc-field" data-campo="' + c.k + '">' +
          '<label class="form-label" for="' + id + '">' + c.t + ' <span class="text-optional">(opcional)</span></label>' +
          (Array.isArray(v) && v.length ? '<ul class="fc-files">' + v.map(function (a) {
            return '<li><i class="bi ' + (a.tipo === 'application/pdf' ? 'bi-file-earmark-pdf' : 'bi-file-earmark-image') + '" aria-hidden="true"></i><span>' + esc(a.nombre) + '</span>' +
              '<label class="fc-files-del"><input type="checkbox" data-quitar-adjunto="' + esc(a.id) + '"> Quitar</label></li>';
          }).join('') + '</ul>' : '') +
          '<input class="form-control" type="file" id="' + id + '" name="' + c.k + '"' + (c.multiple === false ? '' : ' multiple') + ' accept="' + (c.accept || 'application/pdf,image/jpeg,image/png,image/webp') + '"' + (c.capture ? ' capture="environment"' : '') + '>' +
          '<div class="form-text">' + (c.ayuda || 'PDF o imagen (JPG, PNG, WEBP), máximo 5 MB por archivo.') + ' Se guardan solo en este navegador.</div>' +
          '<div class="invalid-feedback d-block" data-error="' + c.k + '"></div></div>';
      case 'checklist':
        return '<div class="col-12 fc-field" data-campo="' + c.k + '"><fieldset class="fc-check">' +
          '<legend class="form-label">' + c.t + '</legend>' +
          '<div class="fc-check-tools"><button type="button" class="btn btn-sm btn-outline-navy" data-check-todo="bueno"><i class="bi bi-check2-all" aria-hidden="true"></i>Marcar todo como bueno</button>' +
          '<span class="fc-check-note"><span class="fc-crit">Crítico</span> si requiere atención, el vehículo no debe salir.</span></div>' +
          '<ol class="fc-check-list">' + c.items.map(function (it) {
            const r = (v || {})[it.clave] || '';
            return '<li class="fc-check-row" data-item="' + it.clave + '"><span class="fc-check-name">' + esc(it.nombre) + (it.critico ? ' <span class="fc-crit">Crítico</span>' : '') + '</span>' +
              '<span class="fc-seg" role="radiogroup" aria-label="' + esc(it.nombre) + '">' +
              [['bueno', 'Bueno'], ['atencion', 'Requiere atención'], ['na', 'No aplica']].map(function (o) {
                const rid = id + '-' + it.clave + '-' + o[0];
                return '<input type="radio" class="btn-check" name="chk-' + it.clave + '" id="' + rid + '" value="' + o[0] + '"' + (r === o[0] ? ' checked' : '') + '>' +
                  '<label class="fc-seg-btn fc-seg-' + o[0] + '" for="' + rid + '">' + o[1] + '</label>';
              }).join('') + '</span></li>';
          }).join('') + '</ol></fieldset><div class="invalid-feedback d-block" data-error="' + c.k + '"></div></div>';
      case 'info':
        return '<div class="' + (c.col || 'col-12') + ' fc-field" data-campo="' + c.k + '"><p class="fc-info" data-info="' + c.k + '"></p></div>';
      default: {
        const tipo = c.tipo === 'money' || c.tipo === 'number' ? 'number' : c.tipo === 'datetime' ? 'datetime-local' : c.tipo || 'text';
        const extra = (c.min != null ? ' min="' + c.min + '"' : '') + (c.max != null ? ' max="' + c.max + '"' : '') +
          (c.step != null ? ' step="' + c.step + '"' : tipo === 'number' ? ' step="any"' : '') +
          (c.maxLen ? ' maxlength="' + c.maxLen + '"' : '') + (c.placeholder ? ' placeholder="' + esc(c.placeholder) + '"' : '') +
          (tipo === 'number' ? ' inputmode="decimal"' : '') + (c.list ? ' list="' + c.list + '"' : '') + (c.autocomplete === false ? ' autocomplete="off"' : '');
        const input = '<input type="' + tipo + '" class="form-control' + (c.tipo === 'money' || c.k === 'km' ? ' num-input' : '') + '" id="' + id + '" name="' + c.k + '" value="' + esc(v) + '"' + req + desc + extra + '>';
        control = c.tipo === 'money'
          ? '<div class="input-group"><span class="input-group-text">$</span>' + input + '</div>'
          : c.sufijo ? '<div class="input-group">' + input + '<span class="input-group-text">' + c.sufijo + '</span></div>' : input;
      }
    }
    return '<div class="' + (c.col || 'col-md-6') + ' fc-field" data-campo="' + c.k + '">' +
      '<label class="form-label" for="' + id + '">' + c.t + opt + '</label>' + control + ayuda +
      '<div class="invalid-feedback d-block" data-error="' + c.k + '"></div></div>';
  }

  function leerForm(campos) {
    const form = $('fc-form');
    const d = {};
    campos.forEach(function (c) {
      if (c.tipo === 'info') return;
      if (c.tipo === 'checklist') {
        d[c.k] = {};
        c.items.forEach(function (it) { const r = form.querySelector('input[name="chk-' + it.clave + '"]:checked'); d[c.k][it.clave] = r ? r.value : ''; });
        return;
      }
      const el = form.elements[c.k];
      if (!el) return;
      if (c.tipo === 'checkbox') d[c.k] = el.checked;
      else if (c.tipo === 'files') d[c.k] = el.files ? Array.prototype.slice.call(el.files) : [];
      else if (c.tipo === 'number' || c.tipo === 'money') d[c.k] = el.value === '' ? '' : Number(el.value);
      else d[c.k] = String(el.value).trim();
    });
    return d;
  }

  function visibles(campos, d) { return campos.filter(function (c) { return !c.si || c.si(d); }); }

  function aplicarVisibilidad() {
    if (!formActual) return;
    const d = leerForm(formActual.campos);
    formActual.campos.forEach(function (c) {
      const w = document.querySelector('#fc-form-body [data-campo="' + c.k + '"]');
      if (w) w.hidden = !!(c.si && !c.si(d));
      if (c.tipo === 'info' && c.info) {
        const p = document.querySelector('[data-info="' + c.k + '"]');
        if (p) p.innerHTML = c.info(d) || '';
      }
    });
  }

  function validarBasico(campos, d) {
    const err = {};
    const hoy = global.CTICOLFleetCalc.hoyISO();
    visibles(campos, d).forEach(function (c) {
      const v = d[c.k];
      if (c.tipo === 'checklist') {
        const falta = c.items.filter(function (it) { return !v[it.clave]; });
        if (falta.length) err[c.k] = 'Falta calificar: ' + falta.map(function (it) { return it.nombre; }).join(', ') + '.';
        return;
      }
      if (c.tipo === 'files' || c.tipo === 'info') return;
      if (c.tipo === 'checkbox') { if (c.req && !v) err[c.k] = c.msgReq || 'Este campo es obligatorio.'; return; }
      if (c.req && (v === '' || v == null)) { err[c.k] = c.msgReq || 'Completa este campo.'; return; }
      if (v === '' || v == null) return;
      if ((c.tipo === 'number' || c.tipo === 'money') && !isFinite(v)) { err[c.k] = 'Escribe un número válido.'; return; }
      if (c.min != null && (c.tipo === 'number' || c.tipo === 'money') && v < c.min) { err[c.k] = 'El valor mínimo es ' + n0(c.min) + '.'; return; }
      if (c.max != null && (c.tipo === 'number' || c.tipo === 'money') && v > c.max) { err[c.k] = 'El valor máximo es ' + n0(c.max) + '.'; return; }
      if (c.minLen && String(v).length < c.minLen) { err[c.k] = 'Escribe al menos ' + c.minLen + ' caracteres.'; return; }
      if (c.noFuturo && String(v).slice(0, 10) > hoy) { err[c.k] = 'La fecha no puede ser posterior a hoy.'; return; }
    });
    return err;
  }

  function mostrarErrores(err, general) {
    document.querySelectorAll('#fc-form-body .is-invalid').forEach(function (x) { x.classList.remove('is-invalid'); });
    document.querySelectorAll('#fc-form-body [data-error]').forEach(function (x) { x.textContent = ''; });
    let primero = null;
    Object.keys(err).forEach(function (k) {
      const box = document.querySelector('#fc-form-body [data-error="' + k + '"]');
      if (box) box.textContent = err[k];
      const el = $('fcf-' + k) || document.querySelector('#fc-form-body [data-campo="' + k + '"] input');
      if (el) { el.classList.add('is-invalid'); if (!primero) primero = el; }
    });
    $('fc-form-error').textContent = general || (Object.keys(err).length ? 'Revisa los campos marcados.' : '');
    if (primero) primero.focus();
  }

  /**
   * Abre el formulario.
   * opts: { titulo, boton, campos, valores, guardar(datos) → Promise|valor, exito(resultado) }
   */
  function abrirForm(opts) {
    formActual = opts;
    $('t-fc-form').textContent = opts.titulo;
    $('fc-form-ok').textContent = opts.boton || 'Guardar';
    $('fc-form-intro').innerHTML = opts.intro || '';
    $('fc-form-intro').hidden = !opts.intro;
    $('fc-form-body').innerHTML = '<div class="row g-3">' + opts.campos.map(function (c) { return campoHTML(c, (opts.valores || {})[c.k]); }).join('') + '</div>';
    $('fc-form-error').textContent = '';
    $('fc-form-dialog').classList.toggle('modal-lg', opts.campos.length > 5);
    aplicarVisibilidad();
    mostrarModal('modal-fc-form');
  }

  async function enviarForm(ev) {
    ev.preventDefault();
    if (!formActual) return;
    const f = formActual;
    const d = leerForm(f.campos);
    // Los campos ocultos no se guardan.
    f.campos.forEach(function (c) { if (c.si && !c.si(d)) d[c.k] = c.tipo === 'checkbox' ? false : ''; });
    const err = validarBasico(f.campos, d);
    if (f.validar) Object.assign(err, f.validar(d) || {});
    if (Object.keys(err).length) { mostrarErrores(err); return; }
    const btn = $('fc-form-ok');
    btn.disabled = true;
    try {
      // Archivos: guardar los nuevos y quitar los marcados.
      const campoArchivos = f.campos.filter(function (c) { return c.tipo === 'files'; });
      const quitar = [];
      for (const c of campoArchivos) {
        const previos = ((f.valores || {})[c.k] || []).filter(function (a) {
          const chk = document.querySelector('[data-quitar-adjunto="' + a.id + '"]');
          if (chk && chk.checked) { quitar.push(a.id); return false; }
          return true;
        });
        const nuevos = [];
        for (const file of d[c.k]) nuevos.push(await S.Archivos.guardar(file));
        d[c.k] = previos.concat(nuevos);
      }
      const res = await f.guardar(d);
      quitar.forEach(function (idA) { S.Archivos.eliminar(idA); });
      formActual = null;
      ocultarModal('modal-fc-form');
      if (f.exito) f.exito(res, d);
    } catch (e) {
      const errs = {};
      if (e.campo) errs[e.campo] = e.message;
      mostrarErrores(errs, e.message);
    } finally {
      btn.disabled = false;
    }
  }

  /* ============================================================
     Adjuntos: abrir y miniaturas
     ============================================================ */
  function adjuntosHTML(lista) {
    if (!lista || !lista.length) return '<p class="td-muted mb-0">Sin archivos adjuntos.</p>';
    return '<ul class="fc-attach">' + lista.map(function (a) {
      const img = a.tipo && a.tipo.indexOf('image/') === 0;
      return '<li><button type="button" class="fc-attach-btn" data-abrir-adjunto="' + esc(a.id) + '">' +
        (img ? '<img alt="" data-miniatura="' + esc(a.id) + '">' : '<i class="bi bi-file-earmark-pdf" aria-hidden="true"></i>') +
        '<span><strong>' + esc(a.nombre) + '</strong><small>' + tamano(a.tamano || 0) + '</small></span></button></li>';
    }).join('') + '</ul>';
  }
  const urls = {};
  function urlAdjunto(id) {
    if (urls[id]) return Promise.resolve(urls[id]);
    return S.Archivos.obtener(id).then(function (blob) {
      if (!blob) throw new Error('El archivo ya no está en este navegador.');
      urls[id] = URL.createObjectURL(blob);
      return urls[id];
    });
  }
  function cargarMiniaturas(raiz) {
    (raiz || document).querySelectorAll('img[data-miniatura]').forEach(function (img) {
      urlAdjunto(img.dataset.miniatura).then(function (u) { img.src = u; }).catch(function () { img.replaceWith(document.createRange().createContextualFragment('<i class="bi bi-file-earmark-x" aria-hidden="true"></i>')); });
    });
  }
  function abrirAdjunto(id) {
    // Se abre la pestaña dentro del clic (evita el bloqueo de ventanas emergentes).
    const w = global.open('', '_blank');
    urlAdjunto(id).then(function (u) { if (w) w.location.href = u; else global.location.href = u; })
      .catch(function (e) { if (w) w.close(); toast(e.message, 'error'); });
  }

  /* ============================================================
     Tabla genérica
     cfg: { key, titulo, desc, registrar, columnas[{t, html, csv, cls}],
            buscar(r), filtros[{id, t, opciones(), fn(r, v)}],
            orden[{id, t, fn(a, b)}], filas(), acciones(r) }
     ============================================================ */
  const estadoListas = {};
  function estadoLista(cfg) {
    if (!estadoListas[cfg.key]) estadoListas[cfg.key] = { q: '', filtros: {}, orden: cfg.orden && cfg.orden[0] ? cfg.orden[0].id : '' };
    (cfg.filtros || []).forEach(function (f) { if (!(f.id in estadoListas[cfg.key].filtros)) estadoListas[cfg.key].filtros[f.id] = f.inicial || ''; });
    return estadoListas[cfg.key];
  }

  function tablaHTML(cfg) {
    const s = estadoLista(cfg);
    return '<section class="panel table-panel fc-list" aria-labelledby="fc-t-' + cfg.key + '">' +
      '<div class="section-head fc-list-head"><div><h2 id="fc-t-' + cfg.key + '">' + esc(cfg.titulo) + '</h2>' + (cfg.desc ? '<p>' + cfg.desc + '</p>' : '') + '</div>' +
        (cfg.registrar ? '<button type="button" class="btn btn-brand btn-sm" data-fc-nuevo="' + cfg.key + '"><i class="bi bi-plus-lg" aria-hidden="true"></i>' + esc(cfg.registrar) + '</button>' : '') +
      '</div>' +
      '<div class="toolbar fc-toolbar">' +
        '<div class="toolbar-search"><i class="bi bi-search" aria-hidden="true"></i><label class="visually-hidden" for="fc-q-' + cfg.key + '">Buscar en ' + esc(cfg.titulo) + '</label>' +
          '<input type="search" class="form-control form-control-sm" id="fc-q-' + cfg.key + '" data-fc-q="' + cfg.key + '" value="' + esc(s.q) + '" placeholder="Buscar" autocomplete="off"></div>' +
        (cfg.filtros || []).map(function (f) {
          return '<label class="visually-hidden" for="fc-f-' + cfg.key + '-' + f.id + '">' + esc(f.t) + '</label>' +
            '<select class="form-select form-select-sm fc-filter" id="fc-f-' + cfg.key + '-' + f.id + '" data-fc-filtro="' + cfg.key + '|' + f.id + '">' +
            opcionesHTML(f.opciones(), s.filtros[f.id], f.todos || f.t + ': todos') + '</select>';
        }).join('') +
        (cfg.orden && cfg.orden.length > 1 ? '<label class="visually-hidden" for="fc-o-' + cfg.key + '">Ordenar</label><select class="form-select form-select-sm fc-filter" id="fc-o-' + cfg.key + '" data-fc-orden="' + cfg.key + '">' +
          opcionesHTML(cfg.orden.map(function (o) { return [o.id, o.t]; }), s.orden, null) + '</select>' : '') +
        '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-csv="' + cfg.key + '"><i class="bi bi-filetype-csv" aria-hidden="true"></i>Exportar</button>' +
        '<p class="toolbar-count" id="fc-n-' + cfg.key + '" aria-live="polite"></p>' +
      '</div>' +
      '<div class="table-responsive"><table class="table align-middle mb-0 fc-table"><thead><tr>' +
        visiblesCols(cfg).map(function (c) { return '<th scope="col"' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + c.t + '</th>'; }).join('') +
        '<th scope="col" class="text-end">Acciones</th></tr></thead><tbody id="fc-tb-' + cfg.key + '"></tbody></table></div>' +
    '</section>';
  }

  /** Columnas que se ven en pantalla (las marcadas csvOnly solo van al CSV). */
  function visiblesCols(cfg) { return cfg.columnas.filter(function (c) { return !c.csvOnly; }); }

  function filtrar(cfg) {
    const s = estadoLista(cfg);
    const q = s.q.trim().toLowerCase();
    let filas = cfg.filas();
    (cfg.filtros || []).forEach(function (f) { const v = s.filtros[f.id]; if (v !== '') filas = filas.filter(function (r) { return f.fn(r, v); }); });
    if (q) filas = filas.filter(function (r) { return String(cfg.buscar(r)).toLowerCase().indexOf(q) >= 0; });
    const o = (cfg.orden || []).find(function (x) { return x.id === s.orden; });
    if (o) filas = filas.slice().sort(o.fn);
    return filas;
  }

  function pintarFilas(cfg) {
    const tb = $('fc-tb-' + cfg.key);
    if (!tb) return;
    const filas = filtrar(cfg);
    const total = cfg.filas().length;
    $('fc-n-' + cfg.key).textContent = filas.length === total ? total + (total === 1 ? ' registro' : ' registros') : filas.length + ' de ' + total;
    if (!filas.length) {
      tb.innerHTML = '<tr><td colspan="' + (visiblesCols(cfg).length + 1) + '"><div class="empty"><i class="bi ' + (cfg.icono || 'bi-inbox') + '" aria-hidden="true"></i><p>' +
        (total ? 'Ningún registro coincide con la búsqueda o los filtros.' : esc(cfg.vacio || 'Aún no hay registros.')) + '</p>' +
        (!total && cfg.registrar ? '<button type="button" class="btn btn-outline-navy btn-sm" data-fc-nuevo="' + cfg.key + '"><i class="bi bi-plus-lg" aria-hidden="true"></i>' + esc(cfg.registrar) + '</button>' : '') +
        '</div></td></tr>';
      return;
    }
    tb.innerHTML = filas.map(function (r) {
      return '<tr' + (cfg.claseFila ? ' class="' + (cfg.claseFila(r) || '') + '"' : '') + '>' +
        visiblesCols(cfg).map(function (c) { return '<td' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + c.html(r) + '</td>'; }).join('') +
        '<td class="text-end"><div class="row-actions">' + accionesFila(cfg, r) + '</div></td></tr>';
    }).join('');
  }

  function accionesFila(cfg, r) {
    const id = esc(cfg.idDe ? cfg.idDe(r) : r.id);
    const k = cfg.key;
    const etiqueta = esc(cfg.nombreFila ? cfg.nombreFila(r) : 'el registro');
    return (cfg.acciones ? cfg.acciones(r) : '') +
      '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-ver="' + k + '|' + id + '"><i class="bi bi-eye" aria-hidden="true"></i><span class="visually-hidden">Ver detalle de ' + etiqueta + '</span></button>' +
      (cfg.editable === false ? '' : '<button type="button" class="btn btn-sm btn-outline-navy" data-fc-editar="' + k + '|' + id + '"><i class="bi bi-pencil" aria-hidden="true"></i><span class="visually-hidden">Editar ' + etiqueta + '</span></button>') +
      (cfg.eliminable === false ? '' : '<button type="button" class="btn btn-sm btn-outline-danger" data-fc-eliminar="' + k + '|' + id + '"><i class="bi bi-trash" aria-hidden="true"></i><span class="visually-hidden">Eliminar ' + etiqueta + '</span></button>');
  }

  /* ---------- CSV ---------- */
  function descargarCSV(nombre, encabezados, filas) {
    const fila = function (cols) { return cols.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(';'); };
    const lineas = [fila(encabezados)].concat(filas.map(fila));
    const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre + '-' + global.CTICOLFleetCalc.hoyISO() + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function exportarLista(cfg, prefijo) {
    const filas = filtrar(cfg);
    const cols = cfg.columnas.filter(function (c) { return c.csv; });
    const extra = cfg.csvExtra || [];
    descargarCSV(prefijo + '-' + cfg.key,
      cols.map(function (c) { return c.csvT || c.t; }).concat(extra.map(function (e) { return e[0]; })),
      filas.map(function (r) { return cols.map(function (c) { return c.csv(r); }).concat(extra.map(function (e) { return e[1](r); })); }));
    toast(filas.length + ' registros exportados en CSV.', 'ok');
  }

  /* ============================================================
     Gráficos
     ============================================================ */
  /** Barras verticales apiladas. series: [{ nombre, color, valores[] }] */
  function barrasApiladas(etiquetas, series, opts) {
    opts = opts || {};
    // Los gráficos en paneles angostos usan una proporción más alta para que el texto se lea.
    const W = opts.angosto ? 360 : 640, Hh = opts.angosto ? 240 : 230, ml = opts.angosto ? 46 : 58, mr = 8, mt = 12, mb = 28;
    const totales = etiquetas.map(function (_, i) { return series.reduce(function (s, se) { return s + (se.valores[i] || 0); }, 0); });
    const max = Math.max.apply(null, totales.concat([1]));
    const paso = escalaPaso(max);
    const tope = Math.ceil(max / paso) * paso;
    const y = function (v) { return mt + (Hh - mt - mb) * (1 - v / tope); };
    const anchoGrupo = (W - ml - mr) / etiquetas.length;
    const bw = Math.min(46, anchoGrupo * 0.6);
    const fmt = opts.formato || n0;
    let svg = '';
    for (let v = 0; v <= tope + 1e-9; v += paso) {
      svg += '<line class="grid" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>' +
        '<text class="tick" x="' + (ml - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + esc(opts.eje ? opts.eje(v) : fmt(v)) + '</text>';
    }
    etiquetas.forEach(function (et, i) {
      const x = ml + anchoGrupo * i + (anchoGrupo - bw) / 2;
      let acum = 0;
      const detalle = series.map(function (se) { return se.nombre + ': ' + fmt(se.valores[i] || 0); }).join('\n');
      series.forEach(function (se) {
        const v = se.valores[i] || 0;
        if (v <= 0) return;
        const y1 = y(acum + v), y0 = y(acum);
        svg += '<rect x="' + x + '" y="' + y1 + '" width="' + bw + '" height="' + Math.max(0.5, y0 - y1) + '" fill="' + se.color + '"><title>' + esc(et + '\n' + se.nombre + ': ' + fmt(v)) + '</title></rect>';
        acum += v;
      });
      svg += '<text class="tick" x="' + (x + bw / 2) + '" y="' + (Hh - 8) + '" text-anchor="middle">' + esc(et) + '</text>';
      svg += '<rect class="hit" x="' + (ml + anchoGrupo * i) + '" y="' + mt + '" width="' + anchoGrupo + '" height="' + (Hh - mt - mb) + '"><title>' + esc(et + ': ' + fmt(totales[i]) + (series.length > 1 ? '\n' + detalle : '')) + '</title></rect>';
    });
    svg += '<line class="axis" x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y(0) + '" y2="' + y(0) + '"/>';
    const leyenda = series.length > 1 ? '<ul class="legend fc-legend">' + series.map(function (se) { return '<li><span class="sw" style="background:' + se.color + '"></span>' + esc(se.nombre) + '</li>'; }).join('') + '</ul>' : '';
    const tabla = '<table class="visually-hidden"><caption>' + esc(opts.titulo || '') + '</caption><tr><th>Periodo</th>' + series.map(function (se) { return '<th>' + esc(se.nombre) + '</th>'; }).join('') + '</tr>' +
      etiquetas.map(function (et, i) { return '<tr><td>' + esc(et) + '</td>' + series.map(function (se) { return '<td>' + esc(fmt(se.valores[i] || 0)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    return leyenda + '<div class="chart-wrap"><svg viewBox="0 0 ' + W + ' ' + Hh + '" class="chart" role="img" aria-label="' + esc(opts.titulo || 'Gráfico') + '">' + svg + '</svg></div>' + tabla;
  }
  function escalaPaso(max) {
    const bruto = max / 4;
    const p = Math.pow(10, Math.floor(Math.log10(bruto || 1)));
    const n = bruto / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }

  /** Barras horizontales con el estilo del módulo de indicadores. items: [{ label, valor, color, nota, resaltar }] */
  function barrasH(items, formato, vacio) {
    if (!items.length) return '<p class="td-muted mb-0">' + esc(vacio || 'Sin datos registrados.') + '</p>';
    const max = Math.max.apply(null, items.map(function (i) { return i.valor; }).concat([1]));
    return '<ul class="hbars">' + items.map(function (i) {
      return '<li' + (i.resaltar ? ' class="is-current"' : '') + '><span class="hbar-label">' + i.label + '</span>' +
        '<span class="hbar-track"><span class="hbar" style="width:' + Math.max(2, i.valor / max * 100) + '%;background:' + (i.color || '#24506B') + '"></span>' +
        '<span class="hbar-value">' + esc((formato || n0)(i.valor)) + '</span></span>' +
        (i.nota ? '<span class="hbar-sub">' + i.nota + '</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  /* ============================================================
     Eventos del formulario y la confirmación
     ============================================================ */
  function iniciar() {
    $('fc-form').addEventListener('submit', enviarForm);
    $('fc-form').addEventListener('change', aplicarVisibilidad);
    $('fc-form').addEventListener('input', function (ev) {
      if (ev.target.classList) ev.target.classList.remove('is-invalid');
      aplicarVisibilidad();
    });
    $('fc-form').addEventListener('click', function (ev) {
      const todo = ev.target.closest('[data-check-todo]');
      if (todo) {
        document.querySelectorAll('#fc-form .fc-check-row').forEach(function (row) {
          const r = row.querySelector('input[value="' + todo.dataset.checkTodo + '"]');
          if (r) r.checked = true;
        });
        aplicarVisibilidad();
      }
    });
    $('modal-fc-form').addEventListener('shown.bs.modal', function () {
      const el = $('fc-form-body').querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea');
      if (el) el.focus();
    });
    $('fc-confirmar-ok').addEventListener('click', function () {
      const fn = accionConfirmada;
      accionConfirmada = null;
      ocultarModal('modal-fc-confirmar');
      if (fn) { try { fn(); } catch (e) { toast(e.message, 'error'); } }
    });
    document.addEventListener('click', function (ev) {
      const a = ev.target.closest('[data-abrir-adjunto]');
      if (a) abrirAdjunto(a.dataset.abrirAdjunto);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();

  global.CTICOLFleetUI = {
    n0: n0, dec: dec, dinero: dinero, dineroCorto: dineroCorto, km: km, fecha: fecha, fechaHora: fechaHora, nombreMes: nombreMes,
    esc: esc, opcionesHTML: opcionesHTML,
    mostrarModal: mostrarModal, ocultarModal: ocultarModal, confirmar: confirmar, toast: toast,
    abrirForm: abrirForm,
    adjuntosHTML: adjuntosHTML, cargarMiniaturas: cargarMiniaturas, urlAdjunto: urlAdjunto,
    tablaHTML: tablaHTML, pintarFilas: pintarFilas, estadoLista: estadoLista, exportarLista: exportarLista, descargarCSV: descargarCSV,
    barrasApiladas: barrasApiladas, barrasH: barrasH
  };
})(window);
