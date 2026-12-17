'use strict';
// ODONTOLOGIA 1.4.2 · prueba del permiso del paciente en cada cita web (LOPDP). Script REAL con hojas ficticias. Nombres ficticios.
const test = require('node:test'), assert = require('node:assert/strict');
const { crear } = require('./simulador.js');
const LUNES = '2026-12-07T08:00:00-05:00';
function instalado() {
  const s = crear({ ahora: LUNES });
  assert.equal(s.post({ accion: 'instalar', consultorio: 'Consultorio Prueba Sonrisa', profesional: 'Dra. Ficticia Prueba', usuario: 'dueno', clave: 'claveSegura1' }).ok, true);
  return s;
}
const horaLibre = (s, f) => s.get({ accion: 'horas', fecha: f }).datos[0];

test('1.4.2 · la cita web guarda que el paciente aceptó, qué versión y cuándo', () => {
  const s = instalado(), f = '2026-12-09', h = horaLibre(s, f);
  const r = s.post({ accion: 'crearCita', fecha: f, hora: h, nombre: 'Paciente Prueba Uno', celular: '0990000101', nota: 'control', acepto: true, privacidad_version: 'PR-1' });
  assert.equal(r.ok, true);
  const c = s.tabla('Citas').find(x => x.id === r.id);
  assert.match(c.consentimiento, /^Aceptó política de privacidad PR-1 · incluye motivo de consulta · 2026-12-07/);
});

test('1.4.2 · una pantalla vieja (sin el dato) no se bloquea, pero queda anotado', () => {
  const s = instalado(), f = '2026-12-09', h = horaLibre(s, f);
  const r = s.post({ accion: 'crearCita', fecha: f, hora: h, nombre: 'Paciente Prueba Dos', celular: '0990000102' });
  assert.equal(r.ok, true);
  assert.match(s.tabla('Citas').find(x => x.id === r.id).consentimiento, /^Sin registro \(pantalla anterior a 1\.4\.2\)/);
});

test('1.4.2 · la versión que manda la pantalla se recorta y no rompe la hoja', () => {
  const s = instalado(), f = '2026-12-09', h = horaLibre(s, f);
  const r = s.post({ accion: 'crearCita', fecha: f, hora: h, nombre: 'Paciente Prueba Tres', celular: '0990000103', acepto: true, privacidad_version: '=HYPERLINK("x")PR-1-MUY-LARGA' });
  assert.equal(r.ok, true);
  const v = s.tabla('Citas').find(x => x.id === r.id).consentimiento;
  assert.ok(!/^=/.test(v) && v.length < 120, v);
});
