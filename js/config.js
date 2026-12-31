/* ODONTOLOGIA · configuración · ÚNICO lugar que se edita al instalar (o lo llena el generador de paquete) · pantalla 1.6.5 */
window.ODONTO_CONFIG = {
  // Pega aquí la dirección /exec de tu Apps Script «ODONTOLOGIA PAMELA» (entre las comillas):
  URL_SCRIPT: "https://script.google.com/macros/s/AKfycby8tKDxZa08_qnrZVG7W54RqodT9922AKZbsIIdSqO-u0Lf76tVZXHt8b--fEn0DR8UtA/exec",
  VERSION: "1.6.7",
  SCRIPT: "1.4.2", // versión mínima del script que necesita esta pantalla
  // Tienda IASYN: resuelve los enlaces cortos (?c=).
  TIENDA: "https://script.google.com/macros/s/AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg/exec",
  // Dominios de la PANTALLA ÚNICA (p. ej. "odontologia.iasyndigital.fyi"): ahí el teléfono RECUERDA el consultorio del enlace.
  DOMINIOS_PANTALLA_UNICA: [],
  /* 1.6.5 · UN SOLO SITIO, CADA CONSULTORIO APARTE: la dirección del sitio decide el script (nunca el enlace).
     · PRINCIPALES: sitios del consultorio de esta instalación (Pamela). Lista vacía [] = copia de un solo consultorio: sirve en cualquier dirección.
     · CLINICAS: una línea por cliente: «sitio»: «dirección /exec». En ese sitio se ignora ?x y ?c.
     · 1.6.7 · Una dirección /exec va en UN solo sitio. Si el mismo cliente tiene dos direcciones, la segunda apunta a la primera:
       "odontologiaperez.com": "perez.iasyndigital.fyi",  (nunca se repite la /exec). Revisar con: node herramientas/revisar-clinicas.js
     · Un sitio que no está en ninguna lista queda BLOQUEADO (nunca abre el consultorio de Pamela). */
  SITIOS_PRINCIPALES: ["odontologia.iasyndigital.fyi", "aurosanax.github.io", "localhost", "127.0.0.1"],
  SITIOS_CLINICAS: { /* INICIO CLINICAS */
    /* "dr-perez.iasyndigital.fyi": "https://script.google.com/macros/s/XXXX/exec", */
  } /* FIN CLINICAS */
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
  var r = { url: "", x: "", n: "", origen: "fijo" }, unica = false, corto = "", pendiente = "";
  var host = "", bloqueado = false, sitioUrl = null;
  try { host = String(g.location.hostname || "").toLowerCase().replace(/\.$/, "").replace(/^www\./, ""); } catch (e) {}
  var CL = C.SITIOS_CLINICAS || {}, PR = C.SITIOS_PRINCIPALES || [];
  if (Object.prototype.hasOwnProperty.call(CL, host)) {
    var urlDe = function (h) { return Object.prototype.hasOwnProperty.call(CL, h) ? String(CL[h] || "").trim().replace(/\/+$/, "") : ""; };
    sitioUrl = urlDe(host);
    if (sitioUrl !== host && urlDe(sitioUrl)) sitioUrl = urlDe(sitioUrl); /* segunda dirección del mismo cliente */
    else for (var otro in CL) { if (otro === host) break; if (urlDe(otro) === sitioUrl) { bloqueado = true; break; } } /* 1.6.7 · hoja repetida por error: abre solo el primer sitio anotado */
    var mc = /^https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{20,120})\/exec$/.exec(sitioUrl);
    if (bloqueado || !mc || sitioUrl === FIJA) bloqueado = true; /* una clínica nunca apunta al script de Pamela ni a uno mal escrito */
    else r = { url: sitioUrl, x: mc[1], n: "", origen: "sitio" };
  } else if (PR.length && PR.indexOf(host) < 0) bloqueado = true;
  try {
    if (!bloqueado && sitioUrl === null) {
    unica = (C.DOMINIOS_PANTALLA_UNICA || []).indexOf(String(g.location.hostname || "").toLowerCase()) >= 0;
    var memo = unica ? g.localStorage : g.sessionStorage, q = new URLSearchParams(g.location.search || "");
    var x = String(q.get("x") || "").trim(), n = String(q.get("n") || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
    /* 1.5.4 · ENLACE CORTO ?c=pamela: la primera vez se pregunta a la tienda y se recuerda; luego abre al instante. ?x manda si vienen los dos. */
    var c = String(q.get("c") || "").trim().toLowerCase();
    if (!x && /^[a-z0-9]{2,40}$/.test(c)) {
      var K = "odonto_corto_v1_" + c, g1 = null; try { g1 = JSON.parse(g.localStorage.getItem(K) || "null"); } catch (e) {}
      if (g1 && aUrl(g1.x)) { x = g1.x; n = String(g1.n || ""); corto = c; revisarCorto(c, K, g1.x); }
      else { pendiente = c; }
    }
    if (aUrl(x)) {
      if (!unica && aUrl(x) === FIJA) { try { memo.removeItem(MEMO); } catch (e) {} }
      else { r = { url: aUrl(x), x: x, n: n, origen: "enlace" }; try { memo.setItem(MEMO, JSON.stringify({ x: x, n: n })); } catch (e) {} }
    } else {
      var m = null; try { m = JSON.parse(memo.getItem(MEMO) || "null"); } catch (e) {}
      if (m && aUrl(m.x)) r = { url: aUrl(m.x), x: m.x, n: String(m.n || ""), origen: "guardado" };
    }
    }
  } catch (e) { /* navegador muy viejo: la dirección de arriba */ }
  if (bloqueado) { C.URL_SCRIPT = ""; C.ORIGEN = "bloqueado"; C.Q = ""; C.MEMORIA = ""; C.CODIGO = ""; C.URL_FIJA = FIJA; C.PANTALLA_UNICA = false; bloquear(); return; }
  if (pendiente) { C.URL_SCRIPT = ""; C.ORIGEN = "enlace-corto"; C.Q = ""; C.MEMORIA = ""; C.CODIGO = ""; abrirCorto(pendiente); return; }
  C.URL_FIJA = FIJA;
  C.PANTALLA_UNICA = unica;
  C.ORIGEN = r.url ? r.origen : (unica ? "falta-enlace" : "fijo");
  C.URL_SCRIPT = r.url || (unica ? "" : FIJA);
  C.CODIGO = r.n;
  C.MEMORIA = r.url ? "_" + r.x.slice(0, 16) : ""; // sesión del panel aparte por consultorio
  C.Q = !r.url || r.origen === "sitio" ? "" : corto ? "c=" + corto : "x=" + encodeURIComponent(r.x) + (r.n ? "&n=" + encodeURIComponent(r.n) : "");
  if (!C.Q) return;
  var PAGS = /^(index|servicios|cita|panel)\.html$/;
  function conQ(a) {
    var h = a.getAttribute("href"); if (!h || /^(https?:|mailto:|tel:|#|javascript:)/i.test(h)) return;
    var p = h.split("#"), s = p[0].split("?"), arch = s[0].replace(/^\.\//, "");
    if (!PAGS.test(arch) || /(^|&)(x|c)=/.test(s[1] || "")) return;
    a.setAttribute("href", s[0] + "?" + (s[1] ? s[1] + "&" : "") + C.Q + (p[1] != null ? "#" + p[1] : ""));
  }
  function todos() { Array.prototype.forEach.call(document.querySelectorAll("a[href]"), conQ); }
  document.addEventListener("click", function (e) { var a = e.target && e.target.closest ? e.target.closest("a[href]") : null; if (a) conQ(a); }, true);
  document.addEventListener("DOMContentLoaded", todos);

  /* 1.6.5 · sitio desconocido: no se carga nada y nunca se muestra otro consultorio. */
  function bloquear() {
    try { if (g.stop) g.stop(); } catch (e) {}
    var d = document.body || document.documentElement; if (!d) return;
    d.innerHTML = '<div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;background:#f4f8fc;color:#023e8a;font:600 18px/1.4 system-ui,sans-serif;text-align:center"><p style="margin:0">Esta dirección todavía no está activada.</p><p style="margin:0;font:400 15px/1.4 system-ui,sans-serif;color:#475569">Pida su enlace al consultorio.</p></div>';
  }
  /* ---- 1.5.4 · enlace corto ---- */
  /* 1.5.5 · Google Apps Script reserva «c»: a la tienda se le manda «corto». */
  function preguntar(c) { return g.fetch(C.TIENDA + "?accion=enlace&corto=" + encodeURIComponent(c) + "&_=" + Date.now()).then(function (s) { return s.json(); }); }
  function guardar(K, j) { g.localStorage.setItem(K, JSON.stringify({ x: j.x, n: j.n || "" })); }
  /* Ya abierto: se comprueba en segundo plano por si el consultorio cambió de hoja. */
  function revisarCorto(c, K, actual) {
    setTimeout(function () {
      preguntar(c).then(function (j) { if (j && j.ok && aUrl(j.x) && j.x !== actual) { guardar(K, j); g.location.reload(); } }).catch(function () {});
    }, 2500);
  }
  /* Primera vez: nada de la pantalla carga (nunca se muestra otro consultorio) hasta saber cuál es. */
  function abrirCorto(c) {
    g.stop();
    function pintar(texto, reintento) {
      var d = document.body || document.documentElement;
      d.innerHTML = '<div style="min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;background:#f4f8fc;color:#023e8a;font:600 18px/1.4 system-ui,sans-serif;text-align:center"><p id="cortoMsg" style="margin:0">' + texto + "</p>" +
        (reintento ? '<button id="cortoBtn" type="button" style="font:600 16px system-ui,sans-serif;min-height:48px;padding:12px 28px;border:0;border-radius:999px;background:#023e8a;color:#fff">Intentar otra vez</button>' : "") + "</div>";
      var b = document.getElementById("cortoBtn"); if (b) b.onclick = function () { buscar(); };
    }
    function buscar() {
      pintar("Abriendo su consultorio…", false);
      preguntar(c).then(function (j) {
        if (j && j.ok && aUrl(j.x)) {
          try { guardar("odonto_corto_v1_" + c, j); g.location.reload(); }
          catch (e) { g.location.replace(g.location.pathname + "?x=" + encodeURIComponent(j.x) + (j.n ? "&n=" + encodeURIComponent(j.n) : "")); } /* sin memoria en el navegador: enlace largo */
          return;
        }
        if (j && j.no_existe) return pintar("Este enlace no existe. Revise la dirección o pida el enlace al consultorio.", false);
        pintar("No pudimos abrir el consultorio. Inténtelo en un momento.", true);
      }).catch(function () { pintar("No pudimos abrir el consultorio. Revise su internet e inténtelo otra vez.", true); });
    }
    buscar();
  }
})(window);
