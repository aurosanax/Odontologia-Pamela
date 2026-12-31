'use strict';
// ODONTOLOGIA · pruebas de archivos: reglas del proyecto (sin la palabra prohibida, ojito, sin prompt), enlaces, paquete y datos iniciales iguales.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const RAIZ = path.join(__dirname, '..');
const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
function todos(dir = RAIZ, out = []) {
  for (const n of fs.readdirSync(dir)) {
    if (n === '.git' || n === 'node_modules') continue;
    const p = path.join(dir, n);
    if (fs.statSync(p).isDirectory()) todos(p, out); else out.push(path.relative(RAIZ, p).split(path.sep).join('/'));
  }
  return out;
}
const TEXTO = todos().filter(f => /\.(html|js|css|json|md|gs|txt|py)$/.test(f));

test('ninguna palabra prohibida (d-e-m-o) en nombres ni contenidos', () => {
  // la palabra suelta (ojo: «atendemos» no cuenta)
  const re = new RegExp('(^|[^a-záéíóúñ])' + ['d', 'e', 'm', 'o'].join(''), 'i');
  for (const f of todos()) assert.ok(!re.test(f), 'nombre: ' + f);
  for (const f of TEXTO) assert.ok(!re.test(leer(f)), 'contenido: ' + f);
});

