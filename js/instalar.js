/* ODONTOLOGIA · instalador con diagnóstico paso a paso (como MiPedido / IASYN-PLATAFORMA) · v1.0.0 */
(function () {
  "use strict";
  var O = window.ODONTO, esc = O.esc, CFG = O.CFG;
  var $ = function (id) { return document.getElementById(id); };
  var NOMBRES = { ok: "Correcto", mal: "Falta", aviso: "Revisar", "": "Pendiente" };
  var RE = /^https:\/\/script\.google(usercontent)?\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;
  var URL_CFG = CFG.URL_SCRIPT || "";

  $("iUrl").value = URL_CFG;
  if (URL_CFG) { $("iUrl").readOnly = true; $("urlAyuda").textContent = "Tomada de js/config.js."; }

  function fila(texto, estado, detalle) {
    return '<div class="estado-fila"><span>' + esc(texto) + (detalle ? "<small>" + esc(detalle) + "</small>" : "") + '</span><span class="marca-estado ' + (estado === "aviso" ? "revisar" : estado || "") + '">' + NOMBRES[estado || ""] + "</span></div>";
  }
  function versionMenor(a, b) { var x = String(a || "0").split(".").map(Number), y = String(b || "0").split(".").map(Number); for (var i = 0; i < 3; i++) { if ((x[i] || 0) < (y[i] || 0)) return true; if ((x[i] || 0) > (y[i] || 0)) return false; } return false; }
  function llamar(accion, datos, get) {
    var u = $("iUrl").value.trim();
    if (get) return fetch(u + "?" + new URLSearchParams(Object.assign({ accion: accion }, datos || {})) + "&_=" + Date.now()).then(function (r) { return r.json(); });
    return fetch(u, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ accion: accion }, datos || {})) }).then(function (r) { return r.json(); });
  }

  function verificar() {
    var d = $("diagnostico"), pasos = [], url = $("iUrl").value.trim();
    var resto = ["El script responde", "Versión del script", "Pestañas y columnas", "Carpeta de fotos", "Consultorio instalado", "Dirección guardada en js/config.js"];
    $("formInstalar").classList.add("oculto"); $("listo").classList.add("oculto"); $("resultado").textContent = ""; $("resultado").className = "resultado";
    function pintar() { d.innerHTML = pasos.join(""); }
    if (!RE.test(url)) {
      pasos.push(fila("Dirección del script", "mal", "Debe empezar con https://script.google.com/macros/s/ y terminar en /exec."));
      resto.forEach(function (t) { pasos.push(fila(t, "")); }); return pintar();
    }
    pasos.push(fila("Dirección del script", "ok"), fila("El script responde", "")); pintar();
    llamar("estado", {}, true).then(function (e) {
      if (!e || !e.ok || !e.version) throw new Error("respuesta");
      if (e.sistema !== "ODONTOLOGIA") { pasos[1] = fila("El script responde", "mal", "Esa dirección es de otro sistema. Usa la del Apps Script «ODONTOLOGIA PAMELA»."); pintar(); return; }
      pasos[1] = fila("El script responde", "ok");
      var viejo = versionMenor(e.version, CFG.VERSION);
      pasos.push(fila("Versión del script " + e.version, viejo ? "mal" : "ok", viejo ? "El script es más viejo que la página (" + CFG.VERSION + "). Pega el script nuevo y publica una «Nueva versión»." : ""));
      var hs = e.hojas || [], hay = hs.filter(function (h) { return h.existe; }).length;
      var faltan = hs.filter(function (h) { return h.existe && h.faltan.length; }), rep = hs.filter(function (h) { return h.repetidas && h.repetidas.length; });
      var guardada = URL_CFG === url;
      if (e.instalado) {
        pasos.push(fila("Pestañas y columnas (" + hay + " de " + hs.length + ")", hay < hs.length || faltan.length || rep.length ? "aviso" : "ok",
          (hay < hs.length ? "Faltan pestañas: " + hs.filter(function (h) { return !h.existe; }).map(function (h) { return h.nombre; }).join(", ") + ". Se vuelven a crear solas al usar el panel. " : "") +
          (faltan.length ? "Faltan columnas en " + faltan.map(function (h) { return h.nombre; }).join(", ") + ": se agregan solas al final. " : "") +
          (rep.length ? "Títulos repetidos en " + rep.map(function (h) { return h.nombre + " (" + h.repetidas.join(", ") + ")"; }).join(", ") + ": deja uno solo." : "")));
        pasos.push(fila("Carpeta de fotos", e.carpeta ? "ok" : "aviso", e.carpeta ? "" : "Se crea sola con la primera foto que subas."));
        pasos.push(fila("Consultorio instalado", "ok", (e.consultorio || "") + " · hoja «" + (e.hoja || "") + "»"));
        pasos.push(fila("Dirección guardada en js/config.js", guardada ? "ok" : "mal", guardada ? "" : "Pon esta dirección en js/config.js (URL_SCRIPT) para que la página y el panel la usen."));
        pintar();
        var bien = d.querySelectorAll(".marca-estado.ok").length, total = d.querySelectorAll(".marca-estado").length;
        $("resultado").textContent = (bien === total ? "✓ " : "") + bien + "/" + total + " Correcto"; if (bien === total) $("resultado").classList.add("ok");
        $("listoTexto").textContent = "El consultorio «" + (e.consultorio || "") + "» está instalado." + (guardada ? "" : " Falta guardar la dirección en js/config.js.");
        $("listo").classList.remove("oculto");
        return;
      }
      pasos.push(fila("Pestañas y columnas (" + hs.length + ")", "", "Se crean al instalar"));
      pasos.push(fila("Carpeta de fotos", "", "Se crea al instalar"));
      pasos.push(fila("Consultorio instalado", "aviso", "Todavía no. Completa los datos de abajo."));
      pasos.push(fila("Dirección guardada en js/config.js", guardada ? "ok" : "aviso", guardada ? "" : "Después de instalar, pon esta dirección en js/config.js."));
      pintar();
      if (!viejo) $("formInstalar").classList.remove("oculto");
    }).catch(function () {
      pasos[1] = fila("El script responde", "mal", "Revisa que esté publicado como Aplicación web, con acceso «Cualquier usuario», y que la dirección sea la correcta.");
      resto.slice(1).forEach(function (t) { pasos.push(fila(t, "")); }); pintar();
    });
  }

  $("formInstalar").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var v = function (id) { return $(id).value.trim(); };
    var usuario = v("iUsuario").toLowerCase(), clave = $("iClave").value;
    var malo = !v("iConsultorio") ? "Escribe el nombre del consultorio." : !/^[a-z0-9._-]{3,30}$/.test(usuario) ? "Usuario no válido: de 3 a 30 letras o números, sin espacios." :
      clave.length < 8 ? "La clave debe tener al menos 8 caracteres." : clave !== $("iClave2").value ? "Las dos claves no son iguales." : "";
    if (malo) return O.aviso(malo, "error");
    var b = $("btnInstalar"); b.disabled = true; b.textContent = "Instalando…";
    llamar("instalar", { consultorio: v("iConsultorio"), profesional: v("iProfesional"), nombre: v("iNombre"), usuario: usuario, clave: clave }).then(function (r) {
      b.disabled = false; b.textContent = "Instalar ahora";
      if (!r || !r.ok) { O.aviso((r && r.mensaje) || "No se pudo instalar. Inténtalo otra vez.", "error"); return verificar(); }
      $("iClave").value = ""; $("iClave2").value = "";
      O.aviso("¡Instalación completa! Ya puedes ingresar con «" + usuario + "».", "ok");
      verificar();
    }).catch(function () { b.disabled = false; b.textContent = "Instalar ahora"; O.aviso("Sin conexión por ahora. Inténtalo otra vez.", "error"); });
  });
  $("btnRevisar").addEventListener("click", verificar);
  verificar();
})();
