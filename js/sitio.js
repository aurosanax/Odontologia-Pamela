/* ODONTOLOGIA · páginas del paciente (inicio, servicios y privacidad) · v1.4.2 (política de privacidad completa) · v1.4.1 («Abierto ahora», «Mira el cambio», «Visítanos» con mapa que sale solo) · v1.0.0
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
    VER_PRECIOS = /^s[ií]$/i.test(String((D.config || {}).mostrar_precios || "").trim()); // 1.6.1: sin precios salvo que el consultorio lo active
    var c = D.config, waLink = O.wa(c.whatsapp, c.mensaje_whatsapp);
    O.tema(c);
    document.title = ({ servicios: "Servicios · ", cita: "Agendar cita · " }[PAGINA] || "") + (c.consultorio || "Consultorio odontológico") + (c.ciudad ? " | " + c.ciudad.split(",")[0] : "");
    var md = document.querySelector('meta[name="description"]'); if (md) md.content = (c.consultorio || "") + ": " + String(c.portada_texto || "").slice(0, 150);
    $("avisoGeneral").textContent = c.aviso_general || ""; ver($("avisoGeneral"), !!c.aviso_general);
    var logo = url(c.logo);
    $("cabecera").innerHTML = '<a href="index.html">' + (logo ? '<img src="' + esc(logo) + '" alt="Logo de ' + esc(c.consultorio) + '">' : '<b style="font-size:1.5rem;color:var(--oscuro)">' + esc(c.consultorio) + "</b>") + "</a>";
    var hayPromos = D.promociones.length > 0, hayRes = D.resenas.length > 0, ini = PAGINA === "inicio" ? "" : "index.html";
    $("menu").innerHTML = [
      ['<a href="' + (ini || "#inicio") + '">Inicio</a>', true],
      ['<a href="' + ini + '#nosotros">Nosotros</a>', true],
      ['<a href="servicios.html"' + (PAGINA === "servicios" ? ' class="activo"' : "") + ">Servicios</a>", true],
      ['<a href="servicios.html#promociones">Promociones</a>', hayPromos],
      ['<a href="' + ini + '#secResenas">Reseñas</a>', hayRes && PAGINA === "inicio"],
      ['<a href="' + ini + '#contacto">Contacto</a>', true],
      ['<a class="cta" href="cita.html">Agendar cita</a>', citasEnLinea(c)]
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
    var M = mapaDe(c), sv = $("secVisitanos");
    if (sv) { // 1.4.1 · inicio: sección «Visítanos» (el mapa suelto de abajo se oculta)
      $("visitanos").innerHTML = M.embed ? visitanos(c, M, hor) : "";
      ver(sv, !!M.embed); ver($("mapa"), false); ver($("mapaBoton"), false);
    } else {
      $("mapa").innerHTML = M.embed ? iframeMapa(M.embed) : "";
      ver($("mapa"), !!M.embed);
      $("mapaBoton").innerHTML = M.ruta ? '<a class="boton b-cita" href="' + esc(M.ruta) + '" target="_blank" rel="noopener">📍 Cómo llegar</a>' : "";
      ver($("mapaBoton"), !!M.ruta);
    }
    abiertoAhora(c);
    $("legal").innerHTML = (c.aviso_legal ? "<h4>Aviso legal</h4><p>" + esc(c.aviso_legal) + "</p>" : "") +
      "<h4>Privacidad</h4><p>" + (c.privacidad ? esc(c.privacidad) + " " : "") + '<a href="privacidad.html">Política de privacidad completa</a></p>' + // 1.4.2
      "<p>&copy; " + new Date().getFullYear() + " " + esc(c.consultorio) + ". Todos los derechos reservados.</p>";
    $("fWa").href = waLink || "#"; ver($("fWa"), !!waLink);
    ver($("fCita"), citasEnLinea(c));
  }
  /* ======================= 1.4.1 · mapa que sale solo con la dirección ======================= */
  function mapaDe(c) {
    var emb = /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed\?/i.test(c.mapa_embed || "") ? c.mapa_embed : "";
    var en = url(c.mapa_enlace), q = "";
    var m = /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/.exec(en) || /[?&](?:q|query|destination|ll)=(-?\d{1,2}\.\d+)(?:,|%2C)(-?\d{1,3}\.\d+)/i.exec(en);
    if (m) q = m[1] + "," + m[2];
    else if (String(c.direccion || "").trim()) q = [c.direccion, c.ciudad].filter(function (x) { return String(x || "").trim(); }).join(", ");
    if (!emb && q) emb = "https://www.google.com/maps?q=" + encodeURIComponent(q) + "&z=16&output=embed";
    return { embed: emb, ruta: en || (q ? "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(q) : "") };
  }
  function iframeMapa(src) { return '<iframe src="' + esc(src) + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa del consultorio" allowfullscreen></iframe>'; }
  function visitanos(c, M, hor) {
    return '<div class="vis-texto"><small>UBICACIÓN</small><h2>Visítanos</h2>' +
      (c.direccion ? "<p>📍 " + esc([c.direccion, c.ciudad].filter(Boolean).join(", ")) + "</p>" : "") +
      (hor.length ? "<p>🕘 " + hor.map(function (h) { return esc(h.dias) + ": " + esc(h.horas); }).join("<br>") + "</p>" : "") +
      '<p class="vis-ayuda">Mueve el mapa, acércalo y toca el botón para abrir la ruta desde donde estás.</p>' +
      (M.ruta ? '<a class="boton b-blanco" href="' + esc(M.ruta) + '" target="_blank" rel="noopener">📍 Cómo llegar</a>' : "") +
      '</div><div class="vis-mapa">' + iframeMapa(M.embed) + "</div>";
  }

  /* ======================= 1.4.1 · «Abierto ahora» con el horario del panel ======================= */
  var relojAbierto = null;
  function abiertoAhora(c) {
    var caja = document.getElementById("abiertoAhora");
    if (!caja) { caja = document.createElement("div"); caja.id = "abiertoAhora"; caja.className = "abierto-ahora oculto"; $("cabecera").parentNode.appendChild(caja); }
    var pinta = function () {
      var zona = c.zona_horaria || "America/Guayaquil", f = O.hoyEn(zona), ahora;
      try { ahora = new Intl.DateTimeFormat("en-GB", { timeZone: zona, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).replace(/^24/, "00"); }
      catch (e) { var d = new Date(); ahora = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
      var min = function (h) { var p = String(h).split(":"); return +p[0] * 60 + +p[1]; }, t = min(ahora);
      var abre = function (fe) { return String(c.dias_cerrados || "").indexOf(fe) >= 0 ? [] : O.rangos(c["horario_" + O.diaSemana(fe)]); };
      var hoyR = abre(f), txt = "", cls = "";
      for (var i = 0; i < hoyR.length; i++) if (t >= min(hoyR[i][0]) && t < min(hoyR[i][1])) { txt = "Abierto ahora · cierra a las " + hoyR[i][1]; cls = "si"; break; }
      if (!txt) {
        var luego = hoyR.filter(function (r) { return min(r[0]) > t; })[0];
        if (luego) txt = "Cerrado · abre hoy a las " + luego[0];
        else for (var k = 1; k <= 7 && !txt; k++) {
          var fk = O.sumarDias(f, k), rk = abre(fk);
          if (rk.length) txt = "Cerrado · abre " + (k === 1 ? "mañana" : "el " + O.DIAS[O.diaSemana(fk)].toLowerCase()) + " a las " + rk[0][0];
        }
        cls = "no";
      }
      caja.className = "abierto-ahora " + cls + (txt ? "" : " oculto");
      caja.innerHTML = txt ? "<span><i></i>" + esc(txt) + "</span>" : "";
    };
    pinta(); clearInterval(relojAbierto); relojAbierto = setInterval(pinta, 60000);
  }

  /* ======================= 1.4.1 · «Mira el cambio»: antes y después ilustrado =======================
     Sale solo con los tratamientos que el consultorio ofrece (por el nombre de sus servicios).
     Imágenes: img/cambio/<tratamiento>-antes.svg y -despues.svg (dibujos provisionales). Para usar imágenes
     propias con el mismo nombre en .webp, cambiar SOLO la línea IMG_CAMBIO. */
  var IMG_CAMBIO = "webp";
  var TRATAMIENTOS = [
    { k: "caries", n: "Caries → resina", re: /caries|resina|restaura|odontolog[ií]a general|preventiv/i, t: "Retiramos la caries y restauramos el diente con resina de un color parecido al natural.", l: ["Con anestesia local si hace falta", "Color similar al de tu diente", "Generalmente en una cita"] },
    { k: "blanqueamiento", n: "Blanqueamiento", re: /blanque|est[eé]tica|carilla/i, t: "Aclara el tono de los dientes de forma controlada, después de revisar que dientes y encías estén sanos.", l: ["Previa valoración", "El resultado varía en cada caso", "Con cuidados indicados por el profesional"] },
    { k: "ortodoncia", n: "Ortodoncia", re: /ortodon|bracket|alineador/i, t: "Brackets o alineadores mueven los dientes poco a poco para alinearlos y mejorar la mordida.", l: ["Plan personalizado", "Controles periódicos", "La duración depende de cada caso"] },
    { k: "implante", n: "Implante", re: /implant|rehabilit|pr[oó]tesis|corona/i, t: "Un implante de titanio reemplaza la raíz del diente perdido y sobre él se coloca una corona.", l: ["Requiere valoración y radiografías", "Se ve y funciona como un diente", "El tiempo depende de cada caso"] }
  ];
  var CAMBIO = { lista: [], k: "", p: 50, anim: 0, auto: null, pausa: false, vis: false, reloj: 0, lado: false, ojo: null };
  function miraElCambio(D) {
    var sec = $("secCambio"); if (!sec) return;
    var c = D.config;
    pararCambio(); clearTimeout(CAMBIO.reloj); CAMBIO.pausa = false; CAMBIO.vis = false; if (CAMBIO.ojo) { CAMBIO.ojo.disconnect(); CAMBIO.ojo = null; }
    CAMBIO.lista = TRATAMIENTOS.map(function (t) {
      var s = D.servicios.filter(function (x) { return t.re.test((x.nombre || "") + " " + (x.descripcion || "")); })[0];
      return s ? { t: t, s: s } : null;
    }).filter(Boolean);
    ver(sec, CAMBIO.lista.length > 0);
    if (!CAMBIO.lista.length) return;
    if (!CAMBIO.lista.some(function (x) { return x.t.k === CAMBIO.k; })) CAMBIO.k = (CAMBIO.lista.filter(function (y) { return y.t.ext; })[0] || CAMBIO.lista[0]).t.k; // primero el que ya tiene foto
    var x = CAMBIO.lista.filter(function (y) { return y.t.k === CAMBIO.k; })[0], t = x.t, img = function (f) { return "img/cambio/" + t.k + "-" + f + "." + (t.ext || IMG_CAMBIO); };
    var wa = O.wa(c.whatsapp, "Hola, quiero información sobre " + x.s.nombre.toLowerCase() + ".");
    var agendar = citasEnLinea(c) ? '<a class="boton b-cita" href="cita.html?s=' + encodeURIComponent(x.s.id) + '">Agendar este tratamiento</a>' : (wa ? '<a class="boton b-wa" href="' + esc(wa) + '" target="_blank" rel="noopener">Preguntar por WhatsApp</a>' : "");
    $("cambio").innerHTML = (CAMBIO.lista.length > 1 ? '<div class="cambio-chips" role="tablist">' + CAMBIO.lista.map(function (y) {
      return '<button type="button" role="tab" aria-selected="' + (y.t.k === t.k) + '" class="' + (y.t.k === t.k ? "on" : "") + '" data-trat="' + y.t.k + '">' + esc(y.t.n) + "</button>";
    }).join("") + "</div>" : "") +
      '<div class="cambio-caja"><div class="cambio-imagen"><div class="comparar" id="comparar"><img src="' + img("antes") + '" alt="Antes: ' + esc(t.n) + ' (ilustración)" draggable="false"><img class="despues" id="cDespues" src="' + img("despues") + '" alt="Después: ' + esc(t.n) + ' (ilustración)" draggable="false">' +
      '<span class="franja"><span>' + esc(t.n) + '</span></span><div class="barra" id="cBarra"><b aria-hidden="true">⇆</b></div>' +
      '<input type="range" min="0" max="100" value="50" class="rango-oculto" id="cRango" aria-label="Deslizar para comparar antes y después"></div>' +
      '<button type="button" class="cambio-modo" id="cAuto"></button>' +
      '<div class="lado oculto" id="cLado"><figure><img src="' + img("antes") + '" alt="Antes: ' + esc(t.n) + ' (ilustración)"><figcaption>ANTES</figcaption></figure><figure><img src="' + img("despues") + '" alt="Después: ' + esc(t.n) + ' (ilustración)"><figcaption>DESPUÉS</figcaption></figure></div></div>' +
      '<div class="cambio-txt"><h3>' + esc(t.n) + "</h3><p>" + esc(t.t) + "</p><ul>" + t.l.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + "</ul>" +
      '<div class="botones">' + agendar + '<button type="button" class="boton b-claro" id="cVer">Ver la transformación</button><button type="button" class="boton b-claro" id="cModo" aria-pressed="false">Ver lado a lado</button></div><p class="cambio-nota">Simulación ilustrativa, no es un resultado real. Cada tratamiento se define después de una valoración profesional.</p></div></div>';
    moverCambio(50);
    var comp = $("comparar"), arrastra = false;
    var aX = function (e) { var r = comp.getBoundingClientRect(); moverCambio((e.clientX - r.left) / r.width * 100); };
    comp.addEventListener("pointerdown", function (e) { if (e.target.id === "cRango") return; arrastra = true; tocarCambio(); try { comp.setPointerCapture(e.pointerId); } catch (x) {} aX(e); });
    comp.addEventListener("pointermove", function (e) { if (arrastra) { tocarCambio(); aX(e); } });
    comp.addEventListener("pointerup", function () { arrastra = false; });
    comp.addEventListener("pointercancel", function () { arrastra = false; });
    $("cRango").addEventListener("input", function () { tocarCambio(); moverCambio(+this.value); });
    $("cVer").addEventListener("click", function () {
      tocarCambio(); ponerLado(false);
      var t0 = performance.now(), dur = 1800;
      var paso = function (n) { var a = Math.min(1, (n - t0) / dur), e = a < .5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2; moverCambio(100 - 100 * e); if (a < 1) CAMBIO.anim = requestAnimationFrame(paso); };
      moverCambio(100); CAMBIO.anim = requestAnimationFrame(paso);
    });
    $("cambio").querySelectorAll("[data-trat]").forEach(function (b) { b.onclick = function () { CAMBIO.k = b.getAttribute("data-trat"); miraElCambio(D); }; });
    $("cModo").addEventListener("click", function () { tocarCambio(); ponerLado(!CAMBIO.lado); });
    ponerLado(CAMBIO.lado);
    autoCambio(comp);
  }
  /* 1.4.3 · la barra se mueve sola mientras se ve; si la tocan queda en manual y a los 6 s vuelve sola (igual que en la web AUROSANAX) */
  function pararCambio() { cancelAnimationFrame(CAMBIO.anim); CAMBIO.anim = 0; }
  function botonModo() { var b = $("cAuto"); if (b) b.textContent = CAMBIO.auto && !CAMBIO.pausa ? "Pasar a manual" : "Automático"; }
  function girar() {
    pararCambio(); botonModo();
    if (!CAMBIO.auto || CAMBIO.pausa || !CAMBIO.vis || CAMBIO.lado) return;
    var fase = Math.asin(Math.max(-1, Math.min(1, (CAMBIO.p - 50) / 42))), t0 = performance.now();
    var paso = function (n) { moverCambio(50 + 42 * Math.sin(fase + (n - t0) / 1400)); CAMBIO.anim = requestAnimationFrame(paso); };
    CAMBIO.anim = requestAnimationFrame(paso);
  }
  function tocarCambio() {
    CAMBIO.pausa = true; pararCambio(); clearTimeout(CAMBIO.reloj); botonModo();
    CAMBIO.reloj = setTimeout(function () { CAMBIO.pausa = false; girar(); }, 6000);
  }
  function ponerLado(si) {
    CAMBIO.lado = si; ver($("comparar"), !si); ver($("cAuto"), !si); ver($("cLado"), si);
    var b = $("cModo"); if (b) { b.textContent = si ? "Ver con la barra" : "Ver lado a lado"; b.setAttribute("aria-pressed", String(si)); }
  }
  function autoCambio(comp) {
    if (CAMBIO.auto === null) CAMBIO.auto = !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    $("cAuto").addEventListener("click", function () {
      var seMueve = CAMBIO.auto && !CAMBIO.pausa;
      clearTimeout(CAMBIO.reloj); CAMBIO.pausa = false; CAMBIO.auto = !seMueve; girar();
    });
    botonModo();
    if (!window.IntersectionObserver) { CAMBIO.vis = true; girar(); return; }
    CAMBIO.ojo = new IntersectionObserver(function (e) {
      CAMBIO.vis = e[e.length - 1].isIntersecting; if (!CAMBIO.pausa) girar();
    }, { threshold: 0.6 });
    CAMBIO.ojo.observe(comp);
  }
  function moverCambio(p) {
    p = Math.max(0, Math.min(100, p)); CAMBIO.p = p;
    var d = $("cDespues"), b = $("cBarra"), r = $("cRango");
    if (d) d.style.clipPath = "inset(0 0 0 " + p + "%)"; if (b) b.style.left = p + "%"; if (r && +r.value !== Math.round(p)) r.value = Math.round(p);
  }

  /* 1.4.5 · barra inteligente (celular): se guarda si ya se ve un botón igual, al final de la página o al escribir */
  function barraInteligente() {
    var pendiente = false, escribiendo = false;
    function revisar() {
      pendiente = false;
      var a_la_vista = [].some.call(document.querySelectorAll(".portada .botones a, #cambio .botones a, #contacto a.boton, .pie-contacto, footer.legal"), function (e) {
        var r = e.getBoundingClientRect(); return r.height > 0 && r.top < innerHeight - 70 && r.bottom > 60;
      });
      document.body.classList.toggle("barra-guardada", escribiendo || a_la_vista);
    }
    function pedir() { if (!pendiente) { pendiente = true; requestAnimationFrame(revisar); } }
    addEventListener("scroll", pedir, { passive: true }); addEventListener("resize", pedir);
    document.addEventListener("focusin", function (e) { escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== "range"; pedir(); });
    document.addEventListener("focusout", function () { escribiendo = false; pedir(); });
    if (window.MutationObserver) new MutationObserver(pedir).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
    pedir();
  }
  barraInteligente();
  var VER_PRECIOS = false; // se llena al cargar los datos (comunes)
  function verPrecios() { return VER_PRECIOS; } // 1.6.1: sin precios salvo que el consultorio lo active
  function citasEnLinea(c) { return O.hayScript() && String(c.citas_activas || "").toLowerCase() !== "no"; }

  function tarjetaServicio(s) {
    var p = verPrecios() ? O.precio(s.precio) : "";
    return '<article class="tarjeta">' + foto(s.foto, s.foto_movil, s.nombre) + "<h3>" + esc(s.nombre) + "</h3><p>" + esc(s.descripcion) + "</p>" +
      (PAGINA === "servicios" ? '<div class="datos">' + (p ? "Desde <b>" + p + "</b> · " : "") + esc(s.duracion_min || 30) + " min aprox.</div>" : "") +
      (PAGINA === "servicios" && O.hayScript() ? '<a class="boton b-cita" href="cita.html?s=' + encodeURIComponent(s.id) + '">Agendar</a>' : "") + "</article>";
  }
  function tarjetaPromo(p) {
    var pr = verPrecios() ? O.precio(p.precio) : "";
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

  /* ======================= 1.4.2 · Política de privacidad (LOPDP) armada con los datos del panel ======================= */
  function privacidad(D) {
    var c = D.config, nom = esc(c.consultorio || "El consultorio");
    var cont = [c.whatsapp ? "WhatsApp " + esc(c.whatsapp) : "", c.telefono ? "teléfono " + esc(c.telefono) : "", c.correo ? "correo " + esc(c.correo) : ""].filter(Boolean).join(" · ");
    var dir = [c.direccion, c.ciudad].filter(function (x) { return String(x || "").trim(); }).map(esc).join(", ");
    var h = function (t) { return "<h2>" + t + "</h2>"; }, p = function (t) { return "<p>" + t + "</p>"; };
    $("privTexto").innerHTML =
      '<p class="nota-version">Versión ' + O.PRIVACIDAD_VERSION + "</p>" +
      h("1. Quién cuida tus datos") + p("<b>" + nom + "</b>" + (c.profesional ? ", a cargo de " + esc(c.profesional) : "") + ", es el responsable de tus datos." + (dir ? " Dirección: " + dir + "." : "") + (cont ? " Contacto: " + cont + "." : "")) +
      h("2. Qué datos pedimos") + p("Para agendar tu cita: nombre, celular y, si quieres, correo. También el servicio, la fecha y la hora. Si escribes el <b>motivo de tu consulta</b>, ese es un dato de salud: es opcional y solo lo ve el consultorio.") +
      h("3. Para qué los usamos") + p("Solo para gestionar tu cita: confirmarla, recordártela por WhatsApp, cambiarla o cancelarla, y atenderte. No los usamos para publicidad ni los vendemos.") +
      h("4. Con qué permiso") + p("Con tu consentimiento expreso, que das al marcar la casilla antes de agendar. Guardamos la fecha y la versión de esta política que aceptaste. Puedes retirar tu consentimiento cuando quieras; lo que ya se hizo antes sigue siendo válido.") +
      h("5. Si no nos das los datos") + p("Nombre y celular son obligatorios: sin ellos no podemos agendar ni confirmar tu cita. El correo y el motivo son opcionales. Si los das incompletos o falsos, es posible que no podamos ubicarte.") +
      h("6. Menores de edad") + p("La cita de una persona menor de 18 años la pide su madre, padre o representante legal, con sus propios datos de contacto.") +
      h("7. Quién más los recibe") + p("Los datos se guardan en la cuenta de Google del consultorio (Google puede tener servidores fuera de Ecuador). Si te escribimos por WhatsApp, pasan por ese servicio. Solo se entregan a una autoridad cuando la ley lo exige.") +
      h("8. Cuánto tiempo") + p("Mientras sean necesarios para tu atención y por el tiempo que exija la normativa sanitaria. Después se eliminan. Tu historia clínica se rige por las normas de salud.") +
      h("9. En tu celular") + p("Si marcas «Recordar mis datos», tu nombre, celular y correo se guardan solo en tu celular para llenar el formulario la próxima vez. Si no la marcas, se borran.") +
      h("10. Tus derechos") + p("Puedes pedir ver, corregir, actualizar o eliminar tus datos, oponerte o limitar su uso, pedir una copia (portabilidad) y retirar tu consentimiento." + (cont ? " Escríbenos por " + cont + "." : " Escríbenos por los medios de contacto de esta página.") + " Si no estás conforme con la respuesta, puedes reclamar ante la Superintendencia de Protección de Datos Personales.") +
      h("11. Esta página") + p("Es informativa y no sustituye la valoración odontológica. Los precios y tratamientos se confirman en la consulta. Pedir una cita por aquí no la asegura hasta que el consultorio la confirme. Los textos y fotos de la página son del consultorio.") +
      h("12. Cookies y otros sitios") + p("No usamos cookies de publicidad ni de seguimiento. Para recordar tus datos usamos solo la memoria de tu celular (punto 9). El mapa de Google y WhatsApp son de terceros y tienen sus propias reglas.") +
      '<p class="nota-version">Ley Orgánica de Protección de Datos Personales del Ecuador y su Reglamento.</p>';
  }

  O.cargarPublico(function (D, op) {
    comunes(D);
    if (PAGINA === "privacidad") privacidad(D); // 1.4.2
    if (PAGINA === "inicio") inicio(D); else if (PAGINA === "servicios") servicios(D);
    if (PAGINA === "inicio" || PAGINA === "servicios") miraElCambio(D); // 1.4.1
    else if (typeof window.ODONTO_CITA === "function") window.ODONTO_CITA(D, op);
    document.body.classList.add("listo-pintado");
  });
  O.registrarApp();
})();
