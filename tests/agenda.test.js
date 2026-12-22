'use strict';
// ODONTOLOGIA 1.4.0 · «Agenda fácil»: disponibilidad en una llamada, «Mi cita», confirmar solas y bloquear horas.
// Script REAL (servidor/Codigo.gs) con hojas ficticias en memoria. Nombres ficticios.
const test = require('node:test'), assert = require('node:assert/strict');
const { crear } = require('./simulador.js');
const LUNES = '2026-12-07T08:00:00-05:00'; // lunes 7 de diciembre de 2026, 08:00 en Ecuador

function instalado(op) {
  const s = crear(Object.assign({ ahora: LUNES }, op || {}));
  assert.equal(s.post({ accion: 'instalar', consultorio: 'Consultorio Prueba Sonrisa', profesional: 'Dra. Ficticia Prueba', usuario: 'dueno', clave: 'claveSegura1' }).ok, true);
  const l = s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' });
  s.token = l.token;
  s.p = (accion, d) => s.post(Object.assign({ accion, token: s.token }, d || {}));
  return s;
}
const cita = (s, fecha, hora, cel, extra) => s.post(Object.assign({ accion: 'crearCita', fecha, hora, nombre: 'Paciente Prueba ' + cel.slice(-2), celular: cel }, extra || {}));

test('1.4.0 · disponibilidad: todos los días en una llamada, iguales a «horas» día por día', () => {
  const s = instalado();
  cita(s, '2026-12-08', '09:00', '0990000001');
  const d = s.get({ accion: 'disponibilidad' });
  assert.equal(d.ok, true); assert.equal(d.version, '1.4.6'); assert.equal(d.hoy, '2026-12-07');
  assert.ok(!('2026-12-13' in d.dias), 'domingo cerrado no viene');
  assert.ok('2026-12-12' in d.dias, 'sábado con horario sí viene');
  assert.equal(Object.keys(d.dias).length > 20, true);
  for (const f of ['2026-12-07', '2026-12-08', '2026-12-12', '2026-12-15']) {
    assert.deepEqual(d.dias[f], s.get({ accion: 'horas', fecha: f }).datos, 'mismo resultado que «horas» para ' + f);
  }
  assert.equal(d.dias['2026-12-07'][0], '10:00', 'hoy respeta las 2 horas de anticipación');
  assert.ok(!d.dias['2026-12-08'].includes('09:00'), 'la hora tomada no aparece');
  assert.equal(d.confirmar_solas, false);
});

test('1.4.0 · disponibilidad: día lleno llega vacío, días cerrados y citas apagadas', () => {
  const s = instalado();
  const horas = s.get({ accion: 'horas', fecha: '2026-12-12' }).datos; // sábado 09:00-13:00 = 8 horas
  horas.forEach((h, i) => cita(s, '2026-12-12', h, '09900001' + String(i).padStart(2, '0')));
  s.p('guardarConfig', { datos: { dias_cerrados: '2026-12-25' } });
  let d = s.get({ accion: 'disponibilidad' });
  assert.deepEqual(d.dias['2026-12-12'], [], 'sábado lleno');
  assert.ok(!('2026-12-25' in d.dias), 'feriado no viene');
  s.p('guardarConfig', { datos: { citas_activas: 'no' } });
  d = s.get({ accion: 'disponibilidad' });
  assert.equal(d.activas, false); assert.deepEqual(d.dias, {});
});

test('1.4.0 · confirmar solas: apagado por defecto (también en hojas viejas sin la clave) y se enciende desde el panel', () => {
  const s = instalado();
  let c = cita(s, '2026-12-09', '10:00', '0990000011');
  assert.equal(c.estado, 'Pendiente');
  // hoja vieja: la clave no existe → sigue apagado
  const h = s.libro.getSheetByName('Configuracion');
  h.datos = h.datos.filter(f => f[0] !== 'citas_confirmar_solas');
  assert.equal(cita(s, '2026-12-09', '11:00', '0990000012').estado, 'Pendiente');
  assert.equal(s.p('guardarConfig', { datos: { citas_confirmar_solas: 'sí' } }).ok, true);
  c = cita(s, '2026-12-09', '12:00', '0990000013');
  assert.equal(c.estado, 'Confirmada');
  const fila = s.p('citas', {}).datos.find(x => x.id === c.id);
  assert.equal(fila.estado, 'Confirmada');
  assert.equal(s.get({ accion: 'disponibilidad' }).confirmar_solas, true);
  s.p('guardarConfig', { datos: { citas_confirmar_solas: 'cualquier cosa' } });
  assert.equal(cita(s, '2026-12-10', '10:00', '0990000014').estado, 'Pendiente', 'solo «sí» lo enciende');
});

