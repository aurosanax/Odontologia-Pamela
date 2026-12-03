/* ODONTOLOGIA · páginas del paciente (inicio y servicios) · v1.0.0
   Todo sale de la configuración del panel. Lo que está vacío no se muestra. */
(function () {
  "use strict";
  var O = window.ODONTO, esc = O.esc, url = O.url;
  var $ = function (id) { return document.getElementById(id); };
  var PAGINA = document.body.getAttribute("data-pagina") || "inicio";

  function foto(desk, movil, alt, cls) {
    var d = url(desk), m = url(movil);
    if (!d && !m) return "";
    return "<picture>" + (m && d ? '<source media="(max-width:640px)" srcset="' + esc(m) + '">' : "") +
      '<img src="' + esc(d || m) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async"' + (cls ? ' class="' + cls + '"' : "") + "></picture>";
  }
  function parrafos(t) { return String(t || "").split(/\n+/).filter(function (x) { return x.trim(); }).map(function (x) { return "<p>" + esc(x) + "</p>"; }).join(""); }
  function bgUrl(u) { // dirección completa: dentro de una variable CSS, «img/…» se buscaría en css/img/
    if (!u) return "none";
    try { u = new URL(u, location.href).href; } catch (e) {}
    return 'url("' + u.replace(/["\\\n]/g, "") + '")';
  }
  function ver(el, si) { if (el) el.classList.toggle("oculto", !si); }

  function comunes(D) {
    var c = D.config, waLink = O.wa(c.whatsapp, c.mensaje_whatsapp);
    O.tema(c);
    document.title = ({ servicios: "Servicios · ", cita: "Agendar cita · " }[PAGINA] || "") + (c.consultorio || "Consultorio odontológico") + (c.ciudad ? " | " + c.ciudad.split(",")[0] : "");
    var md = document.querySelector('meta[name="description"]'); if (md) md.content = (c.consultorio || "") + ": " + String(c.portada_texto || "").slice(0, 150);
    $("avisoGeneral").textContent = c.aviso_general || ""; ver($("avisoGeneral"), !!c.aviso_general);
    var logo = url(c.logo);
    $("cabecera").innerHTML = '<a href="index.html">' + (logo ? '<img src="' + esc(logo) + '" alt="Logo de ' + esc(c.consultorio) + '">' : '<b style="font-size:1.5rem;color:var(--oscuro)">' + esc(c.consultorio) + "</b>") + "</a>";
    var hayPromos = D.promociones.length > 0, hayRes = D.resenas.length > 0, ini = PAGINA === "inicio" ? "" : "index.html";
    $("menu").innerHTML = [
      ['<a href="' + (ini || "#inicio") + '">INICIO</a>', true],
      ['<a href="' + ini + '#nosotros">NOSOTROS</a>', true],
      ['<a href="servicios.html"' + (PAGINA === "servicios" ? ' class="activo"' : "") + ">SERVICIOS</a>", true],
      ['<a href="servicios.html#promociones">PROMOCIONES</a>', hayPromos],
      ['<a href="' + ini + '#secResenas">RESEÑAS</a>', hayRes && PAGINA === "inicio"],
      ['<a href="' + ini + '#contacto">CONTACTO</a>', true],
      ['<a class="cta" href="cita.html">AGENDAR CITA</a>', citasEnLinea(c)]
    ].filter(function (x) { return x[1]; }).map(function (x) { return x[0]; }).join("");
    var redes = [["mapa_enlace", "ubicacion", "Ubicación"], ["instagram", "instagram", "Instagram"], ["facebook", "facebook", "Facebook"], ["tiktok", "tiktok", "TikTok"], ["youtube", "", "YouTube"]]
      .filter(function (r) { return url(c[r[0]]); })
      .map(function (r) { return '<a href="' + esc(url(c[r[0]])) + '" target="_blank" rel="noopener" aria-label="' + r[2] + '">' + (r[1] ? '<img src="img/' + r[1] + '.webp" alt="' + r[2] + '">' : '<span style="font-size:2rem">▶</span>') + "</a>"; });
    $("redes").innerHTML = redes.join(""); ver($("redes"), redes.length > 0);

    // Contacto, horario, mapa y pie
    var hor = O.horario(c);
    var pie = [];
    pie.push('<div><span class="ico">📍</span><b>' + esc(c.direccion || c.ciudad || "") + "</b>" + (c.direccion && c.ciudad ? esc(c.ciudad) + "<br>" : "") + "Atención con cita previa</div>");
    if (waLink || c.telefono) pie.push('<div><span class="ico">💬</span><b>' + esc(c.telefono || ("+" + O.soloNum(c.whatsapp))) + "</b>" + (waLink ? '<a href="' + esc(waLink) + '" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>' : "") + "</div>");
    if (hor.length) pie.push('<div><span class="ico">🕘</span><b>Horario de atención</b>' + hor.map(function (h) { return esc(h.dias) + ": " + esc(h.horas); }).join("<br>") + "</div>");
    $("pieContacto").innerHTML = '<div class="in">' + pie.join("") + "</div>";
    var emb = /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed\?/i.test(c.mapa_embed || "") ? c.mapa_embed : "";
    $("mapa").innerHTML = emb ? '<iframe src="' + esc(emb) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa del consultorio" allowfullscreen></iframe>' : "";
    ver($("mapa"), !!emb);
    $("mapaBoton").innerHTML = url(c.mapa_enlace) ? '<a class="boton b-cita" href="' + esc(url(c.mapa_enlace)) + '" target="_blank" rel="noopener">📍 Cómo llegar con GPS</a>' : "";
    ver($("mapaBoton"), !!url(c.mapa_enlace));
    $("legal").innerHTML = (c.aviso_legal ? "<h4>Aviso legal</h4><p>" + esc(c.aviso_legal) + "</p>" : "") +
      (c.privacidad ? "<h4>Privacidad</h4><p>" + esc(c.privacidad) + "</p>" : "") +
      "<p>&copy; " + new Date().getFullYear() + " " + esc(c.consultorio) + ". Todos los derechos reservados.</p>";
    $("fWa").href = waLink || "#"; ver($("fWa"), !!waLink);
    ver($("fCita"), citasEnLinea(c));
  }
  function citasEnLinea(c) { return O.hayScript() && String(c.citas_activas || "").toLowerCase() !== "no"; }

  function tarjetaServicio(s) {
    var p = O.precio(s.precio);
    return '<article class="tarjeta">' + foto(s.foto, s.foto_movil, s.nombre) + "<h3>" + esc(s.nombre) + "</h3><p>" + esc(s.descripcion) + "</p>" +
      (PAGINA === "servicios" ? '<div class="datos">' + (p ? "Desde <b>" + p + "</b> · " : "") + esc(s.duracion_min || 30) + " min aprox.</div>" : "") +
      (PAGINA === "servicios" && O.hayScript() ? '<a class="boton b-cita" href="cita.html?s=' + encodeURIComponent(s.id) + '">Agendar</a>' : "") + "</article>";
  }
  function tarjetaPromo(p) {
    var pr = O.precio(p.precio);
    return '<article class="tarjeta promo"><span class="cinta">PROMOCIÓN</span>' + foto(p.foto, p.foto_movil, p.titulo) + "<h3>" + esc(p.titulo) + "</h3><p>" + esc(p.descripcion) + "</p>" +
      '<div class="datos">' + (pr ? "<b>" + pr + "</b>" : "") + (p.vence ? (pr ? " · " : "") + "Hasta el " + esc(O.fechaLarga(p.vence).toLowerCase()) : "") + "</div></article>";
  }

  function inicio(D) {
    var c = D.config, waLink = O.wa(c.whatsapp, c.mensaje_whatsapp), pd = url(c.portada), pm = url(c.portada_movil);
    var est = $("portada").style; est.setProperty("--img-portada", bgUrl(pd)); est.setProperty("--img-portada-movil", bgUrl(pm || pd));
    $("pTitulo").innerHTML = esc(c.portada_titulo) + (c.portada_resaltado ? " <span>" + esc(c.portada_resaltado) + "</span>" : "") + (c.ciudad ? " en " + esc(c.ciudad.split(",")[0]) : "");
    $("pTexto").textContent = c.portada_texto || "";
    $("pBotones").innerHTML = (citasEnLinea(c) ? '<a class="boton b-cita" href="cita.html">📅 Agendar cita en línea</a>' : "") +
      (waLink ? '<a class="boton b-wa" href="' + esc(waLink) + '" target="_blank" rel="noopener">Agendar por WhatsApp</a>' : "");
    var fp = foto(c.foto_profesional, c.foto_profesional_movil, c.profesional || "Profesional");
    $("pFoto").innerHTML = (fp || c.profesional) ? '<div class="profesional">' + fp + (c.profesional ? '<div class="tarjeta-prof"><div class="ico">🦷</div><div><b>' + esc(c.profesional) + "</b><small>" + esc(c.especialidad_profesional) + "</small></div></div>" : "") + "</div>" : "";
    $("nosTitulo").textContent = c.nosotros_titulo || "Sobre nosotros";
    $("nosTexto").innerHTML = parrafos(c.nosotros_texto) + (D.especialidades.length ? '<div class="chips">' + D.especialidades.map(function (e) { return '<span class="chip">' + esc(e.nombre) + (e.descripcion ? "<small>" + esc(e.descripcion) + "</small>" : "") + "</span>"; }).join("") + "</div>" : "");
    $("servicios").innerHTML = D.servicios.slice(0, 6).map(tarjetaServicio).join("");
    ver($("masServicios"), D.servicios.length > 0); ver($("secServicios"), D.servicios.length > 0);
    $("avisoServ").textContent = c.aviso_servicios || ""; ver($("avisoServ"), !!c.aviso_servicios);
    $("promos").innerHTML = D.promociones.map(tarjetaPromo).join(""); ver($("secPromos"), D.promociones.length > 0);
    $("resenas").innerHTML = D.resenas.map(function (r) {
      var n = Math.min(5, Math.max(1, Number(r.estrellas) || 5));
      return '<div class="resena"><div class="estrellas" aria-label="' + n + ' de 5">' + "★★★★★".slice(0, n) + '<span style="color:#ddd">' + "★★★★★".slice(n) + "</span></div><p>" + esc(r.texto) + "</p><b>— " + esc(r.nombre) + "</b></div>";
    }).join("");
    ver($("secResenas"), D.resenas.length > 0);
    var conf = String(c.confianza || "").split(/\n+/).map(function (l) { var p = l.split("|"); return p[0] && p[0].trim() ? "<div><h3>" + esc(p[0].trim()) + "</h3><p>" + esc((p[1] || "").trim()) + "</p></div>" : ""; }).join("");
    $("confianza").innerHTML = conf; ver($("secConfianza"), !!conf);
    var lista = [];
    if (c.direccion || c.ciudad) lista.push("<p><b>Ubicación:</b> " + esc([c.direccion, c.ciudad].filter(Boolean).join(", ")) + ". Atención con cita previa.</p>");
    if (c.whatsapp) lista.push("<p><b>WhatsApp:</b> +" + esc(O.soloNum(c.whatsapp)) + "</p>");
    if (c.telefono) lista.push("<p><b>Teléfono:</b> " + esc(c.telefono) + "</p>");
    if (c.correo) lista.push('<p><b>Correo:</b> <a href="mailto:' + esc(c.correo) + '">' + esc(c.correo) + "</a></p>");
    $("contactoTexto").innerHTML = "<p>Para agendar una cita o recibir información, contáctanos.</p>" + lista.join("") +
      '<div class="botones">' + (citasEnLinea(c) ? '<a class="boton b-cita" href="cita.html">Agendar cita</a>' : "") + (waLink ? '<a class="boton b-wa" href="' + esc(waLink) + '" target="_blank" rel="noopener">Enviar mensaje por WhatsApp</a>' : "") + "</div>";
  }

  function servicios(D) {
    var c = D.config;
    $("servicios").innerHTML = D.servicios.map(tarjetaServicio).join("") || '<p class="vacio">Pronto publicaremos nuestros servicios.</p>';
    $("avisoServ").textContent = c.aviso_servicios || ""; ver($("avisoServ"), !!c.aviso_servicios);
    $("promos").innerHTML = D.promociones.map(tarjetaPromo).join(""); ver($("secPromos"), D.promociones.length > 0);
  }

  O.cargarPublico(function (D, op) {
    comunes(D);
    if (PAGINA === "inicio") inicio(D); else if (PAGINA === "servicios") servicios(D);
    else if (typeof window.ODONTO_CITA === "function") window.ODONTO_CITA(D, op);
    document.body.classList.add("listo-pintado");
  });
  O.registrarApp();
})();
