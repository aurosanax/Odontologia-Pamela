'use strict';
// 1.6.2 (script) · nunca se instala sobre una hoja usada: nadie hereda pacientes de otro consultorio.
const test = require('node:test'), assert = require('node:assert/strict'), { crear } = require('./simulador.js');
const NUEVO = { accion: 'instalar', usuario: 'pedro', clave: 'claveSegura1', consultorio: 'Odontología Pedro', profesional: 'Dr. Pedro' };
function sinUsuarios(prep) {
  const s = crear({ ahora: '2026-12-07T08:00:00-05:00' });
  s.post({ accion: 'instalar', usuario: 'dueno', clave: 'claveSegura1', consultorio: 'Anterior', profesional: 'Dra. Anterior' });
  const token = s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' }).token; if (prep) assert.equal(prep(s, token).ok, true);
  s.libro.getSheetByName('Usuarios').datos.splice(1); s.cache.clear(); return s;
}
test('hoja con cita, ficha o WhatsApp de otro: avisa, no instala y no cambia nada', () => {
  const casos = [(s, t) => s.post({ accion: 'guardarCita', token: t, fecha: '2026-12-08', hora: '09:00', nombre: 'Paciente Ficticia', celular: '0991234567' }),
    (s, t) => s.post({ accion: 'guardarFicha', token: t, nombre: 'Paciente Ficticia', celular: '0991234567' })];
  for (const c of casos) { const s = sinUsuarios(c); assert.equal(s.get({ accion: 'estado' }).usada, true);
    const antes = JSON.stringify(s.libro.hojas.map(h => h.datos)), r = s.post(NUEVO); assert.equal(r.ok, false); assert.equal(r.usada, true); assert.match(r.mensaje, /MAESTRA/);
    assert.equal(JSON.stringify(s.libro.hojas.map(h => h.datos)), antes, 'nada cambió'); }
  const w = sinUsuarios(); const h = w.libro.getSheetByName('Configuracion'); h.datos.find(f => f[0] === 'whatsapp')[1] = '593990000000';
  assert.equal(w.post(NUEVO).ok, false);
});
test('copia limpia y molde con pestañas vacías: instala normal', () => {
  const s = crear({ ahora: '2026-12-07T08:00:00-05:00' }); assert.equal(s.get({ accion: 'estado' }).usada, false); assert.equal(s.post(NUEVO).ok, true);
  assert.equal(s.get({ accion: 'estado' }).usada, false, 'instalada no es «usada»');
});
test('instalación a medias: se puede repetir y queda con el nombre nuevo, no el anterior', () => {
  const s = sinUsuarios(); assert.equal(s.get({ accion: 'estado' }).usada, false); assert.equal(s.post(NUEVO).ok, true);
  const c = Object.fromEntries(s.tabla('Configuracion').map(r => [r.clave, r.valor])); assert.equal(c.consultorio, 'Odontología Pedro'); assert.equal(c.profesional, 'Dr. Pedro');
});