test('1.4.0 · «Mi cita»: ver con código + celular, nunca con otro celular, y freno a intentos', () => {
  const s = instalado();
  const c = cita(s, '2026-12-09', '10:00', '0990000021', { correo: 'x@y.com', nota: 'dolor' });
  const v = s.post({ accion: 'miCita', id: c.id.toLowerCase(), celular: '+593 99 000 0021' });
  assert.equal(v.ok, true);
  assert.deepEqual(Object.keys(v.cita).sort(), ['estado', 'fecha', 'hora', 'id', 'nombre', 'puede_cambiar', 'servicio', 'servicio_id']);
  assert.equal(v.cita.nombre, 'Paciente', 'solo el primer nombre');
  assert.equal(v.cita.puede_cambiar, true);
  assert.equal(s.post({ accion: 'miCita', id: c.id, celular: '0990000099' }).ok, false);
  assert.equal(s.post({ accion: 'miCita', id: 'XYZ', celular: '0990000021' }).ok, false);
  for (let i = 0; i < 12; i++) s.post({ accion: 'miCita', id: 'C-261207-AAAAA', celular: '0990000077' });
  assert.match(s.post({ accion: 'miCita', id: c.id, celular: '0990000077' }).mensaje, /Muchos intentos/);
  assert.equal(s.post({ accion: 'miCita', id: c.id, celular: '0990000021' }).ok, true, 'el freno es por celular');
});

test('1.4.0 · «Mi cita»: cancelar libera la hora, queda en bitácora y no se cancela dos veces', () => {
  const s = instalado();
  const c = cita(s, '2026-12-09', '10:00', '0990000031');
  assert.ok(!s.get({ accion: 'horas', fecha: '2026-12-09' }).datos.includes('10:00'));
  const r = s.post({ accion: 'cancelarMiCita', id: c.id, celular: '0990000031', motivo: 'viaje' });
  assert.equal(r.ok, true); assert.equal(r.cita.estado, 'Cancelada');
  assert.ok(s.get({ accion: 'horas', fecha: '2026-12-09' }).datos.includes('10:00'), 'la hora quedó libre');
  const fila = s.p('citas', {}).datos.find(x => x.id === c.id);
  assert.equal(fila.actualizado_por, 'paciente'); assert.match(fila.motivo, /Cancelada por el paciente: viaje/);
  assert.equal(s.post({ accion: 'cancelarMiCita', id: c.id, celular: '0990000031' }).ya, true);
  assert.ok(s.p('bitacora').datos.some(b => b.accion === 'cita cancelada' && b.usuario === 'paciente'));
});

test('1.4.0 · «Mi cita»: cambiar a una hora libre (no a una ocupada), vuelve a pendiente y borra el recordatorio', () => {
  const s = instalado();
  const c = cita(s, '2026-12-09', '10:00', '0990000041');
  cita(s, '2026-12-09', '11:00', '0990000042');
  s.p('estadoCita', { id: c.id, estado: 'Confirmada' });
  s.p('recordatorio', { id: c.id });
  assert.equal(s.post({ accion: 'cambiarMiCita', id: c.id, celular: '0990000041', fecha: '2026-12-09', hora: '11:00' }).ocupada, true);
  const r = s.post({ accion: 'cambiarMiCita', id: c.id, celular: '0990000041', fecha: '2026-12-10', hora: '15:00' });
  assert.equal(r.ok, true); assert.equal(r.cita.fecha, '2026-12-10'); assert.equal(r.cita.hora, '15:00'); assert.equal(r.cita.estado, 'Pendiente');
  const fila = s.p('citas', {}).datos.find(x => x.id === c.id);
  assert.equal(fila.recordado, ''); assert.equal(fila.actualizado_por, 'paciente');
  assert.ok(s.get({ accion: 'horas', fecha: '2026-12-09' }).datos.includes('10:00'), 'la hora vieja quedó libre');
  // misma hora de su propia cita: se permite (no choca consigo misma)
  assert.equal(s.post({ accion: 'cambiarMiCita', id: c.id, celular: '0990000041', fecha: '2026-12-10', hora: '15:00' }).ok, true);
});

