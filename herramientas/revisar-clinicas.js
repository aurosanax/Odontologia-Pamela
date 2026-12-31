'use strict';
/* ODONTOLOGIA 1.6.7 · Revisa la lista de clientes de js/config.js ANTES de publicar.
   Uso: node herramientas/revisar-clinicas.js   (también corre dentro de node --test)
   Lee el TEXTO: un sitio escrito dos veces no se ve al ejecutar (gana la última línea en silencio). */
const fs = require('node:fs'), path = require('node:path');
const EXEC = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,120}\/exec$/;
function revisar(texto) {
  const mal = [], bloque = /\/\* INICIO CLINICAS \*\/([\s\S]*?)\} \/\* FIN CLINICAS \*\//.exec(texto);
  if (!bloque) return ['No se encuentra la lista de clientes (marcas INICIO/FIN CLINICAS).'];
  const cuerpo = bloque[1].replace(/\/\*[\s\S]*?\*\//g, ''), par = /"([^"\n]*)"\s*:\s*"([^"\n]*)"\s*,?/g, L = [];
  let m; while ((m = par.exec(cuerpo))) L.push([m[1], m[2]]);
  const resto = cuerpo.replace(par, '').trim(); if (resto) mal.push('Línea mal escrita: ' + resto.slice(0, 80));
  const fija = (/URL_SCRIPT:\s*"([^"]*)"/.exec(texto) || [])[1] || '';
  const princ = ((/SITIOS_PRINCIPALES:\s*\[([^\]]*)\]/.exec(texto) || [])[1] || '').match(/[^",\s]+/g) || [];
  const sitios = new Set(), hojas = new Map(), todos = new Map(L);
  for (const [s, v] of L) {
    if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(s) || /^www\./.test(s)) mal.push('Sitio mal escrito (minúsculas, sin https ni www): ' + s);
    if (sitios.has(s)) mal.push('Sitio REPETIDO: ' + s); sitios.add(s);
    if (princ.includes(s)) mal.push('Ese sitio es el principal, no de un cliente: ' + s);
    if (EXEC.test(v)) {
      if (v === fija) mal.push(s + ' apunta a la hoja principal (Pamela).');
      if (hojas.has(v)) mal.push('Hoja REPETIDA: ' + hojas.get(v) + ' y ' + s + ' abren la misma. Si es el mismo cliente, ponga "' + s + '": "' + hojas.get(v) + '".'); else hojas.set(v, s);
    } else if (!todos.has(v) || v === s || !EXEC.test(todos.get(v))) mal.push(s + ' no apunta a una hoja válida ni a otro sitio anotado: ' + v);
  }
  return mal;
}
module.exports = { revisar };
if (require.main === module) {
  const mal = revisar(fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8'));
  if (mal.length) { console.error('NO PUBLICAR:\n- ' + mal.join('\n- ')); process.exit(1); }
  console.log('Lista de clientes bien: sin sitios ni hojas repetidas.');
}
