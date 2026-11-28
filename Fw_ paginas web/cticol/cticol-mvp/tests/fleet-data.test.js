/**
 * Pruebas de los datos de demostración de CTICOL FleetCare.
 * Verifica los mínimos pedidos y que los kilometrajes sembrados sean coherentes.
 * Ejecutar desde la carpeta cticol-mvp:   node --test tests/
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

globalThis.window = globalThis;
require('../js/data.js');
require('../js/fleet-data.js');
const C = require('../js/fleet-calc.js');
const D = globalThis.CTICOL_DATA;
const FD = globalThis.CTICOL_FLEET_DATA;

const vehiculos = D.crearVehiculos();
const datos = FD.crear(vehiculos);

test('la flota demo usa los estados operativos nuevos', () => {
  assert.deepEqual(D.ESTADOS_VEHICULO, ['Disponible', 'En operación', 'En mantenimiento', 'Fuera de servicio']);
  vehiculos.forEach((v) => assert.ok(D.ESTADOS_VEHICULO.includes(v.estado), v.placa + ' tiene un estado válido'));
});

test('cumple los mínimos de registros de demostración', () => {
  assert.ok(Object.keys(datos.fichas).length >= 3, 'al menos 3 vehículos con ficha');
  assert.ok(datos.mantenimientos.length >= 5, 'al menos 5 mantenimientos');
  assert.ok(datos.combustible.length >= 5, 'al menos 5 abastecimientos');
  assert.ok(datos.incidentes.length >= 3, 'al menos 3 incidentes');
  assert.ok(datos.documentos.length >= 5, 'al menos 5 documentos');
  assert.ok(datos.inspecciones.length >= 3, 'al menos 3 inspecciones');
});

test('todos los registros sembrados están marcados como demo', () => {
  ['documentos', 'mantenimientos', 'combustible', 'incidentes', 'llantas', 'conductores', 'inspecciones', 'gastos'].forEach((col) => {
    datos[col].forEach((r) => assert.equal(r.demo, true, col + ' ' + r.id));
  });
});

test('los conductores del registro coinciden con los conductores de la flota', () => {
  vehiculos.forEach((v) => {
    const a = datos.asignaciones.find((x) => x.placa === v.placa && !x.hasta);
    assert.ok(a, v.placa + ' tiene asignación vigente');
    assert.equal(a.nombre, v.conductor);
  });
});

test('los kilometrajes sembrados son coherentes en el tiempo', () => {
  Object.keys(datos.fichas).forEach((placa) => {
    const lect = [];
    datos.mantenimientos.filter((m) => m.placa === placa).forEach((m) => lect.push({ id: m.id, fecha: m.fecha, km: m.km, fuente: 'm' }));
    datos.combustible.filter((m) => m.placa === placa).forEach((m) => lect.push({ id: m.id, fecha: m.fecha, km: m.km, fuente: 'c' }));
    datos.inspecciones.filter((m) => m.placa === placa).forEach((m) => lect.push({ id: m.id, fecha: m.fechaHora, km: m.km, fuente: 'i' }));
    lect.forEach((l) => {
      const v = C.validarKm(lect, l.fecha, l.km, l.id);
      assert.ok(v.ok, placa + ' ' + l.fuente + ' ' + l.fecha + ': ' + v.mensaje);
    });
    const max = Math.max(0, ...lect.map((l) => l.km));
    assert.ok(datos.fichas[placa].km >= max, placa + ': el km de la ficha no es menor que los registros');
  });
});

test('hay alertas de demostración para mostrar (vencimientos, consumo, labrado)', () => {
  const hoy = C.hoyISO();
  const estados = datos.documentos.map((d) => C.estadoDocumento(d, hoy).clave);
  assert.ok(estados.includes('vencido'), 'algún documento vencido');
  assert.ok(estados.includes('proximo'), 'algún documento próximo a vencer');
  const xkb = C.analizarCombustible(datos.combustible.filter((c) => c.placa === 'XKB 158'));
  assert.ok(xkb.anomalias.length >= 1, 'XKB 158 tiene una variación de consumo');
  assert.ok(datos.llantas.some((l) => !l.retiro && C.nivelLabrado(l.labrado) === 'critico'), 'alguna llanta para cambiar');
  assert.ok(datos.inspecciones.some((i) => i.resultado === 'no-apto'), 'alguna inspección no apta');
});

test('una sola llanta activa por posición', () => {
  const vistas = {};
  datos.llantas.filter((l) => !l.retiro).forEach((l) => {
    const k = l.placa + '|' + l.posicion;
    assert.ok(!vistas[k], 'posición duplicada ' + k);
    vistas[k] = true;
  });
});
