/* ODONTOLOGIA · agendar cita (días y horas libres desde el script) · v1.1.0 */
(function () {
  "use strict";
  var O = window.ODONTO, esc = O.esc;
  var $ = function (id) { return document.getElementById(id); };
  var S = { servicio: "", fecha: "", hora: "", D: null, listo: false, pedido: 0 };
  var CORTOS = ["", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"], MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var espera = setTimeout(function () { if (!S.D || !S.D.instalado) sinAgenda(S.D || O.BASE, "No pudimos abrir la agenda en línea en este momento."); }, 9000);

  function sinAgenda(D, motivo) {
    var c = D.config, w = O.wa(c.whatsapp, c.mensaje_whatsapp);
    $("formCita").classList.add("oculto");
    $("sinAgenda").innerHTML = "<p><b>" + esc(motivo) + "</b></p>" + (w ? '<p>Escríbenos y te damos una hora:</p><a class="boton b-wa" href="' + esc(w) + '" target="_blank" rel="noopener">Agendar por WhatsApp</a>' : "<p>Comunícate con el consultorio para agendar.</p>");
    $("sinAgenda").classList.remove("oculto");
  }

  window.ODONTO_CITA = function (D, op) {
    S.D = D;
    var c = D.config;
    $("cPrivacidad").textContent = "Acepto la política de privacidad del consultorio" + (c.privacidad ? ": " + c.privacidad : ".");
    if (S.listo) return;
    if (!O.hayScript()) return sinAgenda(D, "La agenda en línea todavía no está conectada.");
    if (!D.instalado) { if (!op || !op.desdeCache) sinAgenda(D, "La agenda en línea todavía no está lista."); else cargandoDias(); return; }
    clearTimeout(espera);
    if (String(c.citas_activas || "").toLowerCase() === "no") return sinAgenda(D, "Por ahora las citas se agendan por WhatsApp.");
    $("sinAgenda").classList.add("oculto"); $("formCita").classList.remove("oculto");
    var pedido = new URLSearchParams(location.search).get("s");
    if (!S.servicio && pedido && D.servicios.some(function (s) { return s.id === pedido; })) S.servicio = pedido;
    if (S.servicio && !D.servicios.some(function (s) { return s.id === S.servicio; })) S.servicio = "";
    $("cServicio").innerHTML = '<option value="">Consulta o valoración general</option>' + D.servicios.map(function (s) {
      return '<option value="' + esc(s.id) + '"' + (s.id === S.servicio ? " selected" : "") + ">" + esc(s.nombre) + (O.precio(s.precio) ? " · desde " + O.precio(s.precio) : "") + "</option>";
    }).join("");
    dias(c);
  };
  function cargandoDias() { $("cDias").innerHTML = '<p class="vacio"><span class="cargando-mini"></span> Cargando días disponibles…</p>'; }

  function dias(c) {
    var hoy = O.hoyEn(c.zona_horaria), n = Math.max(1, Math.min(120, Number(c.cita_dias_adelante) || 30)), html = [], cerrados = String(c.dias_cerrados || "");
    for (var i = 0; i <= n; i++) {
      var f = O.sumarDias(hoy, i), ds = O.diaSemana(f), abierto = String(c["horario_" + ds] || "").trim() && cerrados.indexOf(f) < 0;
      if (!abierto) continue;
      html.push('<button type="button" class="opcion' + (f === S.fecha ? " sel" : "") + '" data-f="' + f + '">' + CORTOS[ds] + "<b>" + Number(f.slice(8)) + "</b><small>" + MES[Number(f.slice(5, 7)) - 1] + "</small></button>");
    }
    $("cDias").innerHTML = html.join("") || '<p class="vacio">No hay días de atención configurados. Escríbenos por WhatsApp.</p>';
    if (S.fecha && $("cDias").querySelector('[data-f="' + S.fecha + '"]')) horas(); else if (S.fecha) { S.fecha = ""; S.hora = ""; resumen(); }
  }
  function horas() {
    var caja = $("cHoras"), yo = ++S.pedido;
    S.hora = ""; resumen();
    caja.innerHTML = '<p class="vacio"><span class="cargando-mini"></span> Buscando horas libres…</p>';
    O.api("horas", { fecha: S.fecha, servicio_id: S.servicio }, true).then(function (r) {
      if (yo !== S.pedido) return;
      var l = (r && r.ok && r.datos) || [];
      caja.innerHTML = l.length ? l.map(function (h) { return '<button type="button" class="opcion" data-h="' + esc(h) + '">' + esc(h) + "</button>"; }).join("")
        : '<p class="vacio">No quedan horas libres este día. Prueba con otro día.</p>';
    }).catch(function () { if (yo === S.pedido) caja.innerHTML = '<p class="vacio">No pudimos cargar las horas. Revisa tu conexión y toca el día otra vez.</p>'; });
  }
  /* Agregar la cita al calendario del celular (Google Calendar o archivo .ics para iPhone/Outlook) */
  function calendario(c, serv, id) {
    var dur = Number(serv && serv.duracion_min) || Number(c.cita_minutos) || 30, ini = S.fecha.replace(/-/g, "") + "T" + S.hora.replace(":", "") + "00";
    var m = Number(S.hora.slice(0, 2)) * 60 + Number(S.hora.slice(3)) + dur, fin = S.fecha.replace(/-/g, "") + "T" + ("0" + Math.floor(m / 60)).slice(-2) + ("0" + (m % 60)).slice(-2) + "00";
    var titulo = "Cita odontológica · " + (c.consultorio || "Consultorio"), lugar = [c.direccion, c.ciudad].filter(Boolean).join(", ");
    var det = (serv ? serv.nombre : "Consulta o valoración general") + " · Código " + id, tz = c.zona_horaria || "America/Guayaquil";
    var g = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(titulo) + "&dates=" + ini + "/" + fin + "&ctz=" + encodeURIComponent(tz) + "&details=" + encodeURIComponent(det) + (lugar ? "&location=" + encodeURIComponent(lugar) : "");
    var limpia = function (t) { return String(t).replace(/[\\;,]/g, function (x) { return "\\" + x; }).replace(/\n/g, " "); };
    var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ODONTOLOGIA//Cita//ES", "BEGIN:VEVENT", "UID:" + id + "@odontologia", "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z",
      "DTSTART;TZID=" + tz + ":" + ini, "DTEND;TZID=" + tz + ":" + fin, "SUMMARY:" + limpia(titulo), "DESCRIPTION:" + limpia(det), lugar ? "LOCATION:" + limpia(lugar) : "",
      "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:" + limpia(titulo), "END:VALARM", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
    return { google: g, ics: "data:text/calendar;charset=utf-8," + encodeURIComponent(ics) };
  }
  function resumen() {
    var r = $("cResumen"), s = S.D && S.D.servicios.filter(function (x) { return x.id === S.servicio; })[0];
    if (!S.fecha || !S.hora) { r.classList.add("oculto"); return; }
    r.innerHTML = "📅 <b>" + esc(O.fechaLarga(S.fecha)) + "</b> a las <b>" + esc(S.hora) + "</b><br>🦷 " + esc(s ? s.nombre : "Consulta o valoración general");
    r.classList.remove("oculto");
  }

  $("cServicio").addEventListener("change", function () { S.servicio = this.value; if (S.fecha) horas(); });
  $("cDias").addEventListener("click", function (e) {
    var b = e.target.closest("[data-f]"); if (!b) return;
    S.fecha = b.getAttribute("data-f");
    this.querySelectorAll(".opcion").forEach(function (x) { x.classList.toggle("sel", x === b); });
    horas();
    if (window.innerWidth < 800) setTimeout(function () { $("cHoras").scrollIntoView({ behavior: "smooth", block: "center" }); }, 150);
  });
  $("cHoras").addEventListener("click", function (e) {
    var b = e.target.closest("[data-h]"); if (!b) return;
    S.hora = b.getAttribute("data-h");
    this.querySelectorAll(".opcion").forEach(function (x) { x.classList.toggle("sel", x === b); });
    resumen();
  });
  $("formCita").addEventListener("submit", function (e) {
    e.preventDefault();
    var nombre = $("cNombre").value.trim(), cel = $("cCelular").value.trim();
    var malo = !S.fecha ? "Elige el día." : !S.hora ? "Elige la hora." : nombre.length < 3 ? "Escribe tu nombre y apellido." :
      O.soloNum(cel).length < 9 ? "Revisa tu número de celular." : !$("cAcepto").checked ? "Marca la casilla de aceptación para continuar." : "";
    if (malo) return O.aviso(malo, "error");
    var b = $("cEnviar"); b.disabled = true; b.textContent = "Agendando…";
    var serv = S.D.servicios.filter(function (x) { return x.id === S.servicio; })[0];
    O.api("crearCita", { fecha: S.fecha, hora: S.hora, servicio_id: S.servicio, servicio: serv ? serv.nombre : "Consulta o valoración general",
      nombre: nombre, celular: cel, correo: $("cCorreo").value.trim(), nota: $("cNota").value.trim(), sitio_web: $("cSitio").value }).then(function (r) {
      b.disabled = false; b.textContent = "Agendar mi cita";
      if (!r || !r.ok) { O.aviso((r && r.mensaje) || "No se pudo agendar. Inténtalo otra vez.", "error"); if (r && r.ocupada) horas(); return; }
      S.listo = true;
      var c = S.D.config, txt = "Hola, soy " + nombre + ". Agendé una cita para el " + O.fechaLarga(S.fecha).toLowerCase() + " a las " + S.hora + " (" + (serv ? serv.nombre : "consulta") + "). Código: " + r.id + ".";
      var w = O.wa(c.whatsapp, txt), cal = calendario(c, serv, r.id);
      $("formCita").classList.add("oculto");
      $("listo").innerHTML = '<div class="gran">✅</div><h2 style="color:var(--oscuro);margin:6px 0">¡Solicitud enviada!</h2><p>' + esc(c.cita_texto_confirmada || "") + '</p><div class="resumen-cita">📅 <b>' + esc(O.fechaLarga(S.fecha)) + "</b> a las <b>" + esc(S.hora) +
        "</b><br>🦷 " + esc(serv ? serv.nombre : "Consulta o valoración general") + "<br>Código: <b>" + esc(r.id) + '</b></div><div class="botones" style="justify-content:center">' +
        (w ? '<a class="boton b-wa" href="' + esc(w) + '" target="_blank" rel="noopener">Avisar por WhatsApp</a>' : "") + '<a class="boton b-claro" href="index.html">Volver al inicio</a></div>' +
        '<p style="margin-top:14px"><b>📅 Guárdala en tu calendario:</b></p><div class="botones" style="justify-content:center"><a class="boton b-claro" id="calGoogle" href="' + esc(cal.google) + '" target="_blank" rel="noopener">Google Calendar</a><a class="boton b-claro" id="calIcs" href="' + esc(cal.ics) + '" download="cita-' + esc(r.id) + '.ics">iPhone / Outlook</a></div>';
      $("listo").classList.remove("oculto"); window.scrollTo({ top: 0, behavior: "smooth" });
    }).catch(function () { b.disabled = false; b.textContent = "Agendar mi cita"; O.aviso("Sin conexión por ahora. Inténtalo otra vez.", "error"); });
  });
})();
