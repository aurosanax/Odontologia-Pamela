/* ODONTOLOGIA · configuración · ÚNICO lugar que se edita al instalar (o lo llena el generador de paquete) · pantalla 1.2.0 */
window.ODONTO_CONFIG = {
  // Pega aquí la dirección /exec de tu Apps Script «ODONTOLOGIA PAMELA» (entre las comillas):
  URL_SCRIPT: "https://script.google.com/macros/s/AKfycby8tKDxZa08_qnrZVG7W54RqodT9922AKZbsIIdSqO-u0Lf76tVZXHt8b--fEn0DR8UtA/exec",
  VERSION: "1.2.0",
  SCRIPT: "1.1.0", // versión mínima del script que necesita esta pantalla
  // Dominios de la PANTALLA ÚNICA (p. ej. "odontologia.iasyndigital.fyi"): ahí el teléfono RECUERDA el consultorio del enlace.
  DOMINIOS_PANTALLA_UNICA: []
};
/* 1.2.0 · UN SOLO SITIO PARA TODOS LOS CONSULTORIOS: el enlace trae su consultorio con ?x=<id de su /exec>&n=<código corto>.
   · Sin ?x todo sigue igual (la dirección de arriba: Pamela).
   · Con ?x se usa esa dirección: en github.io solo en esa pestaña (sessionStorage); en la pantalla única queda guardada (localStorage).
   · Abrir ?x con la misma dirección de arriba borra el recuerdo de la pestaña.
   · Los enlaces internos (inicio, servicios, cita, panel) llevan ?x solos, y el panel guarda una sesión aparte por consultorio. */
(function (g) {
  "use strict";
  var C = g.ODONTO_CONFIG, FIJA = C.URL_SCRIPT, MEMO = "odonto_consultorio_v1";
  var aUrl = function (id) { return /^[A-Za-z0-9_-]{20,120}$/.test(String(id || "")) ? "https://script.google.com/macros/s/" + id + "/exec" : ""; };
  var r = { url: "", x: "", n: "", origen: "fijo" }, unica = false;
  try {
    unica = (C.DOMINIOS_PANTALLA_UNICA || []).indexOf(String(g.location.hostname || "").toLowerCase()) >= 0;
    var memo = unica ? g.localStorage : g.sessionStorage, q = new URLSearchParams(g.location.search || "");
    var x = String(q.get("x") || "").trim(), n = String(q.get("n") || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
    if (aUrl(x)) {
      if (!unica && aUrl(x) === FIJA) { try { memo.removeItem(MEMO); } catch (e) {} }
      else { r = { url: aUrl(x), x: x, n: n, origen: "enlace" }; try { memo.setItem(MEMO, JSON.stringify({ x: x, n: n })); } catch (e) {} }
    } else {
      var m = null; try { m = JSON.parse(memo.getItem(MEMO) || "null"); } catch (e) {}
      if (m && aUrl(m.x)) r = { url: aUrl(m.x), x: m.x, n: String(m.n || ""), origen: "guardado" };
    }
  } catch (e) { /* navegador muy viejo: la dirección de arriba */ }
  C.URL_FIJA = FIJA;
  C.PANTALLA_UNICA = unica;
  C.ORIGEN = r.url ? r.origen : (unica ? "falta-enlace" : "fijo");
  C.URL_SCRIPT = r.url || (unica ? "" : FIJA);
  C.CODIGO = r.n;
  C.MEMORIA = r.url ? "_" + r.x.slice(0, 16) : ""; // sesión del panel aparte por consultorio
  C.Q = r.url ? "x=" + encodeURIComponent(r.x) + (r.n ? "&n=" + encodeURIComponent(r.n) : "") : "";
  if (!C.Q) return;
  var PAGS = /^(index|servicios|cita|panel)\.html$/;
  function conQ(a) {
    var h = a.getAttribute("href"); if (!h || /^(https?:|mailto:|tel:|#|javascript:)/i.test(h)) return;
    var p = h.split("#"), s = p[0].split("?"), arch = s[0].replace(/^\.\//, "");
    if (!PAGS.test(arch) || /(^|&)x=/.test(s[1] || "")) return;
    a.setAttribute("href", s[0] + "?" + (s[1] ? s[1] + "&" : "") + C.Q + (p[1] != null ? "#" + p[1] : ""));
  }
  function todos() { Array.prototype.forEach.call(document.querySelectorAll("a[href]"), conQ); }
  document.addEventListener("click", function (e) { var a = e.target && e.target.closest ? e.target.closest("a[href]") : null; if (a) conQ(a); }, true);
  document.addEventListener("DOMContentLoaded", todos);
})(window);
