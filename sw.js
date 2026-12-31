/* ODONTOLOGIA · trabajador para instalar como app · v1.5.1
   Páginas y archivos: primero la red (siempre lo último); si no hay internet, la copia guardada.
   Las llamadas al script de Google NUNCA se guardan. */
var CACHE = "odonto-1.6.6";
var BASICOS = ["index.html", "servicios.html", "privacidad.html", "cita.html", "panel.html", "css/sitio.css", "fuentes/titulos.woff2", "fuentes/texto.woff2", "css/panel.css", "js/config.js", "js/cargando.js", "js/licencia.js", "js/comun.js", "js/buscador.js", "js/sitio.js", "js/cita.js", "js/panel.js", "js/fotos.js", "js/ojo.js", "img/logo.webp", "img/favicon.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(BASICOS); }).catch(function () {}).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf("odonto-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== self.location.origin) return; // script de Google y otros sitios: directo a la red
  e.respondWith(fetch(r).then(function (resp) {
    if (resp && resp.ok && resp.type === "basic") { var copia = resp.clone(); caches.open(CACHE).then(function (c) { c.put(r, copia); }); }
    return resp;
  }).catch(function () { return caches.match(r, { ignoreSearch: true }).then(function (x) { return x || caches.match("index.html"); }); }));
});
