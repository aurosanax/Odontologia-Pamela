'use strict';
// ODONTOLOGIA · simulador de Google Apps Script para pruebas (hojas, caché, Drive y reloj en memoria).
// Carga el servidor/Codigo.gs REAL en un contexto nuevo por cada petición (como hace Google).
// Uso en pruebas: const sim = crear({ ahora: '2026-12-07T08:00:00-05:00' }); sim.post({accion:'login', ...})
// Servidor para el navegador: node tests/simulador.js 8790
const fs = require('node:fs'), vm = require('node:vm'), crypto = require('node:crypto'), path = require('node:path');
const CODIGO = fs.readFileSync(path.join(__dirname, '..', 'servidor', 'Codigo.gs'), 'utf8');

function fmt(d, tz, f) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return f.replace('yyyy', p.year).replace('yy', p.year.slice(2)).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
}

function crear(op = {}) {
  const reloj = { t: op.ahora ? new Date(op.ahora).getTime() : null };
  const ahora = () => (reloj.t == null ? Date.now() : reloj.t);
  const registro = { formulas: [], escrituras: 0 };
  let idN = 0;
  const nuevoId = p => p + (++idN).toString(36).padStart(6, '0') + 'x'.repeat(20);

  // ---------- Hojas ----------
  function hoja(nombre) {
    const s = { nombre, datos: [], maxCols: 26, maxRows: 1000,
      getName: () => s.nombre,
      getLastRow() { let r = 0; s.datos.forEach((f, i) => { if (f && f.some(v => v !== '' && v != null)) r = i + 1; }); return r; },
      getLastColumn() { let c = 0; s.datos.forEach(f => (f || []).forEach((v, j) => { if (v !== '' && v != null) c = Math.max(c, j + 1); })); return c; },
      getMaxColumns: () => Math.max(s.maxCols, s.getLastColumn()), getMaxRows: () => s.maxRows,
      insertColumnsAfter(c, n) { s.maxCols += n; }, insertRowsAfter(r, n) { s.maxRows += n; },
      setFrozenRows() {}, setColumnWidth() {},
      deleteRow(r) { s.datos.splice(r - 1, 1); },
      getDataRange() { return s.getRange(1, 1, Math.max(s.getLastRow(), 1), Math.max(s.getLastColumn(), 1)); },
      getRange(r, c, nr, nc) {
        nr = nr || 1; nc = nc || 1;
        if (c + nc - 1 > s.getMaxColumns()) throw new Error('Rango fuera de la hoja: columna ' + (c + nc - 1));
        if (r + nr - 1 > s.getMaxRows()) throw new Error('Rango fuera de la hoja: fila ' + (r + nr - 1));
        const g = {
          getValues() { const o = []; for (let i = 0; i < nr; i++) { const f = []; for (let j = 0; j < nc; j++) { const v = (s.datos[r - 1 + i] || [])[c - 1 + j]; f.push(v == null ? '' : v); } o.push(f); } return o; },
          getDisplayValues() { return g.getValues().map(f => f.map(String)); },
          setValues(v) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) poner(r + i, c + j, v[i][j]); return g; },
          setValue(v) { poner(r, c, v); return g; },
        };
        for (const m of ['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor']) g[m] = () => g;
        return g;
      }
    };
    function poner(r, c, v) {
      registro.escrituras++;
      if (typeof v === 'string' && /^[=]/.test(v)) registro.formulas.push(s.nombre + '!' + r + ',' + c + ': ' + v);
      if (typeof v === 'string' && v[0] === "'") v = v.slice(1); // así lo guarda Google: el apóstrofo solo marca «texto»
      while (s.datos.length < r) s.datos.push([]);
      s.datos[r - 1][c - 1] = v;
    }
    return s;
  }
  const libro = { hojas: [hoja('Hoja 1')], id: 'LIBRO1',
    getSheetByName: n => libro.hojas.find(h => h.nombre === n) || null,
    insertSheet(n) { if (libro.getSheetByName(n)) throw new Error('Ya existe ' + n); const h = hoja(n); libro.hojas.push(h); return h; },
    getSheets: () => libro.hojas.slice(), deleteSheet(h) { libro.hojas = libro.hojas.filter(x => x !== h); },
    getName: () => process.env.SIM_NOMBRE_LIBRO || 'ODONTOLOGIA · Pamela · Base', getId: () => libro.id };

  // ---------- Caché, propiedades, candado ----------
  const cache = new Map(), props = new Map();
  const Cache = { get(k) { const x = cache.get(k); if (!x) return null; if (x.vence < ahora()) { cache.delete(k); return null; } return x.v; },
    put(k, v, s) { if (String(v).length > 100000) throw new Error('Valor de caché muy grande'); cache.set(k, { v: String(v), vence: ahora() + (s || 600) * 1000 }); }, remove(k) { cache.delete(k); } };

  // ---------- Drive ----------
  const archivos = new Map(), carpetas = new Map();
  function carpeta(nombre) { const f = { id: nuevoId('CAR'), nombre, hijas: [], archivos: [], papelera: false,
    getId: () => f.id, getName: () => f.nombre, isTrashed: () => f.papelera,
    getFoldersByName(n) { const l = f.hijas.filter(x => x.nombre === n); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; },
    createFolder(n) { const h = carpeta(n); f.hijas.push(h); return h; },
    createFile(blob) { if (op.driveFalla) throw new Error('Drive no disponible'); const a = { id: nuevoId('ARC'), blob, compartido: false, carpeta: f,
      getId: () => a.id, setSharing() { if (op.compartirFalla) throw new Error('Dominio no permite'); a.compartido = true; }, getUrl: () => 'https://drive.google.com/file/d/' + a.id };
      archivos.set(a.id, a); f.archivos.push(a); return a; } };
    carpetas.set(f.id, f); return f; }
  const raiz = carpeta('Mi unidad'), padre = raiz.createFolder('ODONTOLOGIA');
  const Drive = { getRootFolder: () => raiz, getFolderById(id) { const f = carpetas.get(id); if (!f) throw new Error('No existe'); return f; },
    getFileById(id) { const l = id === libro.id ? [padre] : []; let i = 0; return { getParents: () => ({ hasNext: () => i < l.length, next: () => l[i++] }) }; },
    Access: { ANYONE_WITH_LINK: 'A' }, Permission: { VIEW: 'V' } };

  const Utilities = {
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
    computeDigest(a, t) { return Array.from(crypto.createHash('sha256').update(String(t), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)); },
    base64Encode(b) { return Buffer.from(b.map(x => x & 255)).toString('base64'); },
    base64Decode(s) { return Array.from(Buffer.from(s, 'base64')).map(b => (b > 127 ? b - 256 : b)); },
    getUuid: () => crypto.randomUUID(), formatDate: (d, tz, f) => fmt(d, tz, f),
    newBlob: (bytes, tipo, nombre) => ({ bytes, tipo, nombre, getName: () => nombre })
  };

  function contexto() {
    const RealDate = Date;
    class FDate extends RealDate { constructor(...a) { if (a.length === 0) super(ahora()); else super(...a); } static now() { return ahora(); } }
    const ctx = {
      console, JSON, Math, Number, String, Object, Array, Error, RegExp, isNaN, parseInt, encodeURIComponent,
      Date: FDate,
      SpreadsheetApp: { getActiveSpreadsheet: () => libro },
      CacheService: { getScriptCache: () => Cache },
      PropertiesService: { getScriptProperties: () => ({ getProperty: k => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => props.set(k, String(v)) }) },
      LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
      DriveApp: Drive, Utilities, ScriptApp: { getProjectTriggers: () => [] }
    };
    vm.createContext(ctx);
    vm.runInContext(CODIGO, ctx, { filename: 'Codigo.gs' });
    return ctx;
  }
  const leer = o => JSON.parse(o.t);
  return {
    libro, cache, props, archivos, carpetas, registro, reloj,
    avanzar(min) { reloj.t = ahora() + min * 60000; },
    get(p) { return leer(contexto().doGet({ parameter: p || {} })); },
    post(d) { return leer(contexto().doPost({ postData: { contents: JSON.stringify(d) } })); },
    contexto,
    // Utilidades para pruebas: tabla como objetos, por nombre de columna
    tabla(n) { const h = libro.getSheetByName(n); if (!h) return null; const v = h.getDataRange().getValues(), t = v.shift().map(String); return v.filter(f => f.join('') !== '').map(f => Object.fromEntries(t.map((c, i) => [c, f[i]]))); },
    titulos(n) { const h = libro.getSheetByName(n); return h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0].map(String); }
  };
}
module.exports = { crear, fmt };

// ---------- Modo servidor para pruebas de navegador ----------
if (require.main === module) {
  const http = require('node:http');
  const sim = crear(process.env.SIM_AHORA ? { ahora: process.env.SIM_AHORA } : {});
  const puerto = Number(process.argv[2] || 8790);
  http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const fin = o => { res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/_tabla') return fin(sim.tabla(u.searchParams.get('n')));
    if (u.pathname === '/_formulas') return fin(sim.registro.formulas);
    if (req.method === 'POST') { let b = ''; req.on('data', c => (b += c)); req.on('end', () => { try { fin(JSON.parse(sim.contexto().doPost({ postData: { contents: b } }).t)); } catch (e) { fin({ ok: false, mensaje: 'SIM: ' + e.message }); } }); return; }
    try { fin(JSON.parse(sim.contexto().doGet({ parameter: Object.fromEntries(u.searchParams) }).t)); } catch (e) { fin({ ok: false, mensaje: 'SIM: ' + e.message }); }
  }).listen(puerto, () => console.log('simulador listo en ' + puerto));
}
