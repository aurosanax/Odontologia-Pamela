const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
test('el enlace corto no usa parámetros reservados por Google (c, sid)', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'js', 'config.js'), 'utf8');
  assert.match(s, /accion=enlace&corto=/);
  assert.doesNotMatch(s, /accion=enlace&(c|sid)=/);
});