test('1.4.0 · «Mi cita»: no se cambia ni cancela si ya pasó, si está atendida o si falta menos de la anticipación', () => {
  const s = instalado();
  const hoyTarde = cita(s, '2026-12-07', '11:00', '0990000051'); // a las 08:00 se puede (3 h antes)
  const otra = cita(s, '2026-12-08', '09:00', '0990000052');
  s.p('estadoCita', { id: otra.id, estado: 'Atendida' });
  assert.equal(s.post({ accion: 'miCita', id: otra.id, celular: '0990000052' }).cita.puede_cambiar, false);
  assert.equal(s.post({ accion: 'cancelarMiCita', id: otra.id, celular: '0990000052' }).ok, false);
  s.avanzar(120); // 10:00 → falta 1 hora, menos que las 2 de anticipación
  assert.equal(s.post({ accion: 'miCita', id: hoyTarde.id, celular: '0990000051' }).cita.puede_cambiar, false);
  assert.match(s.post({ accion: 'cancelarMiCita', id: hoyTarde.id, celular: '0990000051' }).mensaje, /WhatsApp/);
});

test('1.4.0 · bloquear horas: no salen al público, el panel avisa al agendar encima, quitar las libera; secretaria puede', () => {
  const s = instalado();
  assert.equal(s.p('guardarBloqueo', { fecha: '2026-12-09', desde: '10:00', hasta: '09:00' }).ok, false);
  const b = s.p('guardarBloqueo', { fecha: '2026-12-09', desde: '10:00', hasta: '11:00', motivo: '=reunión' });
  assert.equal(b.ok, true);
  let h = s.get({ accion: 'horas', fecha: '2026-12-09' }).datos;
  assert.ok(!h.includes('10:00') && !h.includes('10:30') && h.includes('11:00') && h.includes('09:30'));
  assert.ok(!s.get({ accion: 'disponibilidad' }).dias['2026-12-09'].includes('10:30'));
  assert.equal(cita(s, '2026-12-09', '10:30', '0990000061').ocupada, true, 'el público no puede tomarla');
  const g = s.p('guardarCita', { fecha: '2026-12-09', hora: '10:00', nombre: 'Paciente Prueba Panel', celular: '0990000062' });
  assert.equal(g.conflicto, true); assert.match(g.mensaje, /bloqueada/);
  assert.equal(s.p('guardarCita', { fecha: '2026-12-09', hora: '10:00', nombre: 'Paciente Prueba Panel', celular: '0990000062', forzar: true }).ok, true);
  const l = s.p('bloqueos', { desde: '2026-12-09', hasta: '2026-12-09' });
  assert.equal(l.datos.length, 1); assert.equal(l.datos[0].motivo, '=reunión', 'texto protegido en la hoja, legible en el panel');
  assert.deepEqual(s.registro.formulas, [], 'nada se guardó como fórmula');
  assert.equal(s.p('quitarBloqueo', { id: b.id }).ok, true);
  assert.equal(s.p('bloqueos', {}).datos.length, 0);
  h = s.get({ accion: 'horas', fecha: '2026-12-09' }).datos;
  assert.ok(h.includes('10:30'), 'liberada');
  assert.ok(s.p('bitacora').datos.some(x => x.accion === 'hora bloqueada'));
  // secretaria
  s.p('guardarUsuario', { usuario: 'secre', nombre: 'Secretaria Prueba', rol: 'Secretaria', clave: 'claveSecre1' });
  const t = s.post({ accion: 'login', usuario: 'secre', clave: 'claveSecre1' }).token;
  assert.equal(s.post({ accion: 'guardarBloqueo', token: t, fecha: '2026-12-10', desde: '09:00', hasta: '09:30' }).ok, true);
  assert.equal(s.post({ accion: 'guardarBloqueo', fecha: '2026-12-10', desde: '09:00', hasta: '09:30' }).sesion, false, 'sin sesión no');
});

test('1.4.0 · actualizar sobre una hoja 1.3.0: la pestaña «Bloqueos» se crea sola y lo viejo sigue igual', () => {
  const s = instalado();
  const c = cita(s, '2026-12-09', '10:00', '0990000071');
  const libro = s.libro;
  // la hoja vieja (1.3.0) no tenía «Bloqueos»
  if (libro.getSheetByName('Bloqueos')) libro.deleteSheet(libro.getSheetByName('Bloqueos'));
  assert.equal(libro.getSheetByName('Bloqueos'), null);
  const d = s.get({ accion: 'disponibilidad' });
  assert.equal(d.ok, true);
  assert.ok(libro.getSheetByName('Bloqueos'), 'creada sola al leer');
  assert.equal(s.post({ accion: 'miCita', id: c.id, celular: '0990000071' }).ok, true);
});
