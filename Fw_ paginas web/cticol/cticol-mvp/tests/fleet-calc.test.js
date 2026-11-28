/**
 * Pruebas de los cálculos de CTICOL FleetCare.
 * Ejecutar desde la carpeta cticol-mvp:   node --test tests/
 * No requiere instalar dependencias (usa el ejecutor de pruebas de Node 18+).
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/fleet-calc.js');

const HOY = '2026-11-20';

test('estado de documentos: vigente, alertas de 30/15/5 días, hoy y vencido', () => {
  const e = (venc) => C.estadoDocumento({ vencimiento: venc }, HOY);
  assert.equal(e('2027-01-30').clave, 'vigente');
  assert.equal(e('2026-12-20').clave, 'proximo'); // 30 días
  assert.equal(e('2026-12-20').umbral, 30);
  assert.equal(e('2026-12-05').umbral, 15);       // 15 días
  assert.equal(e('2026-11-25').umbral, 5);        // 5 días
  assert.equal(e('2026-11-21').umbral, 5);        // 1 día
  assert.equal(e('2026-11-20').clave, 'hoy');
  assert.equal(e('2026-11-19').clave, 'vencido');
  assert.equal(e('2026-11-19').dias, -1);
  assert.equal(C.estadoDocumento({ vencimiento: '' }, HOY).clave, 'sin-fecha');
  assert.equal(C.estadoDocumento({ vencimiento: '2020-01-01', renovadoPor: 'x' }, HOY).clave, 'renovado');
});

test('historial de renovaciones recorre la cadena completa', () => {
  const docs = [
    { id: 'a', renovadoPor: 'b' },
    { id: 'b', renuevaA: 'a', renovadoPor: 'c' },
    { id: 'c', renuevaA: 'b' }
  ];
  assert.deepEqual(C.historialRenovaciones(docs[0], docs).map((d) => d.id), ['c', 'b', 'a']);
  assert.deepEqual(C.historialRenovaciones(docs[2], docs).map((d) => d.id), ['c', 'b', 'a']);
});

test('programación de mantenimiento por km y por fecha', () => {
  const prog = { categoria: 'Cambio de aceite', intervaloKm: 10000, intervaloDias: 90 };
  const mant = [{ categoria: 'Cambio de aceite', fecha: '2026-10-01', km: 180000 }, { categoria: 'Frenos', fecha: '2026-11-01', km: 189000 }];
  let r = C.estadoProgramacion(prog, mant, 185000, HOY);
  assert.equal(r.proximoKm, 190000);
  assert.equal(r.kmRestantes, 5000);
  assert.equal(r.proximaFecha, '2026-12-30');
  assert.equal(r.estado, 'al-dia');
  r = C.estadoProgramacion(prog, mant, 189400, HOY);
  assert.equal(r.estado, 'proximo');            // faltan 600 km
  r = C.estadoProgramacion(prog, mant, 190200, HOY);
  assert.equal(r.estado, 'vencido');
  // Sin registros usa la base de la programación
  r = C.estadoProgramacion({ categoria: 'Transmisión', intervaloKm: 60000, baseKm: 100000 }, mant, 120000, HOY);
  assert.equal(r.base, 'programacion');
  assert.equal(r.proximoKm, 160000);
});

test('combustible: km recorridos, rendimiento, costo por km y promedios', () => {
  const cargas = [
    { id: 1, fecha: '2026-11-01', km: 1000, galones: 100, precioGalon: 10000 },
    { id: 2, fecha: '2026-11-05', km: 1700, galones: 100, precioGalon: 11000 },
    { id: 3, fecha: '2026-11-09', km: 2400, galones: 100, precioGalon: 12000 }
  ];
  const a = C.analizarCombustible(cargas);
  assert.equal(a.filas[0].rendimiento, null);           // la primera carga no tiene referencia
  assert.equal(a.filas[1].kmRecorridos, 700);
  assert.equal(a.filas[1].rendimiento, 7);
  assert.equal(a.filas[1].costoKm, 1100000 / 700);
  assert.equal(a.kmRecorridos, 1400);
  assert.equal(a.rendimientoPromedio, 7);
  assert.equal(a.galones, 300);
  assert.equal(a.precioPromedio, 11000);
  assert.equal(a.porMes['2026-11'].galones, 300);
});

test('combustible: variación anormal solo con historial suficiente y fuera de ±20 %', () => {
  const cargas = [];
  let km = 0;
  for (let i = 0; i < 6; i++) { km += 700; cargas.push({ id: i, fecha: '2026-10-0' + (i + 1), km, galones: 100, precioGalon: 10000 }); }
  km += 500; cargas.push({ id: 'baja', fecha: '2026-10-08', km, galones: 100, precioGalon: 10000 }); // 5 km/gal: -28 %
  km += 660; cargas.push({ id: 'normal', fecha: '2026-10-09', km, galones: 100, precioGalon: 10000 }); // 6,6: -5 %
  const a = C.analizarCombustible(cargas);
  const porId = Object.fromEntries(a.filas.map((f) => [f.carga.id, f]));
  assert.ok(porId.baja.anomalia, 'debe marcar la carga con rendimiento bajo');
  assert.equal(porId.baja.anomalia.tipo, 'bajo');
  assert.equal(porId.normal.anomalia, null);
  assert.equal(porId[2].anomalia, null, 'sin 3 cargas previas no se compara');
});

test('kilometraje: no menor al anterior ni mayor al posterior', () => {
  const lect = [
    { id: 'a', fecha: '2026-11-01', km: 1000, fuente: 'a' },
    { id: 'b', fecha: '2026-11-10', km: 2000, fuente: 'b' }
  ];
  assert.equal(C.validarKm(lect, '2026-11-15', 2500).ok, true);
  assert.equal(C.validarKm(lect, '2026-11-15', 1900).ok, false);
  assert.equal(C.validarKm(lect, '2026-11-05', 1500).ok, true);   // registro intermedio coherente
  assert.equal(C.validarKm(lect, '2026-11-05', 2100).ok, false);  // mayor que uno posterior
  assert.equal(C.validarKm(lect, '2026-11-15', 1900, 'b').ok, true, 'al editar se excluye el propio registro');
  // Un registro de hoy sin hora no choca con una inspección de esta mañana (con hora)
  const hoy = [{ id: 'i', fecha: '2026-11-20T05:30', km: 3000, fuente: 'inspección' }];
  assert.equal(C.validarKm(hoy, '2026-11-20', 3650).ok, true);
  assert.equal(C.validarKm(hoy, '2026-11-20T09:00', 2900).ok, false, 'con hora sí se ordena');
  // Las lecturas anteriores a una corrección no cuentan
  const conCorr = lect.map((l) => Object.assign({ correccionAnterior: true }, l));
  assert.equal(C.validarKm(conCorr, '2026-11-15', 10).ok, true);
});

test('costos consolidados sin duplicar el incidente reparado por un mantenimiento', () => {
  const exp = {
    combustible: [{ id: 'c1', fecha: '2026-11-02', galones: 10, precioGalon: 10000 }],
    mantenimientos: [
      { id: 'm1', fecha: '2026-11-03', tipo: 'Preventivo', categoria: 'Cambio de aceite', costoManoObra: 100, costoRepuestos: 900 },
      { id: 'm2', fecha: '2026-11-04', tipo: 'Correctivo', categoria: 'Sistema de frenos', costoManoObra: 500, costoRepuestos: 1500, incidenteId: 'i1' }
    ],
    incidentes: [
      { id: 'i1', fechaHora: '2026-11-03T10:00', tipo: 'Avería mecánica', costoFinal: 2000 },  // cubierto por m2
      { id: 'i2', fechaHora: '2026-11-05T10:00', tipo: 'Daño en carrocería', costoFinal: 700 } // sin mantenimiento
    ],
    llantas: [{ id: 'l1', codigo: 'X', fechaInstalacion: '2026-11-01', costo: 3000, eventos: [{ tipo: 'Reparación', fecha: '2026-11-06', costo: 50 }] }],
    documentos: [{ id: 'd1', tipo: 'SOAT', expedicion: '2026-11-01', valor: 400 }, { id: 'd2', tipo: 'Tarjeta de operación', expedicion: '2026-11-01', valor: 60 }],
    gastos: [{ id: 'g1', fecha: '2026-11-07', categoria: 'Peajes', descripcion: 'Peajes', valor: 80 }]
  };
  const items = C.costosConsolidados(exp);
  assert.equal(items.filter((i) => i.refId === 'i1').length, 0, 'el incidente cubierto no se cuenta');
  const r = C.resumenCostos(items, { hoy: HOY, kmRecorridos: 100 });
  assert.equal(r.porCategoria.Combustible, 100000);
  assert.equal(r.porCategoria.Mantenimiento, 1000);
  assert.equal(r.porCategoria.Reparaciones, 2000 + 700);
  assert.equal(r.porCategoria.Llantas, 3050);
  assert.equal(r.porCategoria.Seguros, 400);
  assert.equal(r.porCategoria['Documentación'], 60);
  assert.equal(r.porCategoria.Peajes, 80);
  assert.equal(r.total, 100000 + 1000 + 2700 + 3050 + 460 + 80);
  assert.equal(r.mes, r.total);
  assert.equal(r.costoKm, r.total / 100);
});

test('llantas: km recorridos, costo por km y nivel de labrado', () => {
  const l = { fechaInstalacion: '2026-01-01', kmInstalacion: 100000, costo: 2000000, labrado: 9, eventos: [{ tipo: 'Reparación', fecha: '2026-05-01', costo: 100000 }, { tipo: 'Medición', fecha: '2026-11-01', labrado: 2.5 }] };
  const v = C.vidaLlanta(l, 150000, HOY);
  assert.equal(v.km, 50000);
  assert.equal(v.costoTotal, 2100000);
  assert.equal(v.costoKm, 42);
  assert.equal(v.labrado, 2.5, 'usa la última medición');
  assert.equal(v.nivel, 'critico');
  const ret = C.vidaLlanta(Object.assign({}, l, { retiro: { fecha: '2026-06-01', km: 130000 } }), 150000, HOY);
  assert.equal(ret.km, 30000, 'una llanta retirada deja de sumar km');
  assert.equal(ret.activa, false);
  assert.equal(C.nivelLabrado(7), 'bueno');
  assert.equal(C.nivelLabrado(4), 'revisar');
});

test('inspección: falla crítica = no apto; no crítica = observaciones', () => {
  const items = [{ clave: 'frenos', nombre: 'Frenos', critico: true }, { clave: 'espejos', nombre: 'Espejos', critico: false }];
  assert.equal(C.evaluarInspeccion({ frenos: 'bueno', espejos: 'bueno' }, items).resultado, 'apto');
  assert.equal(C.evaluarInspeccion({ frenos: 'bueno', espejos: 'atencion' }, items).resultado, 'observaciones');
  assert.equal(C.evaluarInspeccion({ frenos: 'atencion', espejos: 'na' }, items).resultado, 'no-apto');
});

test('línea de tiempo ordenada de lo más reciente a lo más antiguo', () => {
  const ev = C.lineaDeTiempo({
    mantenimientos: [{ id: 'm', fecha: '2026-10-05', tipo: 'Preventivo', categoria: 'Cambio de aceite', descripcion: '' }],
    combustible: [{ id: 'c', fecha: '2026-10-08', galones: 10, precioGalon: 1 }],
    inspecciones: [{ id: 'i', fechaHora: '2026-10-10T06:00', resultado: 'apto' }],
    incidentes: [{ id: 'x', fechaHora: '2026-10-12T09:00', tipo: 'Avería mecánica', descripcion: '' }],
    documentos: [{ id: 'd', tipo: 'SOAT', expedicion: '2026-10-20', vencimiento: '2027-10-20', renuevaA: 'd0' }]
  }, []);
  assert.deepEqual(ev.map((e) => e.ref.id), ['d', 'x', 'i', 'c', 'm']);
  assert.equal(ev[0].titulo, 'Renovación de SOAT');
});
