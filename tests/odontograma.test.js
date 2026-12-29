'use strict';
// ODONTOLOGIA 1.5.0 · fichas de pacientes y odontograma (solo con sesión, nunca públicos).
// Script REAL (servidor/Codigo.gs) con hojas ficticias en memoria. Nombres ficticios.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { crear } = require('./simulador.js');
const LUNES = '2026-12-07T08:00:00-05:00';

function instalado() {
  const s = crear({ ahora: LUNES });
  assert.equal(s.post({ accion: 'instalar', consultorio: 'Consultorio Prueba Sonrisa', profesional: 'Dra. Ficticia Prueba', usuario: 'dueno', clave: 'claveSegura1' }).ok, true);
  const l = s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' });
  s.token = l.token;
  s.p = (accion, d) => s.post(Object.assign({ accion, token: s.token }, d || {}));
  return s;
}
const FICHA = { nombre: 'Paciente Prueba Uno', celular: '0990000001', cedula: '0900000000', nacimiento: '1990-05-10', alergias: 'penicilina' };

test('ficha: se crea, se actualiza sin duplicar y se busca por el celular (últimos 9 números)', () => {
  const s = instalado();
  assert.equal(s.p('guardarFicha', { celular: '0990000001' }).ok, false, 'sin nombre');
  assert.equal(s.p('guardarFicha', { nombre: 'X', celular: '123' }).ok, false, 'celular corto');
  assert.equal(s.p('guardarFicha', { nombre: 'X', celular: '0990000001', nacimiento: 'ayer' }).ok, false, 'fecha mala');
  assert.equal(s.p('guardarFicha', FICHA).ok, true);
  assert.equal(s.p('guardarFicha', Object.assign({}, FICHA, { alergias: 'látex' })).ok, true);
  assert.equal(s.tabla('Fichas').length, 1, 'no se duplica');
  const f = s.p('ficha', { celular: '+593990000001' }).datos; // mismo paciente aunque el celular venga con código de país
  assert.equal(f.nombre, 'Paciente Prueba Uno'); assert.equal(f.alergias, 'látex');
  assert.equal(s.p('ficha', { celular: '0991111111' }).datos, null);
  assert.equal(s.p('fichas').datos.length, 1);
});

test('odontograma: guarda por cara, no repite renglones y deja historial por fecha', () => {
  const s = instalado();
  assert.equal(s.p('guardarDiente', { celular: FICHA.celular, diente: 16, caras: { O: 'caries' } }).ok, false, 'sin ficha no guarda');
  s.p('guardarFicha', FICHA);
  assert.equal(s.p('guardarDiente', { celular: FICHA.celular, diente: 99, caras: { O: 'caries' } }).ok, false, 'diente inventado');
  assert.equal(s.p('guardarDiente', { celular: FICHA.celular, diente: 16, caras: { O: 'rayo' } }).datos.cambios, 0, 'hallazgo inventado se ignora');
  assert.equal(s.p('guardarDiente', { celular: FICHA.celular, diente: 16, caras: { O: 'caries', M: 'caries' }, nota: 'se controla' }).datos.cambios, 2);
  assert.equal(s.p('guardarDiente', { celular: FICHA.celular, diente: 16, caras: { O: 'caries' } }).datos.cambios, 0, 'igual que antes: no escribe');
  assert.equal(s.p('guardarDiente', { celular: FICHA.celular, diente: 16, caras: { O: 'obturacion' } }).datos.cambios, 1, 'mismo día: corrige el renglón');
  assert.equal(s.tabla('Odontograma').length, 2);
  assert.equal(s.p('guardarDiente', { celular: FICHA.celular, diente: 55, caras: { T: 'ausente' } }).ok, true, 'diente de leche');
  s.avanzar(24 * 3600); // otro día (la sesión vence a las 6 h: se ingresa otra vez)
  s.token = s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' }).token;
  assert.equal(s.p('guardarDiente', { celular: FICHA.celular, diente: 16, caras: { O: 'sano' } }).datos.cambios, 1);
  const o = s.p('odontograma', { celular: FICHA.celular }).datos;
  assert.equal(o.filas.length, 4);
  const o16 = o.filas.filter(r => r.d === '16' && r.c === 'O');
  assert.deepEqual(o16.map(r => r.h), ['obturacion', 'sano']); assert.notEqual(o16[0].f, o16[1].f);
});

test('privacidad: solo con sesión, el odontograma solo para el dueño, y nada sale en lo público', () => {
  const s = instalado();
  s.p('guardarFicha', FICHA); s.p('guardarDiente', { celular: FICHA.celular, diente: 16, caras: { O: 'caries' } });
  for (const a of ['ficha', 'fichas', 'guardarFicha', 'eliminarFicha', 'odontograma', 'guardarDiente']) assert.equal(s.post({ accion: a }).sesion, false, a + ' sin sesión');
  const pub = JSON.stringify(s.get({ accion: 'publico' })) + JSON.stringify(s.get({ accion: 'estado' }));
  assert.ok(!/Paciente Prueba|penicilina|0990000001|caries/i.test(pub), 'lo público no trae fichas ni odontograma');
  s.p('guardarUsuario', { usuario: 'secre', nombre: 'Secretaria Prueba', rol: 'Secretaria', clave: 'claveSecre1' });
  const l = s.post({ accion: 'login', usuario: 'secre', clave: 'claveSecre1' });
  const q = (a, d) => s.post(Object.assign({ accion: a, token: l.token }, d || {}));
  assert.equal(q('guardarFicha', Object.assign({}, FICHA, { nombre: 'Paciente Prueba Dos', celular: '0990000002' })).ok, true, 'la secretaria crea fichas');
  for (const a of ['odontograma', 'guardarDiente', 'eliminarFicha']) { const r = q(a, { celular: FICHA.celular, diente: 16, caras: { O: 'caries' } }); assert.equal(r.ok, false, a); assert.match(r.mensaje, /permiso/); }
  assert.ok(s.tabla('Bitacora').some(b => b.accion === 'odontograma'), 'queda en la bitácora');
  assert.ok(!s.tabla('Bitacora').some(b => /penicilina|caries/.test(b.detalle)), 'la bitácora no guarda datos de salud');
});

test('papelera: la ficha eliminada se restaura con su odontograma', () => {
  const s = instalado();
  s.p('guardarFicha', FICHA); s.p('guardarDiente', { celular: FICHA.celular, diente: 36, caras: { T: 'corona' } });
  assert.equal(s.p('eliminarFicha', { celular: FICHA.celular }).ok, true);
  assert.equal(s.p('ficha', { celular: FICHA.celular }).datos, null);
  const pap = s.p('papelera').datos.find(x => x.pestana === 'Fichas');
  assert.ok(pap); assert.equal(s.p('restaurar', { id: pap.id }).ok, true);
  assert.equal(s.p('ficha', { celular: FICHA.celular }).datos.nombre, 'Paciente Prueba Uno');
  assert.equal(s.p('odontograma', { celular: FICHA.celular }).datos.filas.length, 1);
});

test('compatibilidad: los archivos públicos no llaman a fichas ni odontograma, y el script mínimo sigue en 1.4.2', () => {
  const R = path.join(__dirname, '..');
  for (const f of ['js/sitio.js', 'js/cita.js', 'js/comun.js', 'js/licencia.js']) assert.ok(!/ficha|odontograma/i.test(fs.readFileSync(path.join(R, f), 'utf8')), f);
  assert.match(fs.readFileSync(path.join(R, 'js/config.js'), 'utf8'), /SCRIPT: "1\.4\.2"/);
});
