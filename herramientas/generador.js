/* ODONTOLOGIA · página del generador de paquete por cliente · v1.1.0 */
(function () {
  "use strict";
  var P = window.PAQUETE, MIA = (window.ODONTO_CONFIG || {}).URL_SCRIPT || "";
  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function aviso(m, t) { var a = $("aviso"); a.textContent = m; a.className = "aviso ver" + (t ? " " + t : ""); clearTimeout(aviso.t); aviso.t = setTimeout(function () { a.className = "aviso"; }, 4500); }
  function fila(t, e, d) { var n = { ok: "Correcto", mal: "Falta", aviso: "Revisar", "": "Pendiente" }[e || ""]; return '<div class="estado-fila"><span>' + esc(t) + (d ? "<small>" + esc(d) + "</small>" : "") + '</span><span class="marca-estado ' + (e === "aviso" ? "revisar" : e || "") + '">' + n + "</span></div>"; }
  var pasos = ["Nombre del consultorio", "Dirección del cliente (/exec)", "No es TU dirección", "Archivos completos", "Sin rastro de tu dirección"];
  function pintar(est, det) { $("revision").innerHTML = pasos.map(function (t, i) { return fila(t, est[i], det[i]); }).join(""); }
  pintar([], []);
  $("gSinUrl").onchange = function () { $("gUrl").disabled = this.checked; };

  $("formPaquete").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var url = $("gSinUrl").checked ? "" : $("gUrl").value.trim(), nombre = $("gNombre").value.trim(), est = [], det = [];
    $("listo").classList.add("oculto");
    if (!nombre) { est[0] = "mal"; pintar(est, det); return aviso("Escribe el nombre del consultorio.", "error"); }
    est[0] = "ok";
    if (url && !P.RE_EXEC.test(url)) { est[1] = "mal"; det[1] = "Debe empezar con https://script.google.com/macros/s/ y terminar en /exec."; pintar(est, det); return aviso("Revisa la dirección del cliente.", "error"); }
    if (!url && !$("gSinUrl").checked) { est[1] = "mal"; det[1] = "Pega la dirección o marca «Todavía no la tengo»."; pintar(est, det); return aviso("Falta la dirección.", "error"); }
    est[1] = url ? "ok" : "aviso"; det[1] = url ? "" : "Va vacía: el cliente la pega en js/config.js.";
    if (url && url === MIA) { est[2] = "mal"; det[2] = "Esa es la dirección de tu propio consultorio. Usa la del cliente nuevo."; pintar(est, det); return aviso("Esa es tu propia dirección.", "error"); }
    est[2] = "ok";
    var dom = P.dominio($("gDominio").value), domTexto = $("gDominio").value.trim();
    if (domTexto && !dom) { pintar(est, det); return aviso("El dominio no es válido. Escríbelo así: odontologiaperez.com (sin https ni barras).", "error"); }
    pintar(est, det);
    var b = $("btnGenerar"); b.disabled = true; b.textContent = "Armando el paquete…";
    fetch("../paquete-archivos.json?_=" + Date.now()).then(function (r) { return r.json(); }).then(function (lista) {
      return Promise.all(lista.archivos.map(function (ruta) {
        return fetch("../" + ruta + "?_=" + Date.now()).then(function (r) { if (!r.ok) throw new Error(ruta); return r.arrayBuffer(); }).then(function (ab) { return { ruta: ruta, datos: new Uint8Array(ab) }; });
      }));
    }).then(function (arch) {
      est[3] = "ok"; det[3] = arch.length + " archivos"; pintar(est, det);
      var enc = new TextEncoder(), dec = new TextDecoder(), base = "odontologia-" + P.slug(nombre), texto = /\.(html|js|css|json|txt|md|gs)$/;
      arch.forEach(function (a) {
        if (a.ruta === "js/config.js") a.datos = enc.encode(P.cambiarConfig(dec.decode(a.datos), url));
        if (MIA && texto.test(a.ruta) && dec.decode(a.datos).indexOf(MIA) >= 0) throw new Error("Quedó tu dirección en " + a.ruta);
      });
      est[4] = "ok"; pintar(est, det);
      var nScript = "ODONTOLOGIA " + nombre.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z0-9 ]/g, "").replace(/^ODONTOLOGIA\s*/, "").trim();
      var leeme = "INSTALAR EL CONSULTORIO · " + nombre + "\r\n\r\n" +
        "1. En Google Drive: crea la carpeta ODONTOLOGIA y dentro una hoja de Google llamada «ODONTOLOGIA · " + nombre + " · Base».\r\n" +
        "2. En la hoja: Extensiones > Apps Script. Ponle de nombre «" + nScript + "» (ese nombre ya no se cambia).\r\n" +
        "3. Borra todo lo que trae (myFunction) y pega completo servidor/Codigo.gs. Guarda.\r\n" +
        "4. Implementar > Nueva implementación > Aplicación web. Ejecutar como: Yo. Quién tiene acceso: Cualquier usuario. Autoriza los permisos.\r\n" +
        (url ? "   (Este paquete ya trae la dirección: " + url + ")\r\n" : "   Copia la dirección /exec y pégala en js/config.js, entre las comillas de URL_SCRIPT.\r\n") +
        "5. Crea el repositorio y sube TODO lo que está dentro de la carpeta " + base + ", ARRASTRANDO también las carpetas css, js, img, iconos y servidor.\r\n" +
        "6. Publica (GitHub Pages: Settings > Pages > rama main).\r\n" +
        "7. Abre tusitio/instalar.html: revisa el diagnóstico, escribe el nombre del consultorio y crea el usuario dueño con su clave.\r\n" +
        "8. Debe salir todo Correcto. Luego entra a tusitio/panel.html > Configuración: WhatsApp, dirección, horario, fotos y colores.\r\n" +
        (dom ? "\r\nDOMINIO PROPIO · " + dom + "\r\n" +
          "A. El paquete ya trae el archivo CNAME con " + dom + " (súbelo junto con lo demás).\r\n" +
          "B. En GitHub: Settings > Pages > Custom domain: escribe " + dom + " y guarda. Marca «Enforce HTTPS» cuando aparezca.\r\n" +
          "C. Donde compraste el dominio (DNS): 4 registros A hacia 185.199.108.153, 185.199.109.153, 185.199.110.153 y 185.199.111.153,\r\n" +
          "   y un registro CNAME «www» hacia TUUSUARIO.github.io. Puede tardar hasta 24 horas en funcionar.\r\n" : "");
      var todos = arch.map(function (a) { return { ruta: base + "/" + a.ruta, datos: a.datos }; });
      todos.push({ ruta: base + "/LEEME-INSTALACION.txt", datos: enc.encode(leeme) });
      if (dom) todos.push({ ruta: base + "/CNAME", datos: enc.encode(dom + "\n") });
      var blob = P.zip(todos), l = document.createElement("a");
      l.href = URL.createObjectURL(blob); l.download = base + ".zip"; document.body.appendChild(l); l.click();
      setTimeout(function () { URL.revokeObjectURL(l.href); l.remove(); }, 4000);
      $("nombreZip").textContent = "Descargado: " + base + ".zip (" + todos.length + " archivos)"; $("listo").classList.remove("oculto");
      aviso("Paquete listo para " + nombre + ".", "ok");
    }).catch(function (e) {
      if (!est[3]) { est[3] = "mal"; det[3] = "No se pudo leer " + (e.message || "un archivo") + ". Abre el generador desde tu sitio publicado."; }
      else { est[4] = "mal"; det[4] = e.message; }
      pintar(est, det); aviso("No se armó el paquete.", "error");
    }).then(function () { b.disabled = false; b.textContent = "Generar paquete"; });
  });
})();
