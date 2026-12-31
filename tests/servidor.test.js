'use strict';
// ODONTOLOGIA · pruebas del script REAL (servidor/Codigo.gs) con hojas ficticias en memoria. Datos de prueba con nombres ficticios.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { crear } = require('./simulador.js');
const RAIZ = path.join(__dirname, '..');
const LUNES = '2026-12-07T08:00:00-05:00'; // lunes 7 de diciembre de 2026, 08:00 en Ecuador

function instalado(op) {
  const s = crear(Object.assign({ ahora: LUNES }, op || {}));
  assert.equal(s.post({ accion: 'instalar', consultorio: 'Consultorio Prueba Sonrisa', profesional: 'Dra. Ficticia Prueba', usuario: 'dueno', clave: 'claveSegura1' }).ok, true);
  const l = s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' });
  assert.equal(l.ok, true);
  s.token = l.token;
  s.p = (accion, d) => s.post(Object.assign({ accion, token: s.token }, d || {}));
  return s;
}
function moverColumnas(s, nombre, orden) { // reordena columnas por nombre y agrega columnas propias del dueño
  const h = s.libro.getSheetByName(nombre), v = h.getDataRange().getValues(), t = v[0].map(String);
  const idx = orden.map(c => t.indexOf(c));
  h.datos = v.map(f => idx.map(i => (i < 0 ? '' : f[i])));
  h.datos[0] = orden.slice();
  h.maxCols = Math.max(h.maxCols, orden.length);
}

