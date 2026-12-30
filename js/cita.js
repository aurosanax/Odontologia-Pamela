/* ODONTOLOGIA · agendar cita · v1.4.0 «Agenda fácil»
   · Calendario táctil (se desliza con el dedo): días libres, con pocas horas y llenos de un vistazo.
   · Todos los días y horas llegan en UNA llamada (accion=disponibilidad): tocar un día es instantáneo.
   · «Lo más pronto», horas de mañana y de tarde, datos recordados en el celular.
   · «Mi cita»: con código + celular el paciente ve, cambia o cancela su cita.
   · Con un script viejo (sin «disponibilidad») sigue funcionando como antes: pide las horas del día al tocarlo. */
(function () {
  "use strict";
  var O = window.ODONTO, esc = O.esc;
  var $ = function (id) { return document.getElementById(id); };
  var S = { servicio: "", fecha: "", hora: "", D: null, listo: false, pedido: 0, modo: "", disp: null, hoy: "", limite: "", mes: "", cargando: false, cambio: null };
  var CORTOS = ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  var CLAVE = (O.CFG.URL_SCRIPT || "base").slice(-24), K_PAC = "odonto_paciente_v1", K_ULT = "odonto_ultima_cita_" + CLAVE;
  var espera = setTimeout(function () { if (!S.D || !S.D.instalado) sinAgenda(S.D || O.BASE, "No pudimos abrir la agenda en línea en este momento."); }, 9000);

  function sinAgenda(D, motivo) {
    var c = D.config, w = O.wa(c.whatsapp, c.mensaje_whatsapp);
    $("formCita").classList.add("oculto"); $("miCitaEnlace").classList.add("oculto");
    $("sinAgenda").innerHTML = "<p><b>" + esc(motivo) + "</b></p>" + (w ? '<p>Escríbenos y te damos una hora:</p><a class="boton b-wa" href="' + esc(w) + '" target="_blank" rel="noopener">Agendar por WhatsApp</a>' : "<p>Comunícate con el consultorio para agendar.</p>");
    $("sinAgenda").classList.remove("oculto");
  }
  function servicioSel() { return S.D && S.D.servicios.filter(function (x) { return x.id === S.servicio; })[0]; }
  function nombreServicio() { var s = servicioSel(); return s ? s.nombre : "Consulta o valoración general"; }

  window.ODONTO_CITA = function (D, op) {
    S.D = D;
    var c = D.config;
    if (S.listo) return;
    if (!O.hayScript()) return sinAgenda(D, "La agenda en línea todavía no está conectada.");
    if (!D.instalado) { if (!op || !op.desdeCache) sinAgenda(D, "La agenda en línea todavía no está lista."); else cargandoDias(); return; }
    clearTimeout(espera);
    if (String(c.citas_activas || "").toLowerCase() === "no") return sinAgenda(D, "Por ahora las citas se agendan por WhatsApp.");
    $("sinAgenda").classList.add("oculto"); $("formCita").classList.remove("oculto"); $("miCitaEnlace").classList.remove("oculto");
    var q = new URLSearchParams(location.search), pedido = q.get("s");
    if (!S.servicio && pedido && D.servicios.some(function (s) { return s.id === pedido; })) S.servicio = pedido;
    if (S.servicio && !D.servicios.some(function (s) { return s.id === S.servicio; })) S.servicio = "";
    $("cServicio").innerHTML = '<option value="">Consulta o valoración general</option>' + D.servicios.map(function (s) {
      return '<option value="' + esc(s.id) + '"' + (s.id === S.servicio ? " selected" : "") + ">" + esc(s.nombre) + (/^s[ií]$/i.test(String(D.config.mostrar_precios || "").trim()) && O.precio(s.precio) ? " · desde " + O.precio(s.precio) : "") + "</option>";
    }).join("");
    if (!S.recordados) { S.recordados = true; recordarDatos(); }
    if (!S.modo && !S.cargando) cargarDisponibilidad();
    else if (S.modo === "dia") pintar();
    if (!S.miAbierto && q.has("mi")) { S.miAbierto = true; abrirMiCita(q.get("mi")); }
  };

  /* ---------- disponibilidad (una sola llamada) ---------- */
  function cargandoDias() { $("cDias").innerHTML = '<p class="vacio" style="grid-column:1/-1"><span class="cargando-mini"></span> Cargando días disponibles…</p>'; }
  function cargarDisponibilidad() {
    var yo = ++S.pedido, c = S.D.config;
    S.cargando = true; cargandoDias(); $("cPronto").classList.add("oculto");
    O.api("disponibilidad", { servicio_id: S.servicio }, true).then(function (r) {
      if (yo !== S.pedido) return;
      S.cargando = false;
      if (r && r.ok && r.dias && r.hoy) {
        if (r.activas === false) return sinAgenda(S.D, "Por ahora las citas se agendan por WhatsApp.");
        S.modo = "rapido"; S.disp = r.dias; S.hoy = r.hoy; S.confirmarSolas = !!r.confirmar_solas;
        var ks = Object.keys(r.dias).sort(); S.limite = ks[ks.length - 1] || r.hoy;
      } else modoDia(c);
      if (S.fecha && !elegible(S.fecha)) { S.fecha = ""; S.hora = ""; }
      if (S.fecha && S.hora && S.modo === "rapido" && S.disp[S.fecha].indexOf(S.hora) < 0) S.hora = "";
      if (!S.mes) { var p = pronto(); S.mes = (S.fecha || (p ? p.f : S.hoy)).slice(0, 7); }
      pintar();
    }).catch(function () { if (yo !== S.pedido) return; S.cargando = false; modoDia(c); if (!S.mes) S.mes = S.hoy.slice(0, 7); pintar(); });
  }
  /* Script viejo: los días salen del horario y las horas se piden al tocar el día (como en 1.3.0). */
  function modoDia(c) {
    S.modo = "dia"; S.disp = null; S.hoy = O.hoyEn(c.zona_horaria);
    S.limite = O.sumarDias(S.hoy, Math.max(1, Math.min(120, Number(c.cita_dias_adelante) || 30)));
  }
  function abiertoDia(f) {
    var c = S.D.config;
    return !!String(c["horario_" + O.diaSemana(f)] || "").trim() && String(c.dias_cerrados || "").indexOf(f) < 0;
  }
  function estadoDia(f) {
    if (f < S.hoy || f > S.limite) return "fuera";
    if (S.modo === "rapido") { var h = S.disp[f]; if (!h) return "cerrado"; return !h.length ? "lleno" : h.length <= 3 ? "pocas" : "libre"; }
    return abiertoDia(f) ? "abierto" : "cerrado";
  }
  function elegible(f) { var e = estadoDia(f); return e === "libre" || e === "pocas" || e === "abierto"; }
  function pronto() {
    if (S.modo !== "rapido") return null;
    var ks = Object.keys(S.disp).sort();
    for (var i = 0; i < ks.length; i++) if (S.disp[ks[i]].length) return { f: ks[i], h: S.disp[ks[i]][0] };
    return null;
  }

  /* ---------- pintar calendario ---------- */
  function sumarMes(m, n) { var a = Number(m.slice(0, 4)), b = Number(m.slice(5, 7)) - 1 + n; a += Math.floor(b / 12); b = ((b % 12) + 12) % 12; return a + "-" + ("0" + (b + 1)).slice(-2); }
  function pintar() {
    if (!S.modo) return;
    var p = pronto();
    if (p && !S.cambio) {
      $("cPronto").innerHTML = '<span class="pronto-ico" aria-hidden="true">⚡</span><div><small>Lo más pronto</small><b>' + esc(O.fechaLarga(p.f)) + " · " + esc(p.h) + '</b></div><button type="button" class="boton b-cita" id="cProntoBtn">Elegir</button>';
      $("cPronto").classList.remove("oculto");
    } else $("cPronto").classList.add("oculto");
    var m = S.mes, ini = m + "-01", off = O.diaSemana(ini) - 1, total = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
    $("cMes").textContent = MESES[+m.slice(5, 7) - 1] + " " + m.slice(0, 4);
    $("cMesAnt").disabled = m <= S.hoy.slice(0, 7);
    $("cMesSig").disabled = m >= S.limite.slice(0, 7);
    var html = CORTOS.map(function (d) { return '<span class="ds">' + d + "</span>"; }).join("");
    for (var k = 0; k < off; k++) html += "<span></span>";
    for (var d = 1; d <= total; d++) {
      var f = m + "-" + ("0" + d).slice(-2), e = estadoDia(f), ok = elegible(f);
      var titulo = { libre: "libre", pocas: "quedan pocas horas", lleno: "lleno", cerrado: "sin atención", fuera: "", abierto: "abierto" }[e];
      html += '<button type="button" class="opcion dia ' + e + (f === S.fecha ? " sel" : "") + (f === S.hoy ? " hoy" : "") + '" data-f="' + f + '"' + (ok ? "" : " disabled") +
        ' aria-label="' + esc(O.fechaLarga(f) + (titulo ? ", " + titulo : "")) + '"><b>' + d + "</b><i></i></button>";
    }
    $("cDias").innerHTML = html;
    $("cLeyenda").classList.toggle("oculto", S.modo !== "rapido");
    if (S.fecha) horas(); else $("cHoras").innerHTML = '<p class="vacio">Toca un día para ver sus horas libres.</p>';
    resumen();
  }
  function horas() {
    var caja = $("cHoras");
    if (S.modo === "rapido") return pintarHoras(S.disp[S.fecha] || []);
    var yo = ++S.pedido;
    caja.innerHTML = '<p class="vacio"><span class="cargando-mini"></span> Buscando horas libres…</p>';
    O.api("horas", { fecha: S.fecha, servicio_id: S.servicio }, true).then(function (r) {
      if (yo === S.pedido) pintarHoras((r && r.ok && r.datos) || []);
    }).catch(function () { if (yo === S.pedido) caja.innerHTML = '<p class="vacio">No pudimos cargar las horas. Revisa tu conexión y toca el día otra vez.</p>'; });
  }
  function pintarHoras(l) {
    if (S.hora && l.indexOf(S.hora) < 0) S.hora = "";
    var b = function (x) { return x.map(function (h) { return '<button type="button" class="opcion hora' + (h === S.hora ? " sel" : "") + '" data-h="' + esc(h) + '">' + esc(h) + "</button>"; }).join(""); };
    var man = l.filter(function (h) { return h < "12:00"; }), tar = l.filter(function (h) { return h >= "12:00"; });
    $("cHoras").innerHTML = '<p class="dia-elegido">' + esc(O.fechaLarga(S.fecha)) + "</p>" + (!l.length ? '<p class="vacio">No quedan horas libres este día. Prueba con otro día.</p>' :
      (man.length ? '<div class="horas-grupo"><h3>☀️ Mañana</h3><div class="horas">' + b(man) + "</div></div>" : "") +
      (tar.length ? '<div class="horas-grupo"><h3>🌙 Tarde</h3><div class="horas">' + b(tar) + "</div></div>" : ""));
    resumen();
  }
  function resumen() {
    var r = $("cResumen");
    if (!S.fecha || !S.hora) { r.classList.add("oculto"); return; }
    r.innerHTML = "📅 <b>" + esc(O.fechaLarga(S.fecha)) + "</b> a las <b>" + esc(S.hora) + "</b><br>🦷 " + esc(S.cambio ? S.cambio.cita.servicio : nombreServicio());
    r.classList.remove("oculto");
  }
  function irA(id) { if (window.innerWidth < 800) setTimeout(function () { var x = $(id); if (x) x.scrollIntoView({ behavior: "smooth", block: "center" }); }, 120); }
  function moverMes(n) {
    var m = sumarMes(S.mes, n);
    if (m < S.hoy.slice(0, 7) || m > S.limite.slice(0, 7)) return;
    S.mes = m; pintar();
  }

  /* ---------- eventos del calendario ---------- */
  $("cServicio").addEventListener("change", function () { S.servicio = this.value; if (S.modo === "rapido") cargarDisponibilidad(); else if (S.fecha) horas(); });
  $("cMesAnt").addEventListener("click", function () { moverMes(-1); });
  $("cMesSig").addEventListener("click", function () { moverMes(1); });
  (function () { // deslizar con el dedo para cambiar de mes
    var x0 = null, y0 = null, z = $("cDias");
    z.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    z.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) moverMes(dx < 0 ? 1 : -1);
    }, { passive: true });
  })();
  $("cDias").addEventListener("click", function (e) {
    var b = e.target.closest("[data-f]"); if (!b || b.disabled) return;
    S.fecha = b.getAttribute("data-f"); S.hora = "";
    this.querySelectorAll(".dia").forEach(function (x) { x.classList.toggle("sel", x === b); });
    horas(); irA("cHoras");
  });
  $("cHoras").addEventListener("click", function (e) {
    var b = e.target.closest("[data-h]"); if (!b) return;
    S.hora = b.getAttribute("data-h");
    this.querySelectorAll(".hora").forEach(function (x) { x.classList.toggle("sel", x === b); });
    resumen(); irA(S.cambio ? "cEnviar" : "pDatos");
  });
  $("cPronto").addEventListener("click", function (e) {
    if (!e.target.closest("#cProntoBtn")) return;
    var p = pronto(); if (!p) return;
    S.fecha = p.f; S.hora = p.h; S.mes = p.f.slice(0, 7); pintar(); irA("pDatos");
  });

  /* ---------- datos recordados en el celular ---------- */
  function recordarDatos() {
    var d = O.leerLocal(K_PAC); if (!d) return;
    $("cRecordar").checked = true; // 1.4.2: viene sin marcar; solo se marca si el paciente ya lo eligió antes
    if (d.nombre && !$("cNombre").value) $("cNombre").value = d.nombre;
    if (d.celular && !$("cCelular").value) $("cCelular").value = d.celular;
    if (d.correo && !$("cCorreo").value) $("cCorreo").value = d.correo;
  }
  function guardarDatos(nombre, cel, correo) {
    if ($("cRecordar").checked) O.guardarLocal(K_PAC, { nombre: nombre, celular: cel, correo: correo });
    else { try { localStorage.removeItem(K_PAC); } catch (e) {} }
  }

  /* ---------- calendario del celular (Google o .ics) ---------- */
  function calendario(c, servNombre, dur, id) {
    dur = Number(dur) || Number(c.cita_minutos) || 30;
    var ini = S.fecha.replace(/-/g, "") + "T" + S.hora.replace(":", "") + "00";
    var m = Number(S.hora.slice(0, 2)) * 60 + Number(S.hora.slice(3)) + dur, fin = S.fecha.replace(/-/g, "") + "T" + ("0" + Math.floor(m / 60)).slice(-2) + ("0" + (m % 60)).slice(-2) + "00";
    var titulo = "Cita odontológica · " + (c.consultorio || "Consultorio"), lugar = [c.direccion, c.ciudad].filter(Boolean).join(", ");
    var det = servNombre + " · Código " + id, tz = c.zona_horaria || "America/Guayaquil";
    var g = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(titulo) + "&dates=" + ini + "/" + fin + "&ctz=" + encodeURIComponent(tz) + "&details=" + encodeURIComponent(det) + (lugar ? "&location=" + encodeURIComponent(lugar) : "");
    var limpia = function (t) { return String(t).replace(/[\\;,]/g, function (x) { return "\\" + x; }).replace(/\n/g, " "); };
    var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ODONTOLOGIA//Cita//ES", "BEGIN:VEVENT", "UID:" + id + "@odontologia", "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z",
      "DTSTART;TZID=" + tz + ":" + ini, "DTEND;TZID=" + tz + ":" + fin, "SUMMARY:" + limpia(titulo), "DESCRIPTION:" + limpia(det), lugar ? "LOCATION:" + limpia(lugar) : "",
      "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:" + limpia(titulo), "END:VALARM", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
    return { google: g, ics: "data:text/calendar;charset=utf-8," + encodeURIComponent(ics) };
  }
  function pantallaLista(titulo, texto, id, servNombre, dur, waTexto) {
    var c = S.D.config, w = O.wa(c.whatsapp, waTexto), cal = calendario(c, servNombre, dur, id);
    S.listo = true;
    $("formCita").classList.add("oculto"); $("miCita").classList.add("oculto"); $("miCitaEnlace").classList.add("oculto");
    $("listo").innerHTML = '<div class="gran">✅</div><h2 style="color:var(--oscuro);margin:6px 0">' + esc(titulo) + "</h2>" + (texto ? "<p>" + esc(texto) + "</p>" : "") +
      '<div class="resumen-cita">📅 <b>' + esc(O.fechaLarga(S.fecha)) + "</b> a las <b>" + esc(S.hora) + "</b><br>🦷 " + esc(servNombre) + "<br>Código: <b>" + esc(id) + "</b></div>" +
      '<div class="botones" style="justify-content:center">' + (w ? '<a class="boton b-wa" href="' + esc(w) + '" target="_blank" rel="noopener">Avisar por WhatsApp</a>' : "") + '<a class="boton b-claro" href="index.html">Volver al inicio</a></div>' +
      '<p style="margin-top:14px"><b>📅 Guárdala en tu calendario:</b></p><div class="botones" style="justify-content:center"><a class="boton b-claro" id="calGoogle" href="' + esc(cal.google) + '" target="_blank" rel="noopener">Google Calendar</a><a class="boton b-claro" id="calIcs" href="' + esc(cal.ics) + '" download="cita-' + esc(id) + '.ics">iPhone / Outlook</a></div>' +
      (S.modo === "rapido" ? '<p class="vacio" style="margin-top:14px">¿Necesitas cambiarla? Usa <a href="cita.html?mi=' + esc(id) + '" id="irMiCita">Mi cita</a> con tu código y tu celular.</p>' : "");
    $("listo").classList.remove("oculto"); window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- enviar (agendar o cambiar) ---------- */
  $("formCita").addEventListener("submit", function (e) {
    e.preventDefault();
    if (S.cambio) return enviarCambio();
    var nombre = $("cNombre").value.trim(), cel = $("cCelular").value.trim(), correo = $("cCorreo").value.trim();
    var malo = !S.fecha ? "Elige el día en el calendario." : !S.hora ? "Elige la hora." : nombre.length < 3 ? "Escribe tu nombre y apellido." :
      O.soloNum(cel).length < 9 ? "Revisa tu número de celular." : !$("cAcepto").checked ? "Marca la casilla de aceptación para continuar." : "";
    if (malo) return O.aviso(malo, "error");
    var b = $("cEnviar"); b.disabled = true; b.textContent = "Agendando…";
    var serv = servicioSel();
    O.api("crearCita", { fecha: S.fecha, hora: S.hora, servicio_id: S.servicio, servicio: nombreServicio(),
      nombre: nombre, celular: cel, correo: correo, nota: $("cNota").value.trim(), sitio_web: $("cSitio").value,
      acepto: $("cAcepto").checked, privacidad_version: O.PRIVACIDAD_VERSION }).then(function (r) {
      b.disabled = false; b.textContent = "Agendar mi cita";
      if (!r || !r.ok) { O.aviso((r && r.mensaje) || "No se pudo agendar. Inténtalo otra vez.", "error"); if (r && r.ocupada) refrescar(); return; }
      guardarDatos(nombre, cel, correo);
      O.guardarLocal(K_ULT, { id: r.id });
      var c = S.D.config, conf = r.estado === "Confirmada";
      var txt = "Hola, soy " + nombre + ". Agendé una cita para el " + O.fechaLarga(S.fecha).toLowerCase() + " a las " + S.hora + " (" + nombreServicio().toLowerCase() + "). Código: " + r.id + ".";
      pantallaLista(conf ? "¡Cita confirmada!" : "¡Solicitud enviada!", conf ? "Te esperamos. Llega 10 minutos antes." : (c.cita_texto_confirmada || ""), r.id, nombreServicio(), serv && serv.duracion_min, txt);
    }).catch(function () { b.disabled = false; b.textContent = "Agendar mi cita"; O.aviso("Sin conexión por ahora. Inténtalo otra vez.", "error"); });
  });
  function refrescar() { if (S.modo === "rapido") cargarDisponibilidad(); else if (S.fecha) horas(); }

  /* ======================= «Mi cita» ======================= */
  function abrirMiCita(codigo) {
    var u = O.leerLocal(K_ULT), p = O.leerLocal(K_PAC);
    var cod = String(codigo && codigo !== "1" ? codigo : (u && u.id) || "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
    if (cod && !$("mcCodigo").value) $("mcCodigo").value = cod;
    if (p && p.celular && !$("mcCelular").value) $("mcCelular").value = p.celular;
    $("miCita").classList.remove("oculto"); $("formCita").classList.add("oculto"); $("miCitaEnlace").classList.add("oculto");
    $("mcRes").innerHTML = "";
    if ($("mcCodigo").value && $("mcCelular").value) buscarMiCita(); else setTimeout(function () { $("mcCodigo").focus(); }, 60);
  }
  function cerrarMiCita() {
    $("miCita").classList.add("oculto"); $("formCita").classList.remove("oculto"); $("miCitaEnlace").classList.remove("oculto");
    try { var q = new URLSearchParams(location.search); if (q.has("mi")) { q.delete("mi"); history.replaceState(null, "", location.pathname + (String(q) ? "?" + q : "")); } } catch (e) {}
  }
  $("abrirMiCita").addEventListener("click", function (e) { e.preventDefault(); abrirMiCita(""); });
  $("mcCerrar").addEventListener("click", cerrarMiCita);
  $("mcBuscar").addEventListener("click", buscarMiCita);
  $("mcCelular").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); buscarMiCita(); } });
  function datosMi() { return { id: $("mcCodigo").value.trim().toUpperCase(), celular: $("mcCelular").value.trim() }; }
  function noDisponible(r) { return r && r.sesion === false; } // script viejo: no conoce «Mi cita»
  function waConsultorio(texto) { return O.wa(S.D.config.whatsapp, texto); }
  function buscarMiCita() {
    var d = datosMi();
    if (!/^C-\d{6}-[A-Z0-9]{5}$/.test(d.id)) return O.aviso("Revisa el código de tu cita (ej. C-261215-7K2PQ).", "error");
    if (O.soloNum(d.celular).length < 9) return O.aviso("Revisa tu número de celular.", "error");
    var b = $("mcBuscar"); b.disabled = true;
    $("mcRes").innerHTML = '<p class="vacio"><span class="cargando-mini"></span> Buscando tu cita…</p>';
    O.api("miCita", d).then(function (r) {
      b.disabled = false;
      if (noDisponible(r)) { var w0 = waConsultorio("Hola, quiero revisar mi cita " + d.id + "."); $("mcRes").innerHTML = '<p class="vacio">Esta opción todavía no está disponible en este consultorio.</p>' + (w0 ? '<a class="boton b-wa" href="' + esc(w0) + '" target="_blank" rel="noopener">Escribir por WhatsApp</a>' : ""); return; }
      if (!r || !r.ok) { $("mcRes").innerHTML = '<p class="vacio" style="color:#b3261e">' + esc((r && r.mensaje) || "No encontramos tu cita.") + "</p>"; return; }
      pintarMiCita(r.cita, d);
    }).catch(function () { b.disabled = false; $("mcRes").innerHTML = '<p class="vacio">Sin conexión por ahora. Inténtalo otra vez.</p>'; });
  }
  var ESTADO_CLASE = { Pendiente: "est-pend", Confirmada: "est-conf", Cancelada: "est-canc", Atendida: "est-aten", "No asistió": "est-canc" };
  function pintarMiCita(ci, d) {
    var w = waConsultorio("Hola, soy " + ci.nombre + ". Escribo por mi cita " + ci.id + " del " + O.fechaLarga(ci.fecha).toLowerCase() + " a las " + ci.hora + ".");
    $("mcRes").innerHTML = '<div class="resumen-cita mc-cita"><span class="estado-cita ' + (ESTADO_CLASE[ci.estado] || "") + '">' + esc(ci.estado === "Pendiente" ? "Por confirmar" : ci.estado) + "</span><br>📅 <b>" +
      esc(O.fechaLarga(ci.fecha)) + "</b> a las <b>" + esc(ci.hora) + "</b><br>🦷 " + esc(ci.servicio) + "<br>Código: <b>" + esc(ci.id) + "</b></div>" +
      (ci.puede_cambiar ? '<div class="botones"><button type="button" class="boton b-cita" id="mcCambiar">📅 Cambiar día u hora</button><button type="button" class="boton b-claro" id="mcCancelar">Cancelar cita</button></div><div id="mcConfirmar"></div>' :
        '<p class="vacio">' + (ci.estado === "Cancelada" ? "Esta cita está cancelada." : "Esta cita ya no se puede cambiar desde aquí.") + "</p>" + (w ? '<a class="boton b-wa" href="' + esc(w) + '" target="_blank" rel="noopener">Escribir por WhatsApp</a>' : ""));
    if (!ci.puede_cambiar) return;
    $("mcCambiar").onclick = function () { empezarCambio(ci, d); };
    $("mcCancelar").onclick = function () {
      $("mcConfirmar").innerHTML = '<div class="caja" style="margin-top:12px"><p><b>¿Cancelar tu cita del ' + esc(O.fechaLarga(ci.fecha).toLowerCase()) + " a las " + esc(ci.hora) + '?</b></p><div class="campo"><label for="mcMotivo">Motivo (opcional)</label><input id="mcMotivo" maxlength="150"></div>' +
        '<div class="botones" style="margin-top:12px"><button type="button" class="boton b-cita" id="mcSiCancelar">Sí, cancelar</button><button type="button" class="boton b-claro" id="mcNoCancelar">No</button></div></div>';
      $("mcNoCancelar").onclick = function () { $("mcConfirmar").innerHTML = ""; };
      $("mcSiCancelar").onclick = function () {
        var b = this; b.disabled = true; b.textContent = "Cancelando…";
        O.api("cancelarMiCita", Object.assign({ motivo: $("mcMotivo").value.trim() }, d)).then(function (r) {
          if (!r || !r.ok) { b.disabled = false; b.textContent = "Sí, cancelar"; return O.aviso((r && r.mensaje) || "No se pudo cancelar.", "error"); }
          var w2 = waConsultorio("Hola, soy " + r.cita.nombre + ". Cancelé mi cita " + r.cita.id + " del " + O.fechaLarga(r.cita.fecha).toLowerCase() + " a las " + r.cita.hora + ".");
          $("mcRes").innerHTML = '<div class="resumen-cita"><b>Tu cita quedó cancelada.</b> La hora ya está libre para otro paciente.</div><div class="botones">' +
            (w2 ? '<a class="boton b-wa" href="' + esc(w2) + '" target="_blank" rel="noopener">Avisar al consultorio</a>' : "") + '<a class="boton b-claro" href="cita.html">Agendar otra cita</a></div>';
          if (S.modo === "rapido") cargarDisponibilidad();
        }).catch(function () { b.disabled = false; b.textContent = "Sí, cancelar"; O.aviso("Sin conexión por ahora. Inténtalo otra vez.", "error"); });
      };
    };
  }
  function empezarCambio(ci, d) {
    S.cambio = { cita: ci, d: d }; S.fecha = ""; S.hora = "";
    S.servicio = ci.servicio_id && S.D.servicios.some(function (s) { return s.id === ci.servicio_id; }) ? ci.servicio_id : "";
    $("cServicio").value = S.servicio;
    $("cCambio").innerHTML = "<b>Cambiando tu cita " + esc(ci.id) + "</b><br>Ahora: " + esc(O.fechaLarga(ci.fecha)) + " a las " + esc(ci.hora) + ' · <a href="#" id="cCambioSalir">no cambiar</a>';
    $("cCambio").classList.remove("oculto"); $("pServicio").classList.add("oculto");
    ["cDatos", "cRecordarFila", "cAceptoFila", "cMenor"].forEach(function (x) { $(x).classList.add("oculto"); });
    $("pDatos").querySelector("h2").innerHTML = "<i>3</i> Confirma el cambio";
    $("cEnviar").textContent = "Cambiar mi cita";
    $("miCita").classList.add("oculto"); $("formCita").classList.remove("oculto");
    $("cCambioSalir").onclick = function (e) { e.preventDefault(); salirCambio(); };
    S.mes = ""; cargarDisponibilidad(); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function salirCambio() {
    S.cambio = null; S.fecha = ""; S.hora = "";
    $("cCambio").classList.add("oculto"); $("pServicio").classList.remove("oculto");
    ["cDatos", "cRecordarFila", "cAceptoFila", "cMenor"].forEach(function (x) { $(x).classList.remove("oculto"); });
    $("pDatos").querySelector("h2").innerHTML = "<i>3</i> Tus datos";
    $("cEnviar").textContent = "Agendar mi cita"; $("miCitaEnlace").classList.remove("oculto");
    pintar();
  }
  function enviarCambio() {
    if (!S.fecha) return O.aviso("Elige el nuevo día en el calendario.", "error");
    if (!S.hora) return O.aviso("Elige la nueva hora.", "error");
    var b = $("cEnviar"), ci = S.cambio.cita; b.disabled = true; b.textContent = "Cambiando…";
    O.api("cambiarMiCita", Object.assign({ fecha: S.fecha, hora: S.hora }, S.cambio.d)).then(function (r) {
      b.disabled = false; b.textContent = "Cambiar mi cita";
      if (!r || !r.ok) { O.aviso((r && r.mensaje) || "No se pudo cambiar. Inténtalo otra vez.", "error"); if (r && r.ocupada) refrescar(); return; }
      var conf = r.cita.estado === "Confirmada", s = S.D.servicios.filter(function (x) { return x.id === r.cita.servicio_id; })[0];
      var txt = "Hola, soy " + r.cita.nombre + ". Cambié mi cita " + r.cita.id + " del " + O.fechaLarga(ci.fecha).toLowerCase() + " " + ci.hora + " al " + O.fechaLarga(S.fecha).toLowerCase() + " a las " + S.hora + ".";
      pantallaLista(conf ? "¡Cita cambiada y confirmada!" : "¡Cambio enviado!", conf ? "Te esperamos en la nueva fecha." : "El consultorio te confirmará la nueva hora.", r.cita.id, r.cita.servicio, s && s.duracion_min, txt);
    }).catch(function () { b.disabled = false; b.textContent = "Cambiar mi cita"; O.aviso("Sin conexión por ahora. Inténtalo otra vez.", "error"); });
  }
})();
