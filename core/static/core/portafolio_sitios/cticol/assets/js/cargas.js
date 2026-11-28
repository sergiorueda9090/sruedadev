/*
 * CTICOL — visor de «Movemos lo que impulsa tu negocio» (inicio).
 *   Al hacer clic en la foto de una tarjeta [data-cargo-view] se abre un <dialog> nativo con la foto completa
 *   (sin recorte ni lienzo), el nombre del tipo de carga, su descripción, el resumen del servicio,
 *   «Cotizar esta carga» (abre la encuesta de contact.js con el tipo de carga marcado) y «Ver el servicio».
 *   Flechas del teclado y botones para pasar entre los tipos; Escape, la X o un clic fuera lo cierran.
 * Sin JavaScript (o sin <dialog>), el enlace de la foto abre la imagen completa.
 * Los datos salen de los atributos data-* que genera tools/build.py (cargas_html).
 */
(function () {
  'use strict';

  const dialog = document.querySelector('[data-cargo-dialog]');
  const tarjetas = Array.from(document.querySelectorAll('[data-cargo-view]'));
  if (!dialog || typeof dialog.showModal !== 'function' || !tarjetas.length) return;

  const $ = (sel) => dialog.querySelector(sel);
  const img = $('[data-cv-img]');
  const cotizar = $('[data-cv-cotizar]');
  const url = $('[data-cv-url]');
  const MAX_AMPLIACION = 1.35; // las fotos del cliente son pequeñas: no se agrandan más que esto
  let actual = 0;
  let origen = null;

  function mostrar(i) {
    actual = (i + tarjetas.length) % tarjetas.length;
    const d = tarjetas[actual].dataset;
    img.removeAttribute('src');
    img.srcset = d.srcset;
    img.alt = d.alt;
    img.width = Number(d.w);
    img.height = Number(d.h);
    // Variables CSS: el CSS las combina con el espacio disponible (min(100%, …)), sin anular el límite del visor.
    img.style.setProperty('--cv-max-w', `${Math.round(Number(d.w) * MAX_AMPLIACION)}px`);
    img.style.setProperty('--cv-max-h', `${Math.round(Number(d.h) * MAX_AMPLIACION)}px`);
    $('[data-cv-titulo]').textContent = d.titulo;
    $('[data-cv-texto]').textContent = d.texto;
    $('[data-cv-resumen]').textContent = d.resumen;
    $('[data-cv-resumen]').hidden = !d.resumen;
    $('[data-cv-servicio]').textContent = d.servicio;
    $('[data-cv-servicio]').hidden = !d.servicio;
    url.hidden = !d.url;
    if (d.url) url.href = d.url;
    if (d.carga) cotizar.dataset.carga = d.carga;
    else delete cotizar.dataset.carga;
    $('[data-cv-count]').textContent = `${actual + 1} de ${tarjetas.length}`;
  }

  tarjetas.forEach((t, i) => {
    t.addEventListener('click', (ev) => {
      ev.preventDefault();
      origen = t;
      mostrar(i);
      dialog.showModal();
      document.body.style.overflow = 'hidden';
      $('[data-cv-close]').focus();
    });
  });

  $('[data-cv-close]').addEventListener('click', () => dialog.close());
  $('[data-cv-prev]').addEventListener('click', () => mostrar(actual - 1));
  $('[data-cv-next]').addEventListener('click', () => mostrar(actual + 1));
  // «Cotizar esta carga»: se cierra el visor y contact.js (clic delegado en document) abre la encuesta.
  cotizar.addEventListener('click', () => { origen = null; dialog.close(); });
  dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', (ev) => {
    if (ev.target.closest('a, button') && (ev.key === 'Enter' || ev.key === ' ')) return;
    if (ev.key === 'ArrowLeft') mostrar(actual - 1);
    if (ev.key === 'ArrowRight') mostrar(actual + 1);
  });
  dialog.addEventListener('close', () => {
    document.body.style.overflow = '';
    if (origen) origen.focus();
  });
})();