test('sintaxis del script y versión', () => {
  const codigo = fs.readFileSync(path.join(RAIZ, 'servidor/Codigo.gs'), 'utf8');
  new vm.Script(codigo);
  const v = (fs.readFileSync(path.join(RAIZ, 'js/config.js'), 'utf8').match(/VERSION: "([\d.]+)"/) || [])[1];
  assert.equal(v, '1.6.6');
  const sv = (fs.readFileSync(path.join(RAIZ, 'js/config.js'), 'utf8').match(/SCRIPT: "([\d.]+)"/) || [])[1];
  assert.equal(sv, '1.4.2');
  const sc = (codigo.match(/var VERSION = "([\d.]+)"/) || [])[1];
  assert.equal(sc.split('.').slice(0, 2).join('.'), v.split('.').slice(0, 2).join('.'), 'el script publicado comparte versión mayor.menor con la pantalla (los arreglos solo de pantalla no obligan a pegar el script otra vez)');
  assert.equal(sc, '1.6.1');
  assert.match(fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8'), new RegExp('odonto-' + v.replace(/\./g, '\\.')), 'caché con la misma versión');
  assert.match(codigo, /ODONTOLOGIA PAMELA/);
});

test('antes de instalar: diagnóstico, público vacío y login pide instalar', () => {
  const s = crear({ ahora: LUNES });
  const e = s.get({ accion: 'estado' });
  assert.equal(e.instalado, false); assert.equal(e.sistema, 'ODONTOLOGIA'); assert.equal(e.hojas.length, 13);
  assert.equal(s.get({ accion: 'publico' }).instalado, false);
  assert.equal(s.post({ accion: 'login', usuario: 'x', clave: 'y' }).instalar, true);
  assert.deepEqual(s.get({ accion: 'horas', fecha: '2026-12-07' }).datos, []);
  assert.equal(s.post({ accion: 'crearCita', fecha: '2026-12-07', hora: '10:00', nombre: 'Paciente Prueba', celular: '0990000001' }).ok, false);
});

test('instalar: valida datos, crea pestañas y columnas, borra «Hoja 1» y no se repite', () => {
  const s = crear({ ahora: LUNES });
  assert.equal(s.post({ accion: 'instalar', consultorio: 'X', usuario: 'a b', clave: 'claveSegura1' }).ok, false);
  assert.equal(s.post({ accion: 'instalar', consultorio: 'X', usuario: 'dueno', clave: 'corta' }).ok, false);
  assert.equal(s.post({ accion: 'instalar', consultorio: '', usuario: 'dueno', clave: 'claveSegura1' }).ok, false);
  assert.equal(s.post({ accion: 'instalar', consultorio: 'Consultorio Prueba', usuario: 'dueno', clave: 'claveSegura1' }).ok, true);
  assert.deepEqual(s.libro.hojas.map(h => h.nombre).sort(), ['Bitacora', 'Bloqueos', 'Citas', 'Configuracion', 'Especialidades', 'Excepciones', 'Fichas', 'Odontograma', 'Papelera', 'Promociones', 'Resenas', 'Servicios', 'Usuarios']);
  assert.deepEqual(s.titulos('Citas').slice(0, 4), ['id', 'creada', 'fecha', 'hora']);
  assert.equal(s.tabla('Servicios').length, 6);
  assert.equal(s.tabla('Resenas').length, 0, 'no se inventan reseñas');
  assert.equal(s.tabla('Configuracion').find(r => r.clave === 'consultorio').valor, 'Consultorio Prueba');
  assert.equal(s.post({ accion: 'instalar', consultorio: 'Otro', usuario: 'otro', clave: 'claveSegura1' }).ok, false);
  assert.equal(s.tabla('Usuarios').length, 1);
  assert.equal(s.get({ accion: 'estado' }).carpeta, true);
});

test('claves: nunca en texto, login con hash y sal, sesión obligatoria en todas las acciones', () => {
  const s = instalado();
  const u = s.tabla('Usuarios')[0];
  assert.notEqual(u.hash, 'claveSegura1'); assert.ok(u.sal.length > 20);
  assert.ok(!JSON.stringify(s.libro.hojas.map(h => h.datos)).includes('claveSegura1'));
  assert.equal(s.post({ accion: 'login', usuario: 'dueno', clave: 'mala' }).ok, false);
  const acciones = ['resumen', 'citas', 'horas', 'guardarCita', 'estadoCita', 'lista', 'guardarItem', 'eliminarItem', 'eliminarCita', 'papelera', 'restaurar', 'config', 'guardarConfig', 'subirFoto', 'usuarios', 'guardarUsuario', 'cambiarClave', 'bitacora', 'cerrar'];
  for (const a of acciones) {
    assert.equal(s.post({ accion: a }).sesion, false, a + ' sin token');
    assert.equal(s.post({ accion: a, token: 'inventado-0000-0000-0000-000000000000' }).sesion, false, a + ' token falso');
  }
  assert.equal(s.p('resumen').ok, true);
  assert.equal(s.p('cerrar').ok, true);
  assert.equal(s.p('resumen').sesion, false, 'al cerrar sesión el token deja de servir');
});

test('sesión vence tras 6 horas sin uso y se renueva al usarla', () => {
  const s = instalado();
  s.avanzar(5 * 60); assert.equal(s.p('resumen').ok, true);
  s.avanzar(5 * 60); assert.equal(s.p('resumen').ok, true, 'se renovó con el uso');
  s.avanzar(6 * 60 + 1); assert.equal(s.p('resumen').sesion, false);
});

test('roles: la secretaria trabaja citas; lo del dueño avisa y queda en bitácora', () => {
  const s = instalado();
  assert.equal(s.p('guardarUsuario', { usuario: 'secre', nombre: 'Secretaria Prueba', rol: 'Secretaria', clave: 'claveSecre1' }).ok, true);
  const l = s.post({ accion: 'login', usuario: 'secre', clave: 'claveSecre1' });
  assert.equal(l.rol, 'Secretaria');
  const q = (a, d) => s.post(Object.assign({ accion: a, token: l.token }, d || {}));
  assert.equal(q('resumen').ok, true);
  assert.equal(q('guardarCita', { fecha: '2026-12-08', hora: '09:00', nombre: 'Paciente Prueba Uno', celular: '0990000001' }).ok, true);
  for (const a of ['guardarConfig', 'usuarios', 'guardarUsuario', 'eliminarItem', 'subirFoto', 'bitacora', 'papelera', 'guardarItem']) {
    const r = q(a, { datos: {} });
    assert.equal(r.ok, false, a); assert.match(r.mensaje, /permiso/);
  }
  assert.ok(s.tabla('Bitacora').some(b => b.accion === 'aviso' && /sin permiso/.test(b.detalle)));
  assert.equal(s.p('guardarUsuario', { usuario: 'dueno', activo: 'no' }).ok, false, 'no se desactiva a sí mismo');
  assert.equal(s.p('guardarUsuario', { usuario: 'dueno', rol: 'Secretaria' }).ok, false, 'no se quita el rol de dueño');
  assert.equal(s.p('guardarUsuario', { usuario: 'secre', activo: 'no' }).ok, true);
  assert.equal(s.post({ accion: 'login', usuario: 'secre', clave: 'claveSecre1' }).ok, false, 'usuario inactivo no ingresa');
});

test('muchos intentos fallidos: aviso, pausa corta configurable y bitácora (sin bloquear para siempre)', () => {
  const s = instalado();
  for (let i = 0; i < 10; i++) s.post({ accion: 'login', usuario: 'dueno', clave: 'mala' + i });
  const r = s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' });
  assert.equal(r.ok, false); assert.match(r.mensaje, /Espera 2 minuto/);
  assert.ok(s.tabla('Bitacora').some(b => /intentos/.test(b.detalle)));
  s.avanzar(3);
  assert.equal(s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' }).ok, true);
});

test('cambiar mi clave', () => {
  const s = instalado();
  assert.equal(s.p('cambiarClave', { actual: 'mala', nueva: 'nuevaClave9' }).ok, false);
  assert.equal(s.p('cambiarClave', { actual: 'claveSegura1', nueva: 'corta' }).ok, false);
  assert.equal(s.p('cambiarClave', { actual: 'claveSegura1', nueva: 'nuevaClave9' }).ok, true);
  assert.equal(s.post({ accion: 'login', usuario: 'dueno', clave: 'nuevaClave9' }).ok, true);
});

test('horas libres: horario por día, anticipación, días cerrados, duración y cruces', () => {
  const s = instalado();
  const h = f => s.get({ accion: 'horas', fecha: f }).datos;
  assert.equal(h('2026-12-07')[0], '10:00', 'hoy 08:00 + 2 h de anticipación');
  assert.deepEqual(h('2026-12-12'), ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'], 'sábado solo mañana');
  assert.deepEqual(h('2026-12-13'), [], 'domingo cerrado');
  assert.deepEqual(h('2026-12-06'), [], 'ayer no');
  assert.deepEqual(h('2027-02-01'), [], 'más de 30 días adelante no');
  assert.deepEqual(h('2026-12-8'), [], 'fecha mal escrita');
  assert.equal(s.p('guardarConfig', { datos: { dias_cerrados: 'feriado 2026-12-08, 2026-12-25' } }).ok, true);
  assert.deepEqual(h('2026-12-08'), [], 'día cerrado');
  const ortodoncia = s.tabla('Servicios').find(x => x.nombre === 'Ortodoncia');
  s.p('guardarItem', { pestana: 'Servicios', datos: { id: ortodoncia.id, nombre: 'Ortodoncia', duracion_min: '60' } });
  const c = s.post({ accion: 'crearCita', fecha: '2026-12-09', hora: '10:00', servicio_id: ortodoncia.id, nombre: 'Paciente Prueba Dos', celular: '0990000002' });
  assert.equal(c.ok, true); assert.match(c.id, /^C-261207-/);
  const libres = h('2026-12-09');
  assert.ok(!libres.includes('10:00') && !libres.includes('10:30'), 'una cita de 60 min ocupa dos turnos');
  assert.ok(libres.includes('09:30') && libres.includes('11:00'));
  assert.ok(!s.get({ accion: 'horas', fecha: '2026-12-09', servicio_id: ortodoncia.id }).datos.includes('09:30'), 'servicio de 60 min no cabe a las 09:30');
  const otra = s.post({ accion: 'crearCita', fecha: '2026-12-09', hora: '10:30', nombre: 'Paciente Prueba Tres', celular: '0990000003' });
  assert.equal(otra.ok, false); assert.equal(otra.ocupada, true);
  assert.equal(s.p('estadoCita', { id: c.id, estado: 'Cancelada', motivo: 'viaje' }).ok, true);
  assert.ok(h('2026-12-09').includes('10:00'), 'cancelar libera la hora');
});

test('cita pública: validaciones, robots, límite por celular, fórmulas protegidas', () => {
  const s = instalado();
  const base = { accion: 'crearCita', fecha: '2026-12-10', servicio_id: '', celular: '0990000004' };
  assert.equal(s.post(Object.assign({}, base, { hora: '09:00', nombre: 'A' })).ok, false);
  assert.equal(s.post(Object.assign({}, base, { hora: '09:00', nombre: 'Paciente Prueba', celular: '123' })).ok, false);
  assert.equal(s.post(Object.assign({}, base, { hora: '09:00', nombre: 'Robot', sitio_web: 'spam' })).ok, true);
  assert.equal(s.tabla('Citas').length, 0, 'el campo trampa no guarda nada');
  assert.equal(s.post(Object.assign({}, base, { hora: '09:00', nombre: '=HYPERLINK("http://x","y")', nota: '+1 dolor' })).ok, true);
  assert.deepEqual(s.registro.formulas, [], 'ningún texto se guardó como fórmula');
  assert.equal(s.post(Object.assign({}, base, { hora: '09:30', nombre: 'Paciente Prueba' })).ok, true);
  assert.equal(s.post(Object.assign({}, base, { hora: '10:00', nombre: 'Paciente Prueba' })).ok, true);
  const cuarta = s.post(Object.assign({}, base, { hora: '10:30', nombre: 'Paciente Prueba' }));
  assert.equal(cuarta.ok, false); assert.match(cuarta.mensaje, /WhatsApp/);
  assert.equal(s.p('guardarConfig', { datos: { citas_activas: 'no' } }).ok, true);
  assert.deepEqual(s.get({ accion: 'horas', fecha: '2026-12-11' }).datos, []);
  assert.equal(s.post(Object.assign({}, base, { hora: '11:00', nombre: 'Paciente Prueba Cinco', celular: '0990000005' })).ok, false);
});

test('panel: cita manual con aviso de cruce (no bloquea), cambiar, estados y papelera', () => {
  const s = instalado();
  const a = s.p('guardarCita', { fecha: '2026-12-08', hora: '09:00', nombre: 'Paciente Prueba Uno', celular: '0990000001', estado: 'Confirmada' });
  assert.equal(a.ok, true);
  const b = s.p('guardarCita', { fecha: '2026-12-08', hora: '09:15', nombre: 'Paciente Prueba Dos', celular: '0990000002' });
  assert.equal(b.ok, false); assert.equal(b.conflicto, true);
  const b2 = s.p('guardarCita', { fecha: '2026-12-08', hora: '09:15', nombre: 'Paciente Prueba Dos', celular: '0990000002', forzar: true });
  assert.equal(b2.ok, true); assert.match(b2.aviso, /cruza/);
  assert.equal(s.p('guardarCita', { id: b2.id, fecha: '2026-12-08', hora: '11:00', nombre: 'Paciente Prueba Dos', celular: '0990000002' }).ok, true);
  const l = s.p('citas', { desde: '2026-12-08', hasta: '2026-12-08' }).datos;
  assert.deepEqual(l.map(x => x.hora), ['09:00', '11:00']);
  assert.equal(l[0].estado, 'Confirmada'); assert.equal(l[1].origen, 'Panel');
  assert.equal(s.p('estadoCita', { id: a.id, estado: 'Inventado' }).ok, false);
  assert.equal(s.p('estadoCita', { id: a.id, estado: 'Atendida' }).ok, true);
  assert.equal(s.p('eliminarCita', { id: b2.id }).ok, true);
  assert.equal(s.p('citas', {}).datos.length, 1);
  const pap = s.p('papelera').datos; assert.equal(pap.length, 1); assert.equal(pap[0].pestana, 'Citas');
  assert.equal(s.p('restaurar', { id: pap[0].id }).ok, true);
  assert.equal(s.p('citas', {}).datos.length, 2); assert.equal(s.p('papelera').datos.length, 0);
  const r = s.p('resumen').datos; assert.equal(r.semana, 1, 'la atendida ya no cuenta como próxima');
});

test('COLUMNAS POR NOMBRE: columnas movidas, columnas propias del dueño y pestañas movidas', () => {
  const s = instalado();
  s.post({ accion: 'crearCita', fecha: '2026-12-08', hora: '09:00', nombre: 'Paciente Prueba Uno', celular: '0990000001' });
  moverColumnas(s, 'Citas', ['nota', 'mi_columna', 'estado', 'hora', 'celular', 'nombre', 'fecha', 'id', 'creada', 'origen', 'servicio', 'servicio_id', 'duracion_min', 'correo', 'motivo', 'actualizado', 'actualizado_por']);
  moverColumnas(s, 'Configuracion', ['descripcion', 'valor', 'clave']);
  moverColumnas(s, 'Usuarios', ['hash', 'sal', 'activo', 'rol', 'usuario', 'nombre', 'creado', 'ultimo_ingreso']);
  s.libro.hojas.reverse(); // pestañas en otro orden
  const l = s.post({ accion: 'login', usuario: 'dueno', clave: 'claveSegura1' }); assert.equal(l.ok, true);
  s.token = l.token;
  assert.equal(s.get({ accion: 'publico' }).datos.config.consultorio, 'Consultorio Prueba Sonrisa');
  assert.ok(!s.get({ accion: 'horas', fecha: '2026-12-08' }).datos.includes('09:00'), 'la cita movida sigue ocupando su hora');
  const c = s.post({ accion: 'crearCita', fecha: '2026-12-08', hora: '10:00', nombre: 'Paciente Prueba Dos', celular: '0990000002', nota: 'nota prueba' });
  assert.equal(c.ok, true);
  const fila = s.tabla('Citas').find(x => x.id === c.id);
  assert.equal(fila.hora, '10:00'); assert.equal(fila.nombre, 'Paciente Prueba Dos'); assert.equal(fila.nota, 'nota prueba'); assert.equal(fila.estado, 'Pendiente'); assert.equal(fila.mi_columna, '');
  assert.equal(s.p('estadoCita', { id: c.id, estado: 'Confirmada' }).ok, true);
  assert.equal(s.tabla('Citas').find(x => x.id === c.id).estado, 'Confirmada');
  assert.equal(s.p('guardarConfig', { datos: { telefono: '052 000 000' } }).ok, true);
  assert.equal(s.tabla('Configuracion').find(r => r.clave === 'telefono').valor, '052 000 000');
});

test('COLUMNAS POR NOMBRE: si falta una columna se agrega sola al final; títulos repetidos se avisan', () => {
  const s = instalado();
  const t = s.titulos('Citas').filter(c => c !== 'motivo');
  moverColumnas(s, 'Citas', t);
  const c = s.post({ accion: 'crearCita', fecha: '2026-12-08', hora: '09:00', nombre: 'Paciente Prueba Uno', celular: '0990000001' });
  assert.equal(c.ok, true);
  assert.equal(s.titulos('Citas').slice(-1)[0], 'motivo', 'agregada al final, sin reordenar');
  assert.deepEqual(s.titulos('Citas').slice(0, t.length), t);
  assert.equal(s.p('estadoCita', { id: c.id, estado: 'Cancelada', motivo: 'enfermedad' }).ok, true);
  assert.equal(s.tabla('Citas')[0].motivo, 'enfermedad');
  moverColumnas(s, 'Servicios', s.titulos('Servicios').concat(['nombre']));
  const e = s.get({ accion: 'estado' });
  assert.deepEqual(e.hojas.find(h => h.nombre === 'Servicios').repetidas, ['nombre']);
  assert.ok(s.p('resumen').datos.avisos.some(a => /repetidos/.test(a)));
  assert.equal(s.get({ accion: 'publico' }).datos.servicios.length, 6, 'usa la primera columna con ese título');
});

test('público: sin datos privados, oculta inactivos y promociones vencidas, caché se renueva al guardar', () => {
  const s = instalado();
  const p = s.get({ accion: 'publico' }).datos;
  assert.equal(p.config.intentos_max, undefined);
  assert.ok(!JSON.stringify(p).includes('hash') && !JSON.stringify(p).includes('dueno'));
  s.p('guardarConfig', { datos: { consultorio: 'Nombre Nuevo' } });
  assert.equal(s.get({ accion: 'publico' }).datos.config.consultorio, 'Nombre Nuevo', 'la caché se borró al guardar');
  s.p('guardarItem', { pestana: 'Promociones', datos: { titulo: 'Limpieza 2x1', vence: '2026-12-01' } });
  s.p('guardarItem', { pestana: 'Promociones', datos: { titulo: 'Blanqueamiento', vence: '2026-12-31', precio: '80' } });
  s.p('guardarItem', { pestana: 'Promociones', datos: { titulo: 'Oculta', activo: 'no' } });
  assert.deepEqual(s.get({ accion: 'publico' }).datos.promociones.map(x => x.titulo), ['Blanqueamiento']);
});

test('configuración: valida enlaces, colores, WhatsApp, horario, mapa y claves desconocidas', () => {
  const s = instalado();
  const r = s.p('guardarConfig', { datos: { facebook: 'javascript:alert(1)', instagram: 'https://instagram.com/prueba', color_principal: 'rojo', color_claro: '#AABBCC',
    whatsapp: '099 123 4567', horario_1: '8:00-12:00 ; 14:00-17:30', horario_2: 'cerrado', clave_rara: 'x', logo: 'img/../../secreto', portada: 'img/portada.webp',
    mapa_embed: '<iframe src="https://www.google.com/maps/embed?pb=!1m18" width="600"></iframe>', nosotros_texto: '@cmd texto' } });
  assert.equal(r.ok, true);
  const c = s.get({ accion: 'publico' }).datos.config;
  assert.equal(c.facebook, ''); assert.equal(c.instagram, 'https://instagram.com/prueba');
  assert.equal(c.color_principal, '#0077b6'); assert.equal(c.color_claro, '#aabbcc');
  assert.equal(c.whatsapp, '593991234567');
  assert.equal(c.horario_1, '08:00-12:00, 14:00-17:30'); assert.equal(c.horario_2, '');
  assert.equal(c.clave_rara, undefined); assert.equal(c.logo, ''); assert.equal(c.portada, 'img/portada.webp');
  assert.equal(c.mapa_embed, 'https://www.google.com/maps/embed?pb=!1m18');
  assert.equal(c.nosotros_texto, '@cmd texto'); assert.deepEqual(s.registro.formulas, []);
  assert.ok(s.tabla('Bitacora').some(b => b.accion === 'configuración'));
});

test('servicios, especialidades, promociones y reseñas: crear, editar, ocultar, papelera y restaurar', () => {
  const s = instalado();
  assert.equal(s.p('guardarItem', { pestana: 'Usuarios', datos: { nombre: 'x' } }).ok, false, 'no se edita Usuarios por aquí');
  assert.equal(s.p('guardarItem', { pestana: 'Resenas', datos: { nombre: 'María G.' } }).ok, false, 'reseña sin texto');
  const r = s.p('guardarItem', { pestana: 'Resenas', datos: { nombre: 'Paciente Prueba', texto: 'Muy buena atención', estrellas: '9' } });
  assert.equal(r.ok, true);
  assert.equal(s.tabla('Resenas')[0].estrellas, '5');
  assert.equal(s.p('guardarItem', { pestana: 'Resenas', datos: { id: r.id, nombre: 'Paciente Prueba', activo: 'no' } }).ok, true, 'ocultar sin reenviar el texto');
  assert.equal(s.get({ accion: 'publico' }).datos.resenas.length, 0);
  const sv = s.p('guardarItem', { pestana: 'Servicios', datos: { nombre: 'Endodoncia', precio: '$45,50', duracion_min: '2000', foto: 'javascript:x', orden: '0' } });
  const fila = s.tabla('Servicios').find(x => x.id === sv.id);
  assert.equal(fila.precio, '45.5'); assert.equal(fila.duracion_min, '480'); assert.equal(fila.foto, ''); assert.equal(fila.activo, 'sí');
  assert.equal(s.get({ accion: 'publico' }).datos.servicios[0].nombre, 'Endodoncia', 'orden 0 va primero');
  assert.equal(s.p('eliminarItem', { pestana: 'Servicios', id: sv.id }).ok, true);
  assert.ok(!s.tabla('Servicios').some(x => x.id === sv.id));
  const pap = s.p('papelera').datos[0];
  assert.equal(s.p('restaurar', { id: pap.id }).ok, true);
  assert.equal(s.tabla('Servicios').find(x => x.id === sv.id).precio, '45.5');
  assert.equal(s.p('restaurar', { id: pap.id }).ok, false, 'no se restaura dos veces');
});

test('fotos: valida formato y tamaño, guarda en «ODONTOLOGIA · Fotos», versión celular y avisa si Drive no comparte', () => {
  const s = instalado();
  const png = 'data:image/webp;base64,' + Buffer.from('RIFF....WEBPVP8 prueba').toString('base64');
  assert.equal(s.p('subirFoto', { foto: 'data:text/html;base64,PGh0bWw+' }).ok, false);
  assert.equal(s.p('subirFoto', { foto: 'data:image/webp;base64,' + 'A'.repeat(2400004) }).ok, false);
  const r = s.p('subirFoto', { foto: png, foto_movil: png, nombre: 'Logo Nuevo!' });
  assert.equal(r.ok, true); assert.match(r.url, /^https:\/\/drive\.google\.com\/thumbnail\?id=.+&sz=w1600$/); assert.match(r.url_movil, /sz=w640$/);
  const carpeta = [...s.carpetas.values()].find(c => c.nombre === 'ODONTOLOGIA · Fotos');
  assert.equal(carpeta.archivos.length, 2); assert.ok(carpeta.archivos.every(a => a.compartido));
  assert.match(carpeta.archivos[1].blob.nombre, /^logo-nuevo--\d{8}-\d{6}-640\.webp$/);
  const s2 = instalado({ compartirFalla: true });
  const r2 = s2.p('subirFoto', { foto: png }); assert.equal(r2.ok, true); assert.match(r2.aviso, /compartir/);
  const s3 = instalado({ driveFalla: true });
  const r3 = s3.p('subirFoto', { foto: png }); assert.equal(r3.ok, false); assert.match(r3.mensaje, /Drive/);
});

test('resumen y aviso de cita nueva para el panel', () => {
  const s = instalado();
  const r0 = s.p('resumen').datos; assert.equal(r0.hoy, 0); assert.equal(r0.ultima_creada, '');
  s.post({ accion: 'crearCita', fecha: '2026-12-07', hora: '15:00', nombre: 'Paciente Prueba Hoy', celular: '0990000009' });
  const r1 = s.p('resumen').datos;
  assert.equal(r1.hoy, 1); assert.equal(r1.pendientes, 1); assert.ok(r1.ultima_creada > r0.ultima_creada); assert.deepEqual(r1.ultimas_web, ['Paciente Prueba Hoy']);
});

test('errores inesperados: mensaje amable y registro en bitácora, sin datos técnicos al público', () => {
  const s = instalado();
  const h = s.libro.getSheetByName('Citas'); const orig = h.getDataRange;
  h.getDataRange = () => { throw new Error('fallo interno xyz'); };
  const r = s.post({ accion: 'crearCita', fecha: '2026-12-08', hora: '09:00', nombre: 'Paciente Prueba', celular: '0990000001' });
  h.getDataRange = orig;
  assert.equal(r.ok, false); assert.ok(!/xyz/.test(r.mensaje));
  assert.ok(s.tabla('Bitacora').some(b => b.accion === 'error' && /xyz/.test(b.detalle)));
  assert.equal(s.post('no-json' && { accion: 'nada' }).ok, false);
});

test('la hoja crece sola: más de 1000 filas en la bitácora sin errores', () => {
  const s = instalado();
  for (let i = 0; i < 1010; i++) s.p('guardarConfig', { datos: { telefono: '05200' + i } });
  assert.ok(s.tabla('Bitacora').length > 1000);
  assert.equal(s.p('guardarConfig', { datos: { telefono: 'final' } }).ok, true);
  assert.ok(s.libro.getSheetByName('Bitacora').getMaxRows() >= 1500);
});

/* ======================= 1.1.0 ======================= */
test('1.1.0 · actualizar sobre una hoja 1.0.0: la columna «recordado» se agrega sola al final, sin mover nada', () => {
  const s = instalado();
  const viejas = s.titulos('Citas').filter(c => c !== 'recordado'); // así quedó la hoja instalada con 1.0.0
  s.post({ accion: 'crearCita', fecha: '2026-12-08', hora: '09:00', nombre: 'Paciente Prueba Uno', celular: '0990000001' });
  moverColumnas(s, 'Citas', viejas);
  const c = s.p('guardarCita', { fecha: '2026-12-08', hora: '10:00', nombre: 'Paciente Prueba Dos', celular: '0990000002' });
  assert.equal(c.ok, true);
  assert.deepEqual(s.titulos('Citas').slice(0, viejas.length), viejas);
  assert.equal(s.titulos('Citas').slice(-1)[0], 'recordado');
  assert.equal(s.p('citas', {}).datos.length, 2, 'las citas viejas siguen ahí');
});

test('1.1.0 · recordatorio de mañana: queda anotado, cuenta en el resumen, la secretaria puede y queda en bitácora', () => {
  const s = instalado();
  const a = s.p('guardarCita', { fecha: '2026-12-08', hora: '09:00', nombre: 'Paciente Prueba Uno', celular: '0990000001', estado: 'Confirmada' });
  const b = s.p('guardarCita', { fecha: '2026-12-08', hora: '11:00', nombre: 'Paciente Prueba Dos', celular: '0990000002' });
  s.p('guardarCita', { fecha: '2026-12-08', hora: '12:00', nombre: 'Paciente Prueba Tres', celular: '0990000003' });
  s.p('estadoCita', { id: b.id, estado: 'Cancelada' });
  let r = s.p('resumen').datos;
  assert.equal(r.manana, 2); assert.equal(r.manana_sin_recordar, 2);
  assert.equal(s.p('guardarUsuario', { usuario: 'secre', nombre: 'Secretaria Prueba', rol: 'Secretaria', clave: 'claveSecre1' }).ok, true);
  const ls = s.post({ accion: 'login', usuario: 'secre', clave: 'claveSecre1' });
  const rec = s.post({ accion: 'recordatorio', token: ls.token, id: a.id });
  assert.equal(rec.ok, true); assert.match(rec.recordado, /^2026-12-07 \d\d:\d\d$/);
  assert.equal(s.tabla('Citas').find(x => x.id === a.id).recordado, rec.recordado);
  r = s.p('resumen').datos; assert.equal(r.manana_sin_recordar, 1);
  assert.ok(s.tabla('Bitacora').some(x => x.accion === 'recordatorio' && x.usuario === 'secre'));
  assert.equal(s.p('recordatorio', { id: 'C-NO-EXISTE' }).ok, false);
  assert.equal(s.post({ accion: 'recordatorio', id: a.id }).sesion, false, 'sin sesión no se puede');
});

test('1.1.0 · pacientes: se arman con las citas (mismo celular = mismo paciente), historial y sin sesión no hay datos', () => {
  const s = instalado();
  const a = s.p('guardarCita', { fecha: '2026-12-01', hora: '09:00', nombre: 'Ana Prueba', celular: '0990000001' });
  s.p('estadoCita', { id: a.id, estado: 'Atendida' });
  s.p('guardarCita', { fecha: '2026-12-10', hora: '10:00', nombre: 'Ana Prueba Ficticia', celular: '+593 99 000 0001', estado: 'Confirmada' });
  const n = s.p('guardarCita', { fecha: '2026-12-02', hora: '09:00', nombre: 'Beto Prueba', celular: '0990000002' });
  s.p('estadoCita', { id: n.id, estado: 'No asistió' });
  s.p('guardarCita', { fecha: '2026-12-09', hora: '09:00', nombre: '=Carla Prueba', celular: '0990000003' });
  const l = s.p('pacientes').datos;
  assert.equal(l.length, 3);
  const ana = l.find(p => p.celular.endsWith('0001'));
  assert.equal(ana.total, 2); assert.equal(ana.atendidas, 1); assert.equal(ana.ultima, '2026-12-01'); assert.equal(ana.proxima, '2026-12-10 10:00');
  assert.equal(ana.nombre, 'Ana Prueba Ficticia', 'usa el nombre de la cita más reciente');
  assert.equal(ana.historial, undefined, 'la lista no trae historial');
  assert.equal(l.find(p => p.celular.endsWith('0002')).no_asistio, 1);
  assert.equal(l.find(p => p.celular.endsWith('0003')).nombre, '=Carla Prueba', 'texto protegido en la hoja y limpio en el panel');
  assert.equal(s.registro.formulas.length, 0);
  const h = s.p('pacientes', { celular: '593990000001' }).datos;
  assert.equal(h.length, 1); assert.deepEqual(h[0].historial.map(x => x.fecha), ['2026-12-10', '2026-12-01']);
  assert.equal(s.post({ accion: 'pacientes' }).sesion, false);
});
