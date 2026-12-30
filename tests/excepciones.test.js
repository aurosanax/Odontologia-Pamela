'use strict';
// ODONTOLOGIA 1.6.0 · «Disponibilidad» de un día puntual: horario distinto o sin atención. Script REAL con hojas ficticias en memoria.
const test = require('node:test'), assert = require('node:assert/strict');
const { crear } = require('./simulador.js');
const LUNES = '2026-12-07T08:00:00-05:00';

function instalado() {
  const s = crear({ ahora: LUNES });
  assert.equal(s.post({ accion: 'instalar', consultorio: 'Consultorio Prueba Sonrisa', usuario: 'dueno', clave: 'claveSegura1' }).ok, true);
  s.token = s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' }).token;
  s.p = (accion, d) => s.post(Object.assign({ accion, token: s.token }, d || {}));
  return s;
}

test('1.6.0 · un domingo cerrado se abre solo ese día, con su propio horario', () => {
  const s = instalado();
  assert.deepEqual(s.get({ accion: 'horas', fecha: '2026-12-13' }).datos, [], 'domingo normal: cerrado');
  const r = s.p('guardarExcepcion', { fechas: ['2026-12-13'], tipo: 'horario', rangos: '09:00-11:00' });
  assert.equal(r.ok, true); assert.equal(r.dias, 1);
  assert.deepEqual(s.get({ accion: 'horas', fecha: '2026-12-13' }).datos, ['09:00', '09:30', '10:00', '10:30']);
  assert.deepEqual(s.get({ accion: 'horas', fecha: '2026-12-20' }).datos, [], 'el otro domingo sigue cerrado');
  const d = s.get({ accion: 'disponibilidad' });
  assert.ok('2026-12-13' in d.dias && !('2026-12-20' in d.dias), 'la disponibilidad pública también lo ve');
});

test('1.6.0 · «No atiendo» cierra un día normal y se puede volver al horario de la semana', () => {
  const s = instalado();
  assert.ok(s.get({ accion: 'horas', fecha: '2026-12-09' }).datos.length > 0);
  s.p('guardarExcepcion', { fechas: ['2026-12-09', '2026-12-10'], tipo: 'cerrado', motivo: 'Congreso' });
  assert.deepEqual(s.get({ accion: 'horas', fecha: '2026-12-09' }).datos, []);
  assert.ok(!('2026-12-10' in s.get({ accion: 'disponibilidad' }).dias));
  const l = s.p('excepciones', { desde: '2026-12-01', hasta: '2026-12-31' }).datos;
  assert.equal(l.length, 2); assert.equal(l[0].motivo, 'Congreso');
  assert.equal(s.p('quitarExcepcion', { id: l[0].id }).ok, true);
  assert.ok(s.get({ accion: 'horas', fecha: l[0].fecha }).datos.length > 0, 'vuelve al horario normal');
  assert.equal(s.p('excepciones', {}).datos.length, 1);
});

test('1.6.0 · una excepción nueva reemplaza a la anterior del mismo día; tramos partidos funcionan', () => {
  const s = instalado();
  s.p('guardarExcepcion', { fechas: ['2026-12-11'], tipo: 'cerrado' });
  s.p('guardarExcepcion', { fechas: ['2026-12-11'], tipo: 'horario', rangos: '09:00-10:00, 15:00-16:00' });
  assert.equal(s.p('excepciones', {}).datos.length, 1, 'solo queda una activa por día');
  assert.deepEqual(s.get({ accion: 'horas', fecha: '2026-12-11' }).datos, ['09:00', '09:30', '15:00', '15:30']);
});

test('1.6.0 · validaciones: sin día, día pasado, horario vacío o cruzado, demasiados días, sin sesión', () => {
  const s = instalado();
  assert.equal(s.p('guardarExcepcion', { fechas: [], tipo: 'cerrado' }).ok, false);
  assert.equal(s.p('guardarExcepcion', { fechas: ['2026-12-01'], tipo: 'cerrado' }).ok, false, 'pasado');
  assert.equal(s.p('guardarExcepcion', { fechas: ['2026-12-12'], tipo: 'horario', rangos: '' }).ok, false);
  assert.equal(s.p('guardarExcepcion', { fechas: ['2026-12-12'], tipo: 'horario', rangos: '09:00-12:00, 11:00-13:00' }).ok, false, 'cruzado');
  assert.equal(s.p('guardarExcepcion', { fechas: ['2026-12-12'], tipo: 'horario', rangos: '13:00-09:00' }).ok, false);
  const muchas = Array.from({ length: 32 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
  assert.equal(s.p('guardarExcepcion', { fechas: muchas, tipo: 'cerrado' }).ok, false);
  assert.equal(s.post({ accion: 'guardarExcepcion', fechas: ['2026-12-12'], tipo: 'cerrado' }).sesion, false);
});

test('1.6.0 · las citas ya agendadas no se borran y el motivo con fórmula queda protegido; queda en bitácora', () => {
  const s = instalado();
  s.post({ accion: 'crearCita', fecha: '2026-12-08', hora: '09:00', nombre: 'Paciente Prueba 01', celular: '0990000001' });
  s.p('guardarExcepcion', { fechas: ['2026-12-08'], tipo: 'cerrado', motivo: '=SUMA(1)' });
  assert.equal(s.p('citas', { desde: '2026-12-08', hasta: '2026-12-08' }).datos.length, 1, 'la cita sigue ahí');
  assert.equal(s.p('excepciones', {}).datos[0].motivo, '=SUMA(1)');
  assert.ok(s.p('bitacora', {}).datos.some(b => b.accion === 'disponibilidad'));
});

test('1.6.1 · la hoja no se llena de basura: los cambios viejos ya inactivos de días que pasaron se borran solos', () => {
  const s = instalado();
  assert.equal(s.p('guardarExcepcion', { fechas: ['2026-12-08'], tipo: 'cerrado' }).ok, true);
  assert.equal(s.p('guardarExcepcion', { fechas: ['2026-12-08'], tipo: 'horario', rangos: '10:00-12:00' }).ok, true);
  assert.equal(s.tabla('Excepciones').length, 2, 'el anterior queda inactivo hasta que pase el día');
  s.avanzar(3 * 24 * 60); // 10 de diciembre (la sesión vence: se entra otra vez)
  s.token = s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' }).token;
  assert.equal(s.p('guardarExcepcion', { fechas: ['2026-12-20'], tipo: 'cerrado' }).ok, true);
  const t = s.tabla('Excepciones');
  assert.equal(t.length, 2, 'la fila inactiva del 8 se borró; quedan la activa del 8 y la del 20');
  assert.ok(t.every(x => /^s[ií]$/i.test(String(x.activo))), 'solo quedan filas activas');
});

test('1.6.1 · «mostrar precios» arranca apagado, solo acepta sí/no y llega a la página pública', () => {
  const s = instalado();
  assert.equal(String(s.get({ accion: 'publico' }).datos.config.mostrar_precios), 'no');
  assert.equal(s.p('guardarConfig', { datos: { mostrar_precios: 'quizá' } }).ok, true);
  assert.equal(String(s.get({ accion: 'publico' }).datos.config.mostrar_precios), 'no');
  assert.equal(s.p('guardarConfig', { datos: { mostrar_precios: 'sí' } }).ok, true);
  assert.equal(String(s.get({ accion: 'publico' }).datos.config.mostrar_precios), 'sí');
});