test('claves: sin prompt() y toda página con campo de clave carga el ojito', () => {
  for (const f of TEXTO.filter(f => /^js\//.test(f))) assert.ok(!/(^|[^.\w])prompt\s*\(/.test(leer(f)), f); // instalarApp.prompt() es el aviso de instalar la app, no una ventana de clave
  for (const f of todos().filter(f => /\.html$/.test(f))) {
    const h = leer(f), js = /panel\.html$/.test(f) ? leer('js/panel.js') : '';
    if (/type="password"/.test(h + js)) assert.match(h, /js\/ojo\.js/, f + ' necesita ojo.js');
  }
});

test('todo script y estilo enlazado en las páginas existe', () => {
  for (const f of todos().filter(f => /\.html$/.test(f))) {
    const h = leer(f), base = path.dirname(f);
    for (const m of h.matchAll(/(?:src|href)="([^"#?]+)(?:\?[^"]*)?"/g)) {
      const r = m[1];
      if (/^(https?:|mailto:|#|tel:)/.test(r) || r === '') continue;
      assert.ok(fs.existsSync(path.join(RAIZ, base, r)), f + ' → ' + r);
    }
  }
});

test('sintaxis de todos los .js del navegador', () => {
  for (const f of TEXTO.filter(f => /^(js|herramientas)\/.+\.js$/.test(f) || f === 'sw.js')) new vm.Script(leer(f), { filename: f });
});

test('js/config.js: una sola línea URL_SCRIPT y el generador la cambia bien', () => {
  const ctx = { window: {}, TextEncoder, Blob: class {} }; vm.createContext(ctx);
  vm.runInContext(leer('herramientas/paquete.js'), ctx);
  const P = ctx.window.PAQUETE, url = 'https://script.google.com/macros/s/AKfycbPRUEBA_prueba-1234567890abcdef/exec';
  assert.ok(P.RE_EXEC.test(url));
  const nuevo = P.cambiarConfig(leer('js/config.js'), url);
  assert.equal((nuevo.match(/URL_SCRIPT:/g) || []).length, 1); assert.ok(nuevo.includes(url));
  assert.equal(P.slug('Odontología Pérez & Cía'), 'odontologia-perez-cia');
  assert.equal((leer("js/config.js").match(/URL_SCRIPT: "[^"]*"/g) || []).length, 1);
});

test('paquete-archivos.json: todos existen y no lleva pruebas ni herramientas del vendedor', () => {
  const l = JSON.parse(leer('paquete-archivos.json')).archivos;
  for (const f of l) assert.ok(fs.existsSync(path.join(RAIZ, f)), f);
  assert.ok(!l.some(f => /^(tests|herramientas)\//.test(f)));
  for (const f of ['index.html', 'cita.html', 'panel.html', 'instalar.html', 'servidor/Codigo.gs', 'js/config.js', 'js/ojo.js', 'manifest.json', 'sw.js']) assert.ok(l.includes(f), f);
  for (const f of todos().filter(f => /^(js|css|img|iconos)\//.test(f))) assert.ok(l.includes(f), 'falta en el paquete: ' + f);
});

test('datos iniciales de la página (js/comun.js) iguales a los que crea el script', () => {
  const gs = { }; vm.createContext(gs); vm.runInContext(leer('servidor/Codigo.gs'), gs);
  const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(leer('js/comun.js'), ctx);
  const BASE = ctx.window.ODONTO.BASE;
  const iniciales = vm.runInContext('JSON.stringify({c: CONFIG_INICIAL, p: CONFIG_PRIVADA, s: SERVICIOS_INICIALES})', gs), I = JSON.parse(iniciales);
  for (const [k, v] of I.c) if (!I.p.includes(k)) assert.equal(BASE.config[k], v, 'config ' + k);
  assert.deepEqual([...Object.keys(BASE.config)].sort(), I.c.map(x => x[0]).filter(k => !I.p.includes(k)).sort());
  assert.equal(JSON.stringify(BASE.servicios.map(s => s.nombre)), JSON.stringify(I.s.map(s => s[0])));
  for (const s of BASE.servicios) { assert.ok(fs.existsSync(path.join(RAIZ, s.foto)), s.foto); assert.ok(fs.existsSync(path.join(RAIZ, s.foto_movil)), s.foto_movil); }
  for (const k of ['logo', 'favicon', 'foto_profesional', 'foto_profesional_movil', 'portada', 'portada_movil']) assert.ok(fs.existsSync(path.join(RAIZ, BASE.config[k])), k);
});

test('fotos WebP con versión -640 para celular', () => {
  const img = todos().filter(f => /^img\/.+\.webp$/.test(f) && !/(facebook|instagram|tiktok|ubicacion)/.test(f));
  for (const f of img.filter(f => !/-640\.webp$/.test(f) && !/logo/.test(f))) assert.ok(img.includes(f.replace('.webp', '-640.webp')), 'falta ' + f.replace('.webp', '-640.webp'));
});

test('manifiestos de la app y trabajador (no guarda llamadas al script)', () => {
  for (const f of ['manifest.json', 'manifest-panel.json']) { const m = JSON.parse(leer(f)); for (const i of m.icons) assert.ok(fs.existsSync(path.join(RAIZ, i.src)), i.src); }
  assert.equal(JSON.parse(leer('manifest-panel.json')).start_url, 'panel.html');
  assert.match(leer('sw.js'), /u\.origin !== self\.location\.origin\) return/);
  assert.match(leer('panel.html'), /manifest-panel\.json/);
});

test('seguridad del panel: cada acción lleva el token; sin innerHTML con datos sin escapar evidentes', () => {
  const p = leer('js/panel.js');
  assert.match(p, /O\.api\(accion, Object\.assign\(\{ token: S\.token \}/);
  assert.ok(!/O\.api\("(?!login|estado|cerrar)/.test(p), 'el panel solo llama sin pedir() a login, estado y cerrar');
});

test('1.1.0 · generador: dominio propio limpio (sin https, sin barras, sin github.io)', () => {
  const ctx = { window: {}, TextEncoder, Blob: class {} }; vm.createContext(ctx);
  vm.runInContext(leer('herramientas/paquete.js'), ctx);
  const d = ctx.window.PAQUETE.dominio;
  assert.equal(d('OdontologiaPerez.com'), 'odontologiaperez.com');
  assert.equal(d('https://www.odontologiaperez.com.ec/'), 'www.odontologiaperez.com.ec');
  assert.equal(d('usuario.github.io'), '');
  assert.equal(d('no es un dominio'), '');
  assert.equal(d(''), '');
  assert.match(leer('herramientas/generador.js'), /\/CNAME"/);
});

/* ===== 1.2.0 · pantalla única (?x=&n=) e instalador ===== */
function cargarConfig(href, host, guardado) {
  const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; };
  const ss = guardado && guardado.ss || mem(), ls = guardado && guardado.ls || mem();
  const u = new URL(href);
  const ctx = { window: {}, URLSearchParams, document: { addEventListener() {}, querySelectorAll: () => [] } };
  ctx.window.location = { search: u.search, hostname: host || u.hostname }; ctx.window.sessionStorage = ss; ctx.window.localStorage = ls;
  vm.createContext(ctx); vm.runInContext(leer('js/config.js'), ctx);
  return { C: ctx.window.ODONTO_CONFIG, ss, ls };
}
const ID = 'AKfycbOTRO_consultorio_prueba_1234567890';
test('1.2.0 · config: sin ?x Pamela igual; con ?x usa ese consultorio solo en la pestaña (github.io)', () => {
  const p = cargarConfig('https://aurosanax.github.io/Odontologia-Pamela/index.html');
  assert.equal(p.C.ORIGEN, 'fijo'); assert.equal(p.C.URL_SCRIPT, p.C.URL_FIJA); assert.equal(p.C.MEMORIA, ''); assert.equal(p.C.Q, '');
  const o = cargarConfig('https://aurosanax.github.io/Odontologia-Pamela/panel.html?x=' + ID + '&n=SonrisaClara!');
  assert.equal(o.C.URL_SCRIPT, 'https://script.google.com/macros/s/' + ID + '/exec'); assert.equal(o.C.CODIGO, 'sonrisaclara');
  assert.equal(o.C.ORIGEN, 'enlace'); assert.ok(o.C.MEMORIA); assert.equal(o.C.Q, 'x=' + ID + '&n=sonrisaclara');
  assert.ok(o.ss.getItem('odonto_consultorio_v1') && !o.ls.getItem('odonto_consultorio_v1'), 'github.io: solo en la pestaña');
  const sig = cargarConfig('https://aurosanax.github.io/Odontologia-Pamela/cita.html', null, { ss: o.ss });
  assert.equal(sig.C.ORIGEN, 'guardado'); assert.equal(sig.C.URL_SCRIPT, o.C.URL_SCRIPT);
  const fija = cargarConfig('https://aurosanax.github.io/Odontologia-Pamela/index.html?x=' + p.C.URL_FIJA.split('/s/')[1].replace('/exec', ''), null, { ss: o.ss });
  assert.equal(fija.C.ORIGEN, 'fijo'); assert.equal(o.ss.getItem('odonto_consultorio_v1'), null, 'la dirección de Pamela borra el recuerdo');
  const malo = cargarConfig('https://aurosanax.github.io/Odontologia-Pamela/index.html?x=<script>');
  assert.equal(malo.C.URL_SCRIPT, malo.C.URL_FIJA);
});
test('1.2.0 · instalador: licencia obligatoria solo de Odontología, revisa antes de instalar, amarra y sin licencia en los enlaces', () => {
  const js = leer('js/instalar.js'), h = leer('instalar.html');
  for (const k of ['validarLicencia', 'amarrarLicencia', '/odonto/i', 'reintentos < 8', '15000', 'confirmarInstalado', 'i >= 36', 'mostrarYaInstalado', 'versionMenor(e.version, CFG.SCRIPT)', 'trabajando']) assert.ok(js.includes(k), 'falta ' + k);
  assert.ok(!/lic(\.codigo)?[^\n]*enlace/.test(js.split('function enlaces')[1].split('function qr')[0]), 'los enlaces no llevan la licencia');
  for (const id of ['iLic', 'iUrl', 'iCodigo', 'iClave', 'iClave2', 'avance', 'qrs', 'btnWa', 'yaInstalado']) assert.match(h, new RegExp('id="' + id + '"'), id);
  assert.match(h, /ODONTOLOGIA-MAESTRO/);
});

/* ===== 1.6.5 · un solo sitio, cada consultorio aparte: la dirección del sitio decide el script ===== */
const IDA = 'AKfycbCLIENTE_A_consultorio_1234567890', IDB = 'AKfycbCLIENTE_B_consultorio_1234567890', IDC = 'AKfycbCLIENTE_C_consultorio_1234567890';
const exec = id => 'https://script.google.com/macros/s/' + id + '/exec';
function cargarSitio(href, clinicas, principales) {
  let src = leer('js/config.js');
  const lineas = Object.keys(clinicas || {}).map(k => '"' + k + '": "' + clinicas[k] + '",').join('\n');
  src = src.replace(/(\/\* INICIO CLINICAS \*\/)[\s\S]*?(\} \/\* FIN CLINICAS \*\/)/, '$1\n' + lineas + '\n$2');
  if (principales) src = src.replace(/SITIOS_PRINCIPALES:\s*\[[^\]]*\]/, 'SITIOS_PRINCIPALES: ' + JSON.stringify(principales));
  const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m }; };
  const ss = mem(), ls = mem(), u = new URL(href), cuerpo = { innerHTML: '' };
  const ctx = { window: {}, URLSearchParams, document: { body: cuerpo, addEventListener() {}, querySelectorAll: () => [] } };
  ctx.window.location = { search: u.search, hostname: u.hostname }; ctx.window.sessionStorage = ss; ctx.window.localStorage = ls;
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return { C: ctx.window.ODONTO_CONFIG, ss, ls, cuerpo };
}
const CL3 = { 'a.iasyndigital.fyi': exec(IDA), 'b.iasyndigital.fyi': exec(IDB), 'c.iasyndigital.fyi': exec(IDC) };
test('1.6.5 · sitio de Pamela: sin enlace sigue abriendo Pamela y los enlaces de hoy siguen igual', () => {
  const p = cargarSitio('https://odontologia.iasyndigital.fyi/panel.html', CL3);
  assert.equal(p.C.ORIGEN, 'fijo'); assert.equal(p.C.URL_SCRIPT, p.C.URL_FIJA);
  const gh = cargarSitio('https://aurosanax.github.io/Odontologia-Pamela/index.html', CL3);
  assert.equal(gh.C.ORIGEN, 'fijo');
  const x = cargarSitio('https://odontologia.iasyndigital.fyi/panel.html?x=' + ID, CL3);
  assert.equal(x.C.ORIGEN, 'enlace'); assert.equal(x.C.URL_SCRIPT, exec(ID));
});
test('1.6.5 · sitio desconocido: bloqueado, no abre a Pamela ni con enlace, no guarda nada', () => {
  for (const href of ['https://otro.com/index.html', 'https://otro.com/panel.html?x=' + ID, 'https://otro.com/cita.html?c=pamela', 'https://usuario.pages.dev/', 'https://sin-lista.iasyndigital.fyi/']) {
    const s = cargarSitio(href, CL3);
    assert.equal(s.C.ORIGEN, 'bloqueado', href); assert.equal(s.C.URL_SCRIPT, '', href); assert.equal(s.C.Q, '');
    assert.match(s.cuerpo.innerHTML, /todavía no está activada/); assert.equal(s.ss._m.size + s.ls._m.size, 0, 'nada guardado');
  }
});
test('1.6.5 · tres consultorios: cada sitio usa solo su script, aunque el enlace diga otra cosa', () => {
  const casos = [['a', IDA], ['b', IDB], ['c', IDC]];
  for (const [h, id] of casos) for (const q of ['', '?x=' + ID, '?x=' + IDB + '&n=otro', '?c=pamela']) {
    const s = cargarSitio('https://' + h + '.iasyndigital.fyi/panel.html' + q, CL3);
    assert.equal(s.C.URL_SCRIPT, exec(id), h + q); assert.equal(s.C.ORIGEN, 'sitio'); assert.equal(s.C.Q, '');
    assert.ok(s.C.MEMORIA.includes(id.slice(0, 16)), 'sesión del panel aparte');
    assert.equal(s.ss._m.size + s.ls._m.size, 0, 'el enlace no guarda otro consultorio');
  }
  assert.notEqual(cargarSitio('https://a.iasyndigital.fyi/', CL3).C.MEMORIA, cargarSitio('https://b.iasyndigital.fyi/', CL3).C.MEMORIA);
});
test('1.6.5 · una clínica con el script de Pamela o con una dirección mal escrita queda bloqueada', () => {
  const fija = cargarSitio('https://odontologia.iasyndigital.fyi/').C.URL_FIJA;
  for (const mala of [fija, 'https://otra.com/macros/s/' + IDA + '/exec', 'texto', '']) {
    const s = cargarSitio('https://a.iasyndigital.fyi/', { 'a.iasyndigital.fyi': mala });
    assert.equal(s.C.ORIGEN, 'bloqueado', mala); assert.equal(s.C.URL_SCRIPT, '');
  }
});
test('1.6.5 · copia de un solo consultorio (generador): sin listas, sirve en cualquier sitio y no lleva direcciones de otros', () => {
  const ctxP = { window: {}, TextEncoder, Blob: class {} }; vm.createContext(ctxP); vm.runInContext(leer('herramientas/paquete.js'), ctxP);
  let src = leer('js/config.js').replace(/(\/\* INICIO CLINICAS \*\/)[\s\S]*?(\} \/\* FIN CLINICAS \*\/)/, '$1\n"a.iasyndigital.fyi": "' + exec(IDA) + '",\n$2');
  const copia = ctxP.window.PAQUETE.cambiarConfig(src, exec(IDB));
  assert.ok(!copia.includes(IDA), 'no lleva el script de otro cliente'); assert.match(copia, /SITIOS_PRINCIPALES: \[\]/);
  const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
  const ctx = { window: { location: { search: '', hostname: 'www.consultorioperez.com' }, sessionStorage: mem(), localStorage: mem() }, URLSearchParams, document: { body: {}, addEventListener() {}, querySelectorAll: () => [] } };
  vm.createContext(ctx); vm.runInContext(copia, ctx);
  assert.equal(ctx.window.ODONTO_CONFIG.URL_SCRIPT, exec(IDB)); assert.equal(ctx.window.ODONTO_CONFIG.ORIGEN, 'fijo');
});

/* ===== 1.6.7 · altas sin cruces: sitio único, hoja única ===== */
const { revisar } = require('../herramientas/revisar-clinicas.js');
const conLista = l => leer('js/config.js').replace(/(\/\* INICIO CLINICAS \*\/)[\s\S]*?(\} \/\* FIN CLINICAS \*\/)/, '$1\n' + l + '\n$2');
test('1.6.7 · la lista REAL de clientes no tiene sitios ni hojas repetidas', () => { assert.deepEqual(revisar(leer('js/config.js')), []); });
test('1.6.7 · el revisor detecta cada error de anotación y acepta lo correcto', () => {
  const a = '"perez.iasyndigital.fyi": "' + exec(IDA) + '",';
  assert.deepEqual(revisar(conLista(a + '\n"odontologiaperez.com": "perez.iasyndigital.fyi",\n"juan.iasyndigital.fyi": "' + exec(IDB) + '",')), []);
  const casos = [[a + '\n"perez.iasyndigital.fyi": "' + exec(IDB) + '",', /Sitio REPETIDO/], [a + '\n"juan.iasyndigital.fyi": "' + exec(IDA) + '",', /Hoja REPETIDA/],
    ['"Perez.iasyndigital.fyi": "' + exec(IDA) + '",', /mal escrito/], ['"www.perez.com": "' + exec(IDA) + '",', /mal escrito/], ['"odontologia.iasyndigital.fyi": "' + exec(IDA) + '",', /principal/],
    ['"perez.com": "' + cargarSitio('https://odontologia.iasyndigital.fyi/').C.URL_FIJA + '",', /Pamela/], ['"perez.com": "no-existe.com",', /no apunta/], ["'perez.com': '" + exec(IDA) + "',", /mal escrita/]];
  for (const [l, re] of casos) assert.match(revisar(conLista(l)).join('\n'), re, l);
});
test('1.6.7 · hoja repetida por error: abre solo el primer sitio; el segundo queda bloqueado', () => {
  const CL = { 'pedro.iasyndigital.fyi': exec(IDA), 'juan.iasyndigital.fyi': exec(IDA) };
  assert.equal(cargarSitio('https://pedro.iasyndigital.fyi/', CL).C.URL_SCRIPT, exec(IDA));
  const j = cargarSitio('https://juan.iasyndigital.fyi/', CL).C; assert.equal(j.ORIGEN, 'bloqueado'); assert.equal(j.URL_SCRIPT, '');
});
test('1.6.7 · segunda dirección del mismo cliente (dominio propio → su subdominio) abre su misma hoja', () => {
  for (const CL of [{ 'perez.iasyndigital.fyi': exec(IDA), 'odontologiaperez.com': 'perez.iasyndigital.fyi' }, { 'odontologiaperez.com': 'perez.iasyndigital.fyi', 'perez.iasyndigital.fyi': exec(IDA) }])
    for (const h of ['perez.iasyndigital.fyi', 'odontologiaperez.com', 'www.odontologiaperez.com']) assert.equal(cargarSitio('https://' + h + '/', CL).C.URL_SCRIPT, exec(IDA), h);
  for (const v of ['a.com', 'nada.com']) assert.equal(cargarSitio('https://a.com/', { 'a.com': v }).C.ORIGEN, 'bloqueado');
});
