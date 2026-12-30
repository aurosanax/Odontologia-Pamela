/* ODONTOLOGIA · Aviso suave «Cargando sus datos…» cuando una lectura al script de Google tarda más de 1,5 s.
   Solo mira las lecturas del propio consultorio; guardar y las demás llamadas no se tocan.
   Se quita solo a los 30 s. Freno: localStorage.odonto_sin_aviso_cargando = "1". Para deshacer: quitar la línea que carga este archivo. */
(function (w, d) {
  "use strict";
  try { if (w.localStorage.getItem("odonto_sin_aviso_cargando") === "1") return; } catch (e) {}
  var original = w.fetch;
  if (!original || w.__odontoCargando) return;
  w.__odontoCargando = true;
  var enCamino = 0, espera = 0, tope = 0, caja = null;
  function quitar() { clearTimeout(espera); clearTimeout(tope); espera = 0; tope = 0; if (caja) { caja.remove(); caja = null; } }
  function mostrar() {
    espera = 0;
    if (!enCamino || caja || !d.body) return;
    if (!d.getElementById("odCgEstilo")) {
      var st = d.createElement("style"); st.id = "odCgEstilo";
      st.textContent = "@keyframes odCgGiro{to{transform:rotate(360deg)}}#odCgCaja{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:1200;display:flex;align-items:center;gap:10px;background:#fff;border:1px solid var(--borde,#dbe7f0);border-radius:999px;padding:10px 18px;font:600 14px system-ui,sans-serif;color:var(--oscuro,#023e8a);box-shadow:0 10px 30px rgba(15,23,42,.14);white-space:nowrap;pointer-events:none}#odCgCaja i{width:16px;height:16px;border-radius:50%;border:2px solid var(--borde,#dbe7f0);border-top-color:var(--principal,#0077b6);animation:odCgGiro .8s linear infinite}@media(max-width:700px){#odCgCaja{bottom:auto;top:calc(26px + env(safe-area-inset-top,0px))}}@media(prefers-reduced-motion:reduce){#odCgCaja i{animation:none}}";
      d.head.appendChild(st);
    }
    caja = d.createElement("div"); caja.id = "odCgCaja"; caja.setAttribute("role", "status");
    caja.appendChild(d.createElement("i")); caja.appendChild(d.createTextNode("Cargando sus datos…"));
    d.body.appendChild(caja);
    tope = setTimeout(quitar, 30000); // nunca queda pegado
  }
  /* El panel pide casi todo por envío (POST): solo se cuentan estas LECTURAS; guardar, cambiar y eliminar nunca muestran el aviso. */
  var LECTURAS = { resumen: 1, citas: 1, horas: 1, pacientes: 1, lista: 1, papelera: 1, config: 1, usuarios: 1, fichas: 1, ficha: 1, odontograma: 1, bloqueos: 1, bitacora: 1 };
  function esLectura(metodo, opciones) {
    if (metodo === "GET") return true;
    try { return !!LECTURAS[JSON.parse(String((opciones && opciones.body) || "{}")).accion]; } catch (e) { return false; }
  }
  function fin() { if (--enCamino <= 0) { enCamino = 0; quitar(); } }
  w.fetch = function (recurso, opciones) {
    var p = original.apply(this, arguments);
    try {
      var url = String((recurso && recurso.url) || recurso || ""), metodo = String((opciones && opciones.method) || (recurso && recurso.method) || "GET").toUpperCase();
      var cfg = (w.ODONTO_CONFIG || {}).URL_SCRIPT || "";
      if (cfg && url.indexOf(cfg) === 0 && esLectura(metodo, opciones)) { enCamino++; if (!espera && !caja) espera = setTimeout(mostrar, 1500); p.then(fin, fin); }
    } catch (e) {}
    return p;
  };
})(window, document);
