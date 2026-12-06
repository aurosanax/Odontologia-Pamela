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
