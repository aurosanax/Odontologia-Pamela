/* ODONTOLOGIA · panel del consultorio · v1.4.0 (agenda del día en bloques, bloquear horas, enlace de citas, confirmar solas) · v1.2.0
   Cada acción viaja con el token de sesión; el script revisa sesión y rol en cada una. */
(function () {
  "use strict";
  var O = window.ODONTO, esc = O.esc;
  var $ = function (id) { return document.getElementById(id); };
  var S = { token: "", usuario: "", nombre: "", rol: "", sec: "inicio", ultima: null, servicios: [], conf: {}, filtro: "hoy", fecha: "", reloj: 0, buscar: "" };
  var CLAVE = "odonto_sesion" + (O.CFG.MEMORIA || ""); // 1.2.0: sesión aparte por consultorio
  var SECCIONES = [
    ["inicio", "Inicio", 1], ["agenda", "Agenda", 1], ["citas", "Citas", 1], ["pacientes", "Pacientes", 1], ["Servicios", "Servicios", 0], ["Especialidades", "Especialidades", 0], ["Promociones", "Promociones", 0],
    ["Resenas", "Reseñas", 0], ["config", "Configuración", 0], ["usuarios", "Usuarios", 0], ["papelera", "Papelera", 0], ["bitacora", "Bitácora", 0], ["cuenta", "Mi clave", 1]
  ];
  var LISTAS = {
    Servicios: { principal: "nombre", nuevo: "Nuevo servicio", campos: [["nombre", "Nombre", "text"], ["descripcion", "Descripción", "area"], ["precio", "Precio desde (opcional, solo números)", "num"], ["duracion_min", "Duración de la cita (minutos)", "num", "30"], ["foto", "Foto", "foto"], ["orden", "Orden en la página", "num", "99"], ["activo", "Visible en la página", "si"]] },
    Especialidades: { principal: "nombre", nuevo: "Nueva especialidad", campos: [["nombre", "Nombre", "text"], ["descripcion", "Descripción corta", "area"], ["orden", "Orden", "num", "99"], ["activo", "Visible en la página", "si"]] },
    Promociones: { principal: "titulo", nuevo: "Nueva promoción", campos: [["titulo", "Título", "text"], ["descripcion", "Descripción", "area"], ["precio", "Precio (opcional)", "num"], ["vence", "Válida hasta (vacío = sin fecha)", "date"], ["foto", "Foto", "foto"], ["orden", "Orden", "num", "99"], ["activo", "Visible en la página", "si"]] },
    Resenas: { principal: "nombre", nuevo: "Nueva reseña", nota: "Publica solo reseñas reales, con permiso del paciente.", campos: [["nombre", "Nombre del paciente (ej. María G.)", "text"], ["texto", "Lo que dijo el paciente", "area"], ["estrellas", "Estrellas", "estrellas", "5"], ["fecha", "Fecha", "date"], ["activo", "Visible en la página", "si"]] }
  };
  var FOTOS_CONFIG = [
    ["logo", "Logo", { max: 900, movil: 0 }], ["favicon", "Ícono de la pestaña (cuadrado)", { max: 256, movil: 0, cuadrado: true, png: true }],
    ["foto_profesional", "Foto del profesional", { max: 1000, movil: 640, pareja: "foto_profesional_movil" }],
    ["portada", "Portada para computadora (horizontal)", { max: 1920, movil: 0 }], ["portada_movil", "Portada para celular", { max: 1200, movil: 0 }]
  ];
  var FABRICA = { logo: "img/logo.webp", favicon: "img/favicon.png", foto_profesional: "img/profesional.webp", foto_profesional_movil: "img/profesional-640.webp", portada: "img/portada.webp", portada_movil: "img/portada-movil.webp" };
  var GRUPOS = [
    ["Consultorio", ["consultorio", "profesional", "especialidad_profesional"]],
    ["Contacto y mapa", ["whatsapp", "telefono", "correo", "direccion", "ciudad", "mapa_enlace", "mapa_embed:area"]],
    ["Redes sociales", ["facebook", "instagram", "tiktok", "youtube"]],
    ["Textos de la página", ["aviso_general", "portada_titulo", "portada_resaltado", "portada_texto:area", "nosotros_titulo", "nosotros_texto:area", "confianza:area", "aviso_servicios:area", "mensaje_whatsapp", "cita_texto_confirmada:area", "aviso_legal:area", "privacidad:area"]],
    ["Precios", ["mostrar_precios:si0"]],
    ["Citas en línea", ["citas_activas:si", "citas_confirmar_solas:si0", "cita_minutos:num", "cita_dias_adelante:num", "cita_anticipacion_horas:num", "dias_cerrados:area"]],
    ["Seguridad del ingreso", ["intentos_max:num", "intentos_minutos:num"]]
  ];
  var AYUDA = {
    whatsapp: "Con código de país, sin + ni espacios. Ej.: 593991234567 (si escribes 0991234567 se corrige solo).",
    mapa_enlace: "Opcional. El mapa sale solo con la dirección y la ciudad. Si quieres el punto exacto: en Google Maps toca tu local > Compartir > Copiar vínculo y pégalo aquí.", mapa_embed: "Opcional (ya no hace falta: el mapa sale solo con la dirección). Si lo pones, se usa este: Google Maps > Compartir > Insertar un mapa > Copiar HTML.",
    confianza: "Una tarjeta por línea: Título | texto.", nosotros_texto: "Un párrafo por línea.", dias_cerrados: "Escribe las fechas separadas por coma, así: 2026-12-25, 2027-01-01. Para un día suelto es más fácil usar «Disponibilidad» en la Agenda.",
    mostrar_precios: "Apagado (recomendado si tu colegio o tu ética profesional lo piden): la página no muestra ningún precio. Los precios que anotes quedan solo para uso interno.",
    citas_confirmar_solas: "Apagado: las citas de la página llegan «Por confirmar» y tú las confirmas. Encendido: quedan confirmadas al instante.",
    aviso_general: "Franja destacada arriba de la página. Déjalo vacío para no mostrarla.", intentos_max: "Tras estos intentos fallidos seguidos se pide una pausa corta. 0 = sin pausa."
  };

  /* ================= utilidades ================= */
  function guardarSesion(rec) {
    var v = JSON.stringify({ token: S.token, usuario: S.usuario, nombre: S.nombre, rol: S.rol });
    try { sessionStorage.setItem(CLAVE, v); if (rec) localStorage.setItem(CLAVE, v); else localStorage.removeItem(CLAVE); } catch (e) {}
  }
  function leerSesion() { try { return JSON.parse(sessionStorage.getItem(CLAVE) || localStorage.getItem(CLAVE) || "null"); } catch (e) { return null; } }
  function borrarSesion() { try { sessionStorage.removeItem(CLAVE); localStorage.removeItem(CLAVE); } catch (e) {} }
  var PARAR = { parar: true };
  var SOLO_LEER = /^(pacientes|fichas|ficha|citas|resumen|horas|odontograma|config|excepciones|servicios|lista|usuarios|bitacora|papelera|enlace)/;
  function pedir(accion, datos) {
    if (!SOLO_LEER.test(String(accion))) S.pacLista = null; // 1.7.0: si algo se guardó, la lista de pacientes del buscador se vuelve a pedir
    return O.api(accion, Object.assign({ token: S.token }, datos || {})).then(function (r) {
      if (r && r.sesion === false) { salirLocal(); O.aviso(r.mensaje || "Tu sesión terminó. Ingresa otra vez.", "error"); throw PARAR; }
      if (r && r.version) { S.verScript = String(r.version); var pie = document.getElementById("verPie"); if (pie) pie.innerHTML = textoVersion(); } // 1.6.1: versión del script de esta hoja
      return r || { ok: false, mensaje: "Sin respuesta del script." };
    }, function (e) { if (e === PARAR) throw e; O.aviso("Sin conexión por ahora. Revisa internet e inténtalo otra vez.", "error"); throw PARAR; });
  }
  function seguro(p) { return p.catch(function (e) { if (e !== PARAR) { console.error(e); O.aviso("Algo falló en la pantalla. Toca Actualizar.", "error"); } }); }
  function dueno() { return S.rol === "Dueño"; }
  /* 1.6.1 · versión de la pantalla y del script de esta hoja (si el script es más viejo, lo dice con palabras simples) */
  function cmpVer(a, b) { var x = String(a || "0").split(".").map(Number), y = String(b || "0").split(".").map(Number); for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0) ? -1 : 1; } return 0; }
  function textoVersion() {
    var pan = String((window.ODONTO_CONFIG || {}).VERSION || ""), sc = S.verScript || "";
    if (!sc) return "Versión " + esc(pan);
    var viejo = cmpVer(sc, pan) < 0 && cmpVer(sc.split(".").slice(0, 2).join("."), pan.split(".").slice(0, 2).join(".")) < 0;
    return "Pantalla " + esc(pan) + " · Script " + esc(sc) + (viejo ? '<br><b>Hay un script más nuevo.</b> Pégalo en Apps Script para tener todo.' : " · al día");
  }
  /* 1.6.1 · actualización automática: cada 5 minutos y al volver a la app mira si hay pantalla nueva.
     Si no estás escribiendo → «Actualizando…» y se recarga sola (una vez por versión). Si hay una ventana abierta → aviso «Actualizar ahora».
     Freno: localStorage.odonto_sin_autoactualizar = "1". */
  function vigilarVersion() {
    var mia = String((window.ODONTO_CONFIG || {}).VERSION || ""); if (!mia) return;
    try { if (localStorage.getItem("odonto_sin_autoactualizar") === "1") return; } catch (e) {}
    fetch("js/config.js?nc=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
      var m = /VERSION:\s*"([\d.]+)"/.exec(t || ""); if (!m || m[1] === mia) return;
      var clave = "odonto_recargada_" + m[1], ya = ""; try { ya = sessionStorage.getItem(clave); } catch (e) {}
      var escribiendo = document.querySelector(".velo") || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "");
      if (ya) return;
      var b = document.getElementById("avisoVersion") || document.createElement("div"); b.id = "avisoVersion"; b.className = "nueva-version"; b.setAttribute("role", "status"); document.body.appendChild(b);
      var ir = function () { try { sessionStorage.setItem(clave, "1"); } catch (e) {} b.textContent = "Actualizando…"; setTimeout(function () { location.reload(); }, 400); };
      if (!escribiendo) return ir();
      b.innerHTML = '<span>Hay una versión nueva</span><button type="button" class="btn btn-p btn-peq">Actualizar ahora</button>'; b.querySelector("button").onclick = ir;
    }).catch(function () {});
  }
  setInterval(vigilarVersion, 300000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) vigilarVersion(); });
  function hoy() { return O.hoyEn(S.conf.zona_horaria); }
  function fecha(f) { return f ? O.fechaLarga(f) : ""; }

  /* 1.5.6 · «cambios sin guardar»: si la ventana tiene algo escrito o marcado y la cierran con ✕, Esc o «Volver»,
     pregunta antes. «Guardar» cierra sin preguntar. op.sinAviso = nunca pregunta · op.sucio = función extra (odontograma).
     Freno: localStorage.odonto_sin_aviso_cambio = "1". */
  var VENTANAS_SUCIAS = 0;
  function sinFreno() { try { return localStorage.getItem("odonto_sin_aviso_cambio") !== "1"; } catch (e) { return true; } }
  window.addEventListener("beforeunload", function (e) { if (VENTANAS_SUCIAS > 0 && sinFreno()) { e.preventDefault(); e.returnValue = ""; } });
  function ventana(titulo, cuerpo, botones, op) {
    op = op || {};
    var v = document.createElement("div"); v.className = "velo";
    v.innerHTML = '<div class="ventana" role="dialog" aria-modal="true"><div class="v-cab"><h3>' + esc(titulo) + '</h3><button type="button" aria-label="Cerrar">✕</button></div><div class="v-cuerpo"></div><div class="v-pie"></div></div>';
    var c = v.querySelector(".v-cuerpo"); if (typeof cuerpo === "string") c.innerHTML = cuerpo; else c.appendChild(cuerpo);
    var tocado = false;
    var cerrar = function () { if (tocado) { tocado = false; VENTANAS_SUCIAS--; } v.remove(); document.removeEventListener("keydown", tecla); };
    var sucia = function () { if (op.sinAviso || !sinFreno()) return false; try { return tocado || (op.sucio ? !!op.sucio() : false); } catch (e) { return tocado; } };
    var marcar = function (e) { if (!op.sinAviso && e.isTrusted && !tocado) { tocado = true; VENTANAS_SUCIAS++; } };
    c.addEventListener("input", marcar); c.addEventListener("change", marcar);
    var pedirSalir = function (siSale) {
      if (!sucia()) return siSale();
      if (document.querySelector(".velo.aviso-cambios")) return;
      var q = ventana("Cambios sin guardar", "<p>Escribió o marcó algo que todavía no se guardó. ¿Quiere salir y perderlo?</p>",
        [{ t: "Seguir editando", cls: "btn-p" }, { t: "Salir sin guardar", cls: "btn-mal", fn: function (x) { x(); siSale(); } }], { sinAviso: true });
      q.v.classList.add("aviso-cambios");
    };
    var tecla = function (e) { if (e.key === "Escape" && v === document.querySelector(".velo:last-of-type")) pedirSalir(cerrar); };
    v.querySelector(".v-cab button").onclick = function () { pedirSalir(cerrar); };
    var pie = v.querySelector(".v-pie");
    (botones || []).forEach(function (b) {
      var x = document.createElement(b.href ? "a" : "button"); x.className = "btn " + (b.cls || "btn-g"); x.textContent = b.t;
      var salida = /^(Volver|Cancelar)$/.test(b.t); // solo los botones de salir preguntan; Guardar y los demás no
      if (b.href) { x.href = b.href; x.target = "_blank"; x.rel = "noopener"; x.onclick = function () { cerrar(); }; }
      else { x.type = "button"; x.onclick = function () { var ir = function () { b.fn ? b.fn(cerrar, x, v) : cerrar(); }; if (salida) pedirSalir(ir); else ir(); }; }
      pie.appendChild(x);
    });
    if (!(botones || []).length) pie.remove();
    document.addEventListener("keydown", tecla);
    document.body.appendChild(v);
    var f = v.querySelector("input,select,textarea"); if (f && window.innerWidth > 720) setTimeout(function () { f.focus(); }, 50);
    return { v: v, cerrar: cerrar };
  }
  function confirmar(msg, si, cls) {
    return new Promise(function (ok) {
      ventana("Confirmar", "<p>" + esc(msg) + "</p>", [{ t: "No", fn: function (c) { c(); ok(false); } }, { t: si || "Sí", cls: cls || "btn-p", fn: function (c) { c(); ok(true); } }]);
    });
  }
  function pedirTexto(titulo, etiqueta, valor) {
    return new Promise(function (ok) {
      ventana(titulo, '<div class="campo"><label class="et" for="vTexto">' + esc(etiqueta) + '</label><input id="vTexto" maxlength="200" value="' + esc(valor || "") + '"></div>',
        [{ t: "Volver", fn: function (c) { c(); ok(null); } }, { t: "Aceptar", cls: "btn-p", fn: function (c, b, v) { var t = v.querySelector("#vTexto").value.trim(); c(); ok(t); } }], { sinAviso: true });
    });
  }
  function ocupado(b, si, texto) { if (!b) return; if (si) { b.dataset.t = b.textContent; b.disabled = true; b.textContent = texto || "Guardando…"; } else { b.disabled = false; b.textContent = b.dataset.t || b.textContent; } }
  function pitido() { try { var a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(a.destination); o.start(); setTimeout(function () { o.frequency.value = 1180; }, 140); setTimeout(function () { o.stop(); a.close(); }, 320); } catch (e) {} }

  /* ================= acceso ================= */
  function mostrar(id) { ["fIngreso", "fInstalar", "fSinScript", "cargando"].forEach(function (x) { $(x).classList.toggle("oculto", x !== id); }); }
  function inicioAcceso() {
    O.cargarPublico(function (D) {
      S.conf = D.config; O.tema(D.config); var c = D.config, l = O.url(c.logo); if (l) { $("aLogo").src = l; $("aLogo").hidden = false; }
      $("aNombre").textContent = c.consultorio || "Consultorio";
      $("aFrase").textContent = [c.portada_titulo, c.portada_resaltado].filter(Boolean).join(" ");
      var pc = O.url(c.portada), mv = O.url(c.portada_movil) || pc, f = $("aFoto");
      function abs(u) { try { return new URL(u, document.baseURI).href; } catch (e) { return ""; } }
      f.style.setProperty("--foto-pc", pc ? 'url("' + abs(pc) + '")' : "none"); f.style.setProperty("--foto-movil", mv ? 'url("' + abs(mv) + '")' : "none");
    });
    if (!O.hayScript()) return mostrar("fSinScript");
    var s = leerSesion();
    if (s && s.token) {
      Object.assign(S, s);
      return pedir("resumen").then(function (r) { if (r.ok) entrar(r.datos); else mostrar("fIngreso"); }).catch(function () { comprobarInstalacion(); });
    }
    comprobarInstalacion();
  }
  function comprobarInstalacion() {
    mostrar("cargando");
    O.api("estado", {}, true).then(function (e) { mostrar(e && e.instalado ? "fIngreso" : "fInstalar"); })
      .catch(function () { mostrar("fIngreso"); O.aviso("No pudimos conectar con el script. Revisa internet.", "error"); });
  }
  $("fIngreso").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var u = $("lUsuario").value.trim().toLowerCase(), c = $("lClave").value, b = $("btnIngresar");
    if (!u || !c) return O.aviso("Escribe tu usuario y tu clave.", "error");
    ocupado(b, true, "Ingresando…");
    O.api("login", { usuario: u, clave: c, equipo: (navigator.userAgent || "").replace(/^Mozilla\/5\.0 /, "").slice(0, 80) }).then(function (r) {
      ocupado(b, false);
      if (!r || !r.ok) { if (r && r.instalar) mostrar("fInstalar"); return O.aviso((r && r.mensaje) || "No se pudo ingresar.", "error"); }
      $("lClave").value = "";
      if (r.version) S.verScript = String(r.version);
      S.token = r.token; S.usuario = r.usuario; S.nombre = r.nombre; S.rol = r.rol; S.ultima = null;
      guardarSesion($("lRecordar").checked);
      seguro(pedir("resumen").then(function (x) { entrar(x.datos || {}); }));
    }).catch(function () { ocupado(b, false); O.aviso("Sin conexión por ahora. Inténtalo otra vez.", "error"); });
  });
  function salirLocal() {
    clearInterval(S.reloj); borrarSesion(); S.token = "";
    document.querySelectorAll(".velo").forEach(function (v) { v.remove(); });
    document.body.classList.remove("con-menu"); $("vApp").classList.add("oculto"); $("vAcceso").classList.remove("oculto"); mostrar("fIngreso");
  }
  $("btnSalir").addEventListener("click", function () { var t = S.token; O.api("cerrar", { token: t }).catch(function () {}); salirLocal(); O.aviso("Sesión cerrada."); });

  $("btnSalirMenu").addEventListener("click", function () { $("btnSalir").click(); });
  var PRIN = ["inicio", "agenda", "citas", "pacientes"];
  function ico(k) { return '<i><svg class="ico-p" aria-hidden="true"><use href="#p-' + String(k).toLowerCase().replace("resenas", "resenas") + '"/></svg></i>'; }
  function cerrarMas() { $("hojaMas").classList.remove("abierta"); $("btnMas").setAttribute("aria-expanded", "false"); }
  $("btnMas").addEventListener("click", function () { var a = $("hojaMas").classList.toggle("abierta"); this.setAttribute("aria-expanded", a ? "true" : "false"); });
  $("hojaMas").addEventListener("click", function (e) {
    var b = e.target.closest("[data-ir],[data-salir]");
    if (e.target === this || (!b && !e.target.closest("a"))) { if (e.target === this) cerrarMas(); return; }
    if (!b) { cerrarMas(); return; }
    cerrarMas(); if (b.hasAttribute("data-salir")) $("btnSalir").click(); else ir(b.getAttribute("data-ir"));
  });
  function entrar(res) {
    $("vAcceso").classList.add("oculto"); $("vApp").classList.remove("oculto");
    $("bQuien").textContent = S.nombre + " · " + S.rol; $("mQuien").textContent = S.nombre + " · " + S.rol;
    pintarBarra(res);
    document.body.classList.add("con-menu");
    $("pestanas").innerHTML = SECCIONES.filter(function (s) { return s[2] || dueno(); })
      .map(function (s) { return '<button type="button" data-s="' + s[0] + '"' + (PRIN.indexOf(s[0]) < 0 ? ' class="sec2"' : "") + '>' + ico(s[0]) + "<span>" + s[1] + "</span>" + (s[0] === "citas" ? '<span class="globo oculto" id="globoCitas"></span>' : "") + "</button>"; }).join("");
    $("hojaCaja").innerHTML = SECCIONES.filter(function (s) { return PRIN.indexOf(s[0]) < 0 && (s[2] || dueno()); })
      .map(function (s) { return '<button type="button" data-ir="' + s[0] + '">' + ico(s[0]) + "<span>" + s[1] + "</span></button>"; }).join("") +
      '<a href="index.html" target="_blank" rel="noopener">' + ico("ver") + "<span>Ver página</span></a>" +
      '<button type="button" data-salir="1" class="sal">' + ico("salir") + "<span>Salir</span></button>" +
      '<p class="nota centro" id="verPie" style="grid-column:1/-1;margin:4px 0 0">' + textoVersion() + "</p>";
    S.ultima = res.ultima_creada || "";
    clearInterval(S.reloj); S.reloj = setInterval(vigilar, 60000);
    ir(S.sec);
    seguro(pedir("lista", { pestana: "Servicios" }).then(function (r) { if (r.ok) S.servicios = r.datos; }));
  }
  function pintarBarra(res) {
    if (res.consultorio) { $("bConsultorio").textContent = res.consultorio; $("mConsultorio").textContent = res.consultorio; document.title = "Panel · " + res.consultorio; }
    var f = O.url(S.conf.favicon); if (f) { $("bLogo").src = f; $("mLogo").src = f; }
  }
  /* Aviso de citas nuevas (cada minuto) */
  function vigilar() {
    if (!S.token || document.hidden) return;
    pedir("resumen").then(function (r) {
      if (!r.ok) return;
      var d = r.datos;
      if (S.ultima !== null && d.ultima_creada && d.ultima_creada > S.ultima) {
        var g = $("globoCitas"); if (g) { g.textContent = "nueva"; g.classList.remove("oculto"); }
        O.aviso("Nueva cita" + (d.ultimas_web && d.ultimas_web.length ? " de " + d.ultimas_web.join(", ") : ""), "ok"); pitido();
        if (S.sec === "citas" || S.sec === "inicio") ir(S.sec);
      }
      S.ultima = d.ultima_creada || S.ultima;
    }).catch(function () {});
  }
  $("pestanas").addEventListener("click", function (e) { var b = e.target.closest("[data-s]"); if (b) ir(b.getAttribute("data-s")); });
  function ir(sec) {
    if (sec === "odo") { if (!dueno() || !S.pac) sec = "pacientes"; }
    else if (!SECCIONES.some(function (s) { return s[0] === sec && (s[2] || dueno()); })) sec = "inicio";
    S.sec = sec;
    var marca = sec === "odo" ? "pacientes" : sec; // el odontograma cuelga de Pacientes
    document.querySelectorAll("#pestanas button").forEach(function (b) { b.classList.toggle("activa", b.getAttribute("data-s") === marca); });
    $("btnMas").classList.toggle("activa", PRIN.indexOf(marca) < 0); cerrarMas();
    if (sec === "citas") { var g = $("globoCitas"); if (g) g.classList.add("oculto"); }
    $("sec").innerHTML = '<div class="cargando">Cargando…</div>';
    var f = { inicio: vInicio, agenda: vAgenda, citas: vCitas, pacientes: vPacientes, odo: vOdo, config: vConfig, usuarios: vUsuarios, papelera: vPapelera, bitacora: vBitacora, cuenta: vCuenta }[sec] || function () { return vLista(sec); };
    seguro(Promise.resolve().then(f));
    window.scrollTo(0, 0);
  }

  /* ================= Inicio ================= */
  var instalarApp = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); instalarApp = e; var b = $("btnApp"); if (b) b.classList.remove("oculto"); });
  function vInicio() {
    var man = O.sumarDias(hoy(), 1);
    return Promise.all([pedir("resumen"), pedir("citas", { desde: hoy(), hasta: hoy() }), pedir("citas", { desde: man, hasta: man })]).then(function (x) {
      var r = x[0].datos || {}, citas = (x[1].datos || []).filter(function (c) { return c.estado !== "Cancelada"; });
      var manana = (x[2].datos || []).filter(function (c) { return c.estado === "Pendiente" || c.estado === "Confirmada"; });
      var faltan = manana.filter(function (c) { return !c.recordado; }).length;
      pintarBarra(r);
      var ahora = new Date(), hh = ("0" + ahora.getHours()).slice(-2) + ":" + ("0" + ahora.getMinutes()).slice(-2);
      var saludo = ahora.getHours() < 12 ? "Buenos días" : ahora.getHours() < 19 ? "Buenas tardes" : "Buenas noches";
      var prox = citas.filter(function (c) { return (c.estado === "Pendiente" || c.estado === "Confirmada") && String(c.hora) >= hh; })[0];
      var avs = (r.avisos || []);
      $("sec").innerHTML = '<div class="cabeza"><div class="saludo"><h2>' + saludo + ", " + esc(String(S.nombre).split(" ")[0]) + '</h2><small>' + esc(fecha(hoy())) + '</small></div><button class="btn btn-p" id="btnNueva">+ Nueva cita</button><button class="btn btn-g" id="btnEnlace">Enlace de citas</button><button class="btn btn-g oculto" id="btnApp">Instalar como app</button></div>' +
        '<button type="button" class="buscador-falso" id="btnBuscarP"><svg class="ico-p" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Buscar paciente</span></button>' +
        (prox ? '<div class="proxima"><small>Próxima cita</small><div class="proxima-fila"><b>' + esc(prox.hora) + '</b><div><strong>' + esc(prox.nombre) + '</strong><span>' + esc(prox.servicio || "") + '</span></div>' + (O.wa(prox.celular) ? '<button type="button" class="btn btn-wa btn-peq" id="btnProxWa"><svg class="ico-p" aria-hidden="true"><use href="#p-wa"/></svg>WhatsApp</button>' : "") + "</div></div>" : "") +
        '<div class="cifras"><div class="cifra"><b>' + (r.hoy || 0) + '</b><span>Citas de hoy</span></div><div class="cifra"><b>' + (r.pendientes || 0) + '</b><span>Por confirmar</span></div><div class="cifra"><b>' + (r.semana || 0) + "</b><span>Próximos 7 días</span></div></div>" +
        (avs.length ? '<div class="tarjeta listo-lista"><h3>Deja tu consultorio listo</h3>' + avs.map(function (a) { return '<div class="check"><b class="no"></b><span>' + esc(a) + "</span></div>"; }).join("") + (dueno() ? '<button type="button" class="btn btn-g btn-peq" id="btnIrConf">Ir a Configuración</button>' : "") + "</div>" : "") +
        '<div class="tarjeta"><h3>Hoy</h3>' + (citas.length ? '<div id="listaHoy"></div>' : '<div class="vacio-lindo">Hoy no hay citas. Toca «+ Nueva cita» o comparte tu enlace de citas.</div>') + "</div>" +
        (manana.length ? '<div class="tarjeta"><h3>Recordar citas de mañana · ' + esc(fecha(man)) + '</h3><p class="nota">' + (faltan ? (faltan === 1 ? "Falta 1" : "Faltan " + faltan) + " por recordar. Toca «Recordar»: se abre WhatsApp con el mensaje listo y queda anotado." : "✓ Ya recordaste todas las citas de mañana.") + '</p><div id="listaManana"></div></div>' : "");
      if (prox && $("btnProxWa")) $("btnProxWa").onclick = function () { window.open(O.wa(prox.celular, textoWa("", prox)), "_blank", "noopener"); };
      if ($("btnIrConf")) $("btnIrConf").onclick = function () { ir("config"); };
      if (citas.length) pintarCitas($("listaHoy"), citas, false);
      if (manana.length) pintarCitas($("listaManana"), manana, false);
      $("btnNueva").onclick = function () { modalCita(null); };
      if ($("btnBuscarP")) $("btnBuscarP").onclick = function () { buscarPaciente(); };
      $("btnEnlace").onclick = enlaceCitas;
      if (instalarApp) $("btnApp").classList.remove("oculto");
      $("btnApp").onclick = function () { if (instalarApp) { instalarApp.prompt(); instalarApp = null; $("btnApp").classList.add("oculto"); } };
    });
  }

  /* ================= Citas ================= */
  function vCitas() {
    var h = hoy(), q = {};
    if (S.filtro === "hoy") q = { desde: h, hasta: h };
    else if (S.filtro === "proximas") q = { desde: h };
    else if (S.filtro === "pendientes") q = { desde: h, estado: "Pendiente" };
    else if (S.filtro === "pasadas") q = { hasta: O.sumarDias(h, -1) };
    else if (S.filtro === "fecha" && S.fecha) q = { desde: S.fecha, hasta: S.fecha };
    return pedir("citas", q).then(function (r) {
      if (!r.ok) throw new Error(r.mensaje);
      var l = r.datos || []; if (S.filtro === "pasadas") l.reverse();
      var chips = [["hoy", "Hoy"], ["proximas", "Próximas"], ["pendientes", "Por confirmar"], ["pasadas", "Pasadas"], ["todas", "Todas"]];
      $("sec").innerHTML = '<div class="cabeza"><h2>Citas</h2><button class="btn btn-g btn-peq" id="btnAct">Actualizar</button>' + (dueno() ? '<button class="btn btn-g btn-peq" id="btnCsv">Descargar (Excel)</button>' : "") + '<button class="btn btn-p" id="btnNueva">+ Nueva cita</button></div>' +
        '<div class="filtros">' + chips.map(function (c) { return '<button type="button" class="chip' + (S.filtro === c[0] ? " sel" : "") + '" data-f="' + c[0] + '">' + c[1] + "</button>"; }).join("") +
        '<input type="date" id="fFecha" value="' + esc(S.filtro === "fecha" ? S.fecha : "") + '" aria-label="Ver un día"><input id="cBuscar" class="buscar" placeholder="Buscar paciente o celular…" value="' + esc(S.buscar) + '" aria-label="Buscar"></div><div id="listaCitas"></div>';
      var filtrar = function () {
        var t = S.buscar.toLowerCase().trim(), n = O.soloNum(t);
        return l.filter(function (c) { return !t || String(c.nombre).toLowerCase().indexOf(t) >= 0 || (n.length >= 3 && O.soloNum(c.celular).indexOf(n) >= 0) || String(c.id).toLowerCase() === t; });
      };
      pintarCitas($("listaCitas"), filtrar(), true);
      $("cBuscar").oninput = function () { S.buscar = this.value; pintarCitas($("listaCitas"), filtrar(), true); };
      if ($("btnCsv")) $("btnCsv").onclick = function () {
        var f = filtrar(); if (!f.length) return O.aviso("No hay citas para descargar con este filtro.", "error");
        descargarCsv("citas-" + hoy() + ".csv", [["Fecha", "Hora", "Minutos", "Paciente", "Celular", "Correo", "Servicio", "Estado", "Origen", "Nota", "Motivo", "Recordada", "Código"]].concat(f.map(function (c) {
          return [c.fecha, c.hora, c.duracion_min, c.nombre, c.celular, c.correo, c.servicio, c.estado, c.origen, c.nota, c.motivo, c.recordado, c.id];
        })));
        O.aviso("Descargadas " + f.length + " citas.", "ok");
      };
      $("btnNueva").onclick = function () { modalCita(null); };
      $("btnAct").onclick = function () { ir("citas"); };
      $("sec").querySelector(".filtros").onclick = function (e) { var b = e.target.closest("[data-f]"); if (b) { S.filtro = b.getAttribute("data-f"); ir("citas"); } };
      $("fFecha").onchange = function () { if (this.value) { S.filtro = "fecha"; S.fecha = this.value; ir("citas"); } };
    });
  }
  function pintarCitas(caja, l, agrupar) {
    if (!l.length) { caja.innerHTML = '<div class="vacio">No hay citas con este filtro.</div>'; return; }
    var html = [], ult = "";
    l.forEach(function (c, i) {
      if (agrupar && c.fecha !== ult) { html.push('<div class="dia-grupo">' + esc(fecha(c.fecha)) + "</div>"); ult = c.fecha; }
      var a = [];
      if (c.estado === "Pendiente") a.push(["confirmar", "✓ Confirmar", "btn-ok"]);
      if (c.estado === "Confirmada") a.push(["Atendida", "Atendida", "btn-g"], ["No asistió", "No asistió", "btn-g"]);
      if (c.estado === "Pendiente" || c.estado === "Confirmada") a.push(["cambiar", "Cambiar", "btn-g"], ["cancelar", "Cancelar", "btn-mal"]);
      else a.push(["Pendiente", "Reabrir", "btn-g"]);
      if (O.wa(c.celular) && (c.estado === "Pendiente" || c.estado === "Confirmada") && c.fecha > hoy()) a.push(["recordar", c.recordado ? "✓ Recordada" : "Recordar", c.recordado ? "btn-g" : "btn-wa"]);
      if (O.wa(c.celular)) a.push(["wa", "WhatsApp", "btn-wa"]);
      if (dueno() && (c.estado === "Cancelada" || c.estado === "No asistió")) a.push(["eliminar", "Eliminar", "btn-mal"]);
      html.push('<div class="cita e-' + esc(c.estado.replace(/\s/g, "")) + '" data-i="' + i + '"><div class="hora">' + esc(c.hora) + "<small>" + esc(c.duracion_min || "") + ' min</small></div><div class="quien"><b>' + esc(c.nombre) + "</b><span>" + esc(c.servicio || "Consulta") + " · " + esc(c.celular) + "</span>" +
        (c.nota ? "<span>Nota: " + esc(c.nota) + "</span>" : "") + (c.motivo ? "<span>Motivo: " + esc(c.motivo) + "</span>" : "") +
        '<span class="estado ' + esc(c.estado) + '">' + esc(c.estado) + "</span> <span class=\"nota\" style=\"display:inline\">· " + esc(c.origen || "") + '</span></div><div class="acciones">' +
        a.map(function (x) { return '<button type="button" class="btn btn-peq ' + x[2] + '" data-a="' + esc(x[0]) + '">' + esc(x[1]) + "</button>"; }).join("") + "</div></div>");
    });
    caja.innerHTML = html.join("");
    caja.onclick = function (e) {
      var b = e.target.closest("[data-a]"); if (!b) return;
      var c = l[Number(b.closest("[data-i]").getAttribute("data-i"))];
      accionCita(b.getAttribute("data-a"), c, b);
    };
  }
  function textoWa(tipo, c, motivo) {
    var n = String(c.nombre || "").split(" ")[0], k = S.conf.consultorio || "el consultorio", f = fecha(c.fecha).toLowerCase() + " a las " + c.hora;
    if (tipo === "confirmar") return "Hola " + n + ", te confirmamos tu cita en " + k + " el " + f + ". ¡Te esperamos!";
    if (tipo === "cambiar") return "Hola " + n + ", tu cita en " + k + " quedó para el " + f + ". Si no puedes asistir, avísanos por aquí.";
    if (tipo === "recordar") return "Hola " + n + ", te recordamos tu cita en " + k + " " + (c.fecha === O.sumarDias(hoy(), 1) ? "mañana, " : "el ") + f + ". Si no puedes asistir, avísanos por aquí para darte otra hora. ¡Te esperamos!";
    if (tipo === "cancelar") return "Hola " + n + ", tu cita del " + f + " en " + k + " fue cancelada" + (motivo ? " (" + motivo + ")" : "") + ". Escríbenos y te damos otra hora.";
    return "Hola " + n + ", te escribimos de " + k + " por tu cita del " + f + ".";
  }
  function avisarPaciente(tipo, c, motivo, titulo) {
    var w = O.wa(c.celular, textoWa(tipo, c, motivo));
    if (!w) return O.aviso(titulo, "ok");
    ventana(titulo, "<p>¿Quieres avisarle al paciente por WhatsApp?</p><p class=\"nota\">" + esc(textoWa(tipo, c, motivo)) + "</p>", [{ t: "Ahora no" }, { t: "Avisar por WhatsApp", cls: "btn-wa", href: w }]);
  }
  function accionCita(a, c, b) {
    if (a === "wa") { window.open(O.wa(c.celular, textoWa("", c)), "_blank", "noopener"); return; }
    if (a === "recordar") {
      window.open(O.wa(c.celular, textoWa("recordar", c)), "_blank", "noopener"); // se abre en el mismo toque (el celular no lo bloquea)
      ocupado(b, true, "…");
      return seguro(pedir("recordatorio", { id: c.id }).then(function (r) { ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error"); c.recordado = r.recordado; b.textContent = "✓ Recordada"; b.className = "btn btn-peq btn-g"; O.aviso("Recordatorio anotado.", "ok"); }));
    }
    if (a === "cambiar") return modalCita(c);
    if (a === "eliminar") return confirmar("¿Mandar la cita de " + c.nombre + " a la papelera?", "Sí, a la papelera", "btn-mal").then(function (si) {
      if (si) seguro(pedir("eliminarCita", { id: c.id }).then(function (r) { O.aviso(r.ok ? "Cita enviada a la papelera." : r.mensaje, r.ok ? "ok" : "error"); if (r.ok) ir(S.sec); }));
    });
    if (a === "cancelar") return pedirTexto("Cancelar la cita de " + c.nombre, "Motivo (opcional)", "").then(function (m) {
      if (m === null) return;
      ocupado(b, true, "…");
      seguro(pedir("estadoCita", { id: c.id, estado: "Cancelada", motivo: m }).then(function (r) {
        ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error");
        ir(S.sec); avisarPaciente("cancelar", c, m, "Cita cancelada");
      }));
    });
    var estado = a === "confirmar" ? "Confirmada" : a;
    ocupado(b, true, "…");
    seguro(pedir("estadoCita", { id: c.id, estado: estado }).then(function (r) {
      ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error");
      ir(S.sec);
      if (a === "confirmar") avisarPaciente("confirmar", c, "", "Cita confirmada"); else O.aviso("Cita marcada: " + estado + ".", "ok");
    }));
  }
  function modalCita(c, pre) {
    var nueva = !c; c = c || Object.assign({ fecha: hoy(), hora: "", servicio_id: "", nombre: "", celular: "", correo: "", nota: "" }, pre || {});
    var cuerpo = '<div class="campo"><label class="et" for="mServ">Servicio</label><select id="mServ"><option value="">Consulta o valoración general</option>' +
      S.servicios.filter(function (s) { return s.activo !== "no" || s.id === c.servicio_id; }).map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === c.servicio_id ? " selected" : "") + ">" + esc(s.nombre) + " · " + esc(s.duracion_min || 30) + " min</option>"; }).join("") + "</select></div>" +
      '<div class="fila2"><div class="campo"><label class="et" for="mFecha">Día</label><input type="date" id="mFecha" value="' + esc(c.fecha) + '"></div>' +
      '<div class="campo"><label class="et" for="mHora">Hora</label><input type="time" id="mHora" step="300" value="' + esc(c.hora) + '"></div></div>' +
      '<div class="campo"><span class="et">Horas libres de ese día</span><div class="horas-chips" id="mHoras"></div><small>Toca una hora libre o escribe otra arriba.</small></div>' +
      '<div class="fila2"><div class="campo"><label class="et" for="mNombre">Paciente</label><input id="mNombre" maxlength="100" value="' + esc(c.nombre) + '"></div>' +
      '<div class="campo"><label class="et" for="mCel">Celular</label><input id="mCel" type="tel" maxlength="20" value="' + esc(c.celular) + '"></div></div>' +
      '<div class="campo"><label class="et" for="mNota">Nota</label><input id="mNota" maxlength="300" value="' + esc(c.nota) + '"></div>' +
      (nueva ? '<label class="recordar"><input type="checkbox" id="mConf" checked> Dejarla confirmada</label>' : "");
    var m = ventana(nueva ? "Nueva cita" : "Cambiar cita de " + c.nombre, cuerpo, [{ t: "Volver" }, { t: nueva ? "Guardar cita" : "Guardar cambio", cls: "btn-p", fn: function (cerrar, b) { guardar(false, cerrar, b); } }]);
    var v = m.v, q = function (s) { return v.querySelector(s); };
    /* 1.7.0 · el correo viaja con SU celular: si cambian el número, el correo del otro paciente no se arrastra */
    var corr = c.correo || "", celCorr = c.celular || "";
    if (nueva && window.ODONTO_BUSCAR) sugerirPacientes(v, function (p) { corr = p.correo || ""; celCorr = p.celular || ""; });
    function horas() {
      var caja = q("#mHoras"); if (!q("#mFecha").value) { caja.innerHTML = ""; return; }
      caja.innerHTML = '<span class="nota">Buscando…</span>';
      pedir("horas", { fecha: q("#mFecha").value, servicio_id: q("#mServ").value, ignorar: c.id || "" }).then(function (r) {
        var l = (r.ok && r.datos) || [];
        caja.innerHTML = l.length ? l.map(function (h) { return '<button type="button" data-h="' + esc(h) + '"' + (h === q("#mHora").value ? ' class="sel"' : "") + ">" + esc(h) + "</button>"; }).join("") : '<span class="nota">Sin horas libres en el horario de ese día (puedes escribir otra hora).</span>';
      }).catch(function () { caja.innerHTML = ""; });
    }
    q("#mHoras").onclick = function (e) { var b = e.target.closest("[data-h]"); if (!b) return; q("#mHora").value = b.getAttribute("data-h"); this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("sel", x === b); }); };
    q("#mFecha").onchange = horas; q("#mServ").onchange = horas;
    horas();
    function guardar(forzar, cerrar, b) {
      var d = { id: c.id || "", fecha: q("#mFecha").value, hora: q("#mHora").value, servicio_id: q("#mServ").value, nombre: q("#mNombre").value.trim(), celular: q("#mCel").value.trim(), correo: (O.soloNum(q("#mCel").value).slice(-9) === O.soloNum(celCorr).slice(-9) ? corr : ""), nota: q("#mNota").value.trim(), forzar: forzar };
      if (nueva) d.estado = q("#mConf").checked ? "Confirmada" : "Pendiente";
      if (!d.fecha || !d.hora) return O.aviso("Elige el día y la hora.", "error");
      if (d.nombre.length < 2) return O.aviso("Escribe el nombre del paciente.", "error");
      ocupado(b, true);
      seguro(pedir("guardarCita", d).then(function (r) {
        ocupado(b, false);
        if (!r.ok && r.conflicto) return confirmar(r.mensaje, "Guardar de todos modos").then(function (si) { if (si) guardar(true, cerrar, b); });
        if (!r.ok) return O.aviso(r.mensaje, "error");
        cerrar(); ir(S.sec === "inicio" || S.sec === "pacientes" || S.sec === "agenda" ? S.sec : "citas");
        var cita = Object.assign({}, c, d);
        if (r.aviso) O.aviso(r.aviso, "error");
        if (!nueva && (c.fecha !== d.fecha || c.hora !== d.hora)) avisarPaciente("cambiar", cita, "", "Cita cambiada");
        else if (nueva && d.estado === "Confirmada") avisarPaciente("confirmar", cita, "", "Cita guardada");
        else if (!r.aviso) O.aviso("Cita guardada.", "ok");
      }).catch(function (e) { ocupado(b, false); throw e; }));
    }
  }

  /* ================= 1.4.0 · Enlace de citas (como IASYN Médico 2.9.1) ================= */
  function enlaceCitasUrl() {
    var u = new URL("cita.html", location.href); u.search = O.CFG.Q || ""; u.hash = "";
    return u.href;
  }
  function enlaceCitas() {
    var u = enlaceCitasUrl(), nom = S.conf.consultorio || "nuestro consultorio";
    var msg = "Agende su cita en " + nom + " aquí: " + u;
    var m = ventana("Enlace de citas", '<p class="nota">Comparte este enlace: el paciente elige el día y la hora en el calendario.</p><div class="enlace-caja" id="enlaceTexto">' + esc(u) + "</div>",
      [{ t: "Copiar", fn: function (cerrar, b) {
        var listo = function () { b.textContent = "✓ Enlace copiado"; b.className = "btn btn-ok"; setTimeout(function () { b.textContent = "Copiar"; b.className = "btn btn-g"; }, 2500); };
        var viejo = function () { var t = document.createElement("textarea"); t.value = u; t.setAttribute("readonly", ""); t.style.position = "absolute"; t.style.left = "-9999px"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (e) {} t.remove(); listo(); };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(u).then(listo, viejo); else viejo();
      } }, { t: "WhatsApp", cls: "btn-wa", href: "https://wa.me/?text=" + encodeURIComponent(msg) }]);
    m.v.classList.add("abajo");
    m.v.addEventListener("click", function (e) { if (e.target === m.v) m.cerrar(); }); // tocar afuera cierra
    return m;
  }

  /* ================= 1.4.0 · Agenda del día en bloques ================= */
  function vAgenda() {
    var f = S.diaAgenda || hoy(); S.diaAgenda = f;
    return Promise.all([pedir("citas", { desde: f, hasta: f }), pedir("bloqueos", { desde: f, hasta: f }).catch(function () { return { ok: false }; }), pedir("excepciones", { desde: f, hasta: f }).catch(function () { return { ok: false }; })]).then(function (x) {
      var conExc = !!(x[2] && x[2].ok), exc = conExc ? (x[2].datos || []).filter(function (e) { return e.fecha === f; }).pop() : null; // 1.6.0: horario especial de este día
      var citas = (x[0].datos || []).filter(function (c) { return c.estado !== "Cancelada"; });
      var conBloqueos = !!(x[1] && x[1].ok), bloqueos = conBloqueos ? (x[1].datos || []) : [];
      var conf = S.conf, paso = Math.max(5, Number(conf.cita_minutos) || 30), aMin = function (h) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(h || "")); return m ? +m[1] * 60 + +m[2] : -1; };
      var aHora = function (m) { return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2); };
      var rg = exc ? (exc.tipo === "cerrado" ? [] : O.rangos(exc.rangos)) : O.rangos(conf["horario_" + O.diaSemana(f)]), cerrado = !rg.length || String(conf.dias_cerrados || "").indexOf(f) >= 0;
      var ocup = citas.map(function (c) { var i = aMin(c.hora); return [i, i + (Number(c.duracion_min) || paso)]; })
        .concat(bloqueos.map(function (b) { return [aMin(b.desde), aMin(b.hasta)]; }));
      var ahoraMin = f === hoy() ? (function () { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); })() : -1;
      var filas = [];
      citas.forEach(function (c) { filas.push({ t: aMin(c.hora), tipo: "cita", c: c }); });
      bloqueos.forEach(function (b) { filas.push({ t: aMin(b.desde), tipo: "bloq", b: b }); });
      var libres = 0;
      if (!cerrado) rg.forEach(function (r) {
        for (var t = aMin(r[0]); t + paso <= aMin(r[1]); t += paso) {
          if (ocup.some(function (o) { return t < o[1] && t + paso > o[0]; })) continue;
          var paso2 = f < hoy() || (ahoraMin >= 0 && t < ahoraMin);
          if (!paso2) libres++;
          filas.push({ t: t, tipo: paso2 ? "paso" : "libre" });
        }
      });
      filas.sort(function (a, b) { return a.t - b.t || (a.tipo === "cita" ? -1 : 1); });
      $("sec").innerHTML = '<div class="cabeza"><h2>Agenda</h2><button class="btn btn-p" id="btnNueva">+ Nueva cita</button><button class="btn btn-g" id="btnEnlace">Enlace de citas</button>' + (conExc ? '<button class="btn btn-g" id="btnDisp">Disponibilidad</button>' : "") + (conBloqueos ? '<button class="btn btn-g" id="btnBloqVarias">Bloquear horas</button>' : "") + "</div>" +
        '<div class="ag-nav"><button type="button" class="btn btn-g" id="agAnt" aria-label="Día anterior">‹</button><div class="ag-dia"><b>' + esc(fecha(f)) + "</b>" + (f === hoy() ? "<small>Hoy</small>" : '<button type="button" class="btn-link" id="agHoy">Ir a hoy</button>') + '</div><input type="date" id="agFecha" value="' + esc(f) + '" aria-label="Elegir día"><button type="button" class="btn btn-g" id="agSig" aria-label="Día siguiente">›</button></div>' +
        '<div class="cifras"><div class="cifra"><b>' + citas.length + '</b><span>Citas</span></div><div class="cifra"><b>' + libres + '</b><span>Horas libres</span></div><div class="cifra"><b>' + bloqueos.length + "</b><span>Bloqueos</span></div></div>" +
        (exc ? '<p class="nota centro horario-especial">Horario especial de este día: ' + esc(exc.tipo === "cerrado" ? "sin atención" : exc.rangos) + (exc.motivo ? " · " + esc(exc.motivo) : "") + '. <button type="button" class="btn-link" id="agNormal">Volver al horario normal</button></p>' : "") +
        (cerrado && !exc ? '<p class="nota centro">' + (rg.length ? "Este día está marcado sin atención (Configuración › días sin atención)." : "Este día no atiendes según tu horario.") + "</p>" : "") +
        '<div class="agenda" id="agLista">' + (filas.length ? "" : '<div class="vacio">Sin citas para este día.</div>') + "</div>" +
        '<p class="nota centro">Toca «+ Agendar» en una hora libre para guardar la cita de quien llamó' + (conBloqueos ? ", o «Bloquear» para cerrar esa hora" : "") + ". Desliza a los lados para cambiar de día.</p>";
      var lista = $("agLista");
      filas.forEach(function (r) {
        var d = document.createElement("div");
        if (r.tipo === "cita") { pintarCitas(d, [r.c], false); d.className = "ag-cita"; }
        else if (r.tipo === "bloq") { d.className = "ag-fila ag-bloq"; d.innerHTML = '<div class="hora">' + esc(r.b.desde) + "<small>hasta " + esc(r.b.hasta) + '</small></div><div class="quien"><b>Bloqueado</b><span>' + esc(r.b.motivo || "Sin atención") + '</span></div><div class="acciones"><button type="button" class="btn btn-peq btn-g" data-ag="quitar" data-id="' + esc(r.b.id) + '">Quitar bloqueo</button></div>'; }
        else if (r.tipo === "libre") { d.className = "ag-fila ag-libre"; d.innerHTML = '<div class="hora">' + aHora(r.t) + '</div><div class="quien"><b>Libre</b></div><div class="acciones"><button type="button" class="btn btn-peq btn-p" data-ag="nueva" data-h="' + aHora(r.t) + '">+ Agendar</button>' + (conBloqueos ? '<button type="button" class="btn btn-peq btn-g" data-ag="bloquear" data-h="' + aHora(r.t) + '" aria-label="Bloquear ' + aHora(r.t) + '">Bloquear</button>' : "") + "</div>"; }
        else { d.className = "ag-fila ag-paso"; d.innerHTML = '<div class="hora">' + aHora(r.t) + '</div><div class="quien"><span>Hora pasada</span></div>'; }
        lista.appendChild(d);
      });
      lista.addEventListener("click", function (e) {
        var b = e.target.closest("[data-ag]"); if (!b) return;
        var a = b.getAttribute("data-ag");
        if (a === "nueva") return modalCita(null, { fecha: f, hora: b.getAttribute("data-h") });
        if (a === "bloquear") { var h = b.getAttribute("data-h"); return bloquearHoras(f, h, aHora(aMin(h) + paso)); }
        if (a === "quitar") return confirmar("¿Quitar este bloqueo? La hora vuelve a estar libre para los pacientes.", "Sí, quitar").then(function (si) {
          if (si) seguro(pedir("quitarBloqueo", { id: b.getAttribute("data-id") }).then(function (r) { O.aviso(r.ok ? "Bloqueo quitado." : r.mensaje, r.ok ? "ok" : "error"); if (r.ok) ir("agenda"); }));
        });
      });
      var mover = function (n) { S.diaAgenda = O.sumarDias(f, n); ir("agenda"); };
      $("agAnt").onclick = function () { mover(-1); }; $("agSig").onclick = function () { mover(1); };
      if ($("agHoy")) $("agHoy").onclick = function () { S.diaAgenda = hoy(); ir("agenda"); };
      $("agFecha").onchange = function () { if (/^\d{4}-\d{2}-\d{2}$/.test(this.value)) { S.diaAgenda = this.value; ir("agenda"); } };
      $("btnNueva").onclick = function () { modalCita(null, { fecha: f }); };
      $("btnEnlace").onclick = enlaceCitas;
      if ($("btnBloqVarias")) $("btnBloqVarias").onclick = function () { bloquearHoras(f, "", ""); };
      if ($("btnDisp")) $("btnDisp").onclick = function () { modalDisponibilidad(f); };
      if ($("agNormal")) $("agNormal").onclick = function () {
        confirmar("¿Volver al horario normal de este día?", "Sí, volver").then(function (si) {
          if (si) seguro(pedir("quitarExcepcion", { id: exc.id }).then(function (r) { O.aviso(r.ok ? "Listo: ese día vuelve a su horario normal." : r.mensaje, r.ok ? "ok" : "error"); if (r.ok) ir("agenda"); }));
        });
      };
      var x0 = null, y0 = null;
      lista.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      lista.addEventListener("touchend", function (e) {
        if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) mover(dx < 0 ? 1 : -1);
      }, { passive: true });
    });
  }
  /* ================= 1.6.0 · Disponibilidad de días puntuales ================= */
  var MESES_D = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function modalDisponibilidad(f0) {
    var sel = {}, mes = f0.slice(0, 7), tocado = false, especiales = {}, opcion = "man", h0 = hoy(); sel[f0] = 1;
    var cuerpo = '<p class="nota">Elige los días y el horario de esos días. Reemplaza al horario normal solo en esas fechas; las citas ya agendadas no se borran.</p>' +
      '<div class="campo"><span class="et">1. Días</span><div class="cal-disp" id="dCal"></div></div>' +
      '<div class="campo"><span class="et">2. Horario de esos días</span><div class="chips" id="dOp">' +
      [["man", "Mañana"], ["tar", "Tarde"], ["tod", "Todo el día"], ["otro", "Otro horario"], ["no", "No atiendo"]].map(function (o) { return '<button type="button" class="chip' + (o[0] === opcion ? " on" : "") + '" data-op="' + o[0] + '">' + o[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="fila2" id="dHoras"><div class="campo"><label class="et" for="dMd">Mañana desde</label><input type="time" id="dMd" value="09:00"></div><div class="campo"><label class="et" for="dMh">hasta</label><input type="time" id="dMh" value="13:00"></div></div>' +
      '<div class="fila2" id="dHoras2"><div class="campo"><label class="et" for="dTd">Tarde desde (opcional)</label><input type="time" id="dTd"></div><div class="campo"><label class="et" for="dTh">hasta</label><input type="time" id="dTh"></div></div>' +
      '<div class="campo"><label class="et" for="dMotivo">Motivo (solo lo ves tú, opcional)</label><input id="dMotivo" maxlength="120" placeholder="Ej.: atiendo en otra clínica"></div>' +
      '<div class="campo" id="dLista"></div>';
    var m = ventana("Disponibilidad", cuerpo, [{ t: "Volver" }, { t: "Guardar disponibilidad", cls: "btn-p", fn: function (cerrar, b, v) {
      var q = function (i) { return v.querySelector(i); }, dias = Object.keys(sel).sort();
      if (!dias.length) return O.aviso("Elige al menos un día.", "error");
      var datos = { fechas: dias, tipo: opcion === "no" ? "cerrado" : "horario", motivo: q("#dMotivo").value.trim() };
      if (opcion !== "no") {
        var tr = [], par = function (a, z) { var d = q(a).value, h = q(z).value; if (d || h) tr.push(d + "-" + h); };
        par("#dMd", "#dMh"); par("#dTd", "#dTh");
        if (!tr.length || tr.some(function (t) { var p = t.split("-"); return !p[0] || !p[1] || p[1] <= p[0]; })) return O.aviso("Revisa el horario: cada tramo necesita hora de inicio y de fin, y el fin debe ser mayor.", "error");
        datos.rangos = tr.join(", ");
      }
      ocupado(b, true);
      seguro(pedir("guardarExcepcion", datos).then(function (r) {
        ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error");
        tocado = false; cerrar(); O.aviso(r.dias === 1 ? "Disponibilidad guardada para 1 día." : "Disponibilidad guardada para " + r.dias + " días.", "ok"); ir("agenda");
      }).catch(function (e) { ocupado(b, false); throw e; }));
    } }], { sucio: function () { return tocado; } });
    var v = m.v, q = function (i) { return v.querySelector(i); };
    var pintarCal = function () {
      var primero = mes + "-01", desfase = O.diaSemana(primero) - 1, hay = 0, celdas = "";
      for (var i = 0; i < desfase; i++) celdas += "<span></span>";
      for (var f = primero; f.slice(0, 7) === mes; f = O.sumarDias(f, 1)) {
        var pasado = f < h0;
        celdas += '<button type="button" class="dia-d' + (sel[f] ? " sel" : "") + (especiales[f] ? " esp" : "") + '" data-f="' + f + '"' + (pasado ? " disabled" : "") + ' aria-pressed="' + (sel[f] ? "true" : "false") + '">' + Number(f.slice(8)) + "</button>"; hay++;
      }
      var y = mes.slice(0, 4), mm = Number(mes.slice(5)) - 1;
      q("#dCal").innerHTML = '<div class="cal-cab"><button type="button" class="btn btn-g" data-mes="-1" aria-label="Mes anterior">‹</button><b>' + MESES_D[mm] + " " + y + '</b><button type="button" class="btn btn-g" data-mes="1" aria-label="Mes siguiente">›</button></div>' +
        '<div class="cal-sem">' + ["L", "M", "M", "J", "V", "S", "D"].map(function (d) { return "<span>" + d + "</span>"; }).join("") + '</div><div class="cal-dias">' + celdas + "</div>" +
        '<small>' + Object.keys(sel).length + (Object.keys(sel).length === 1 ? " día elegido" : " días elegidos") + ". Los días con punto ya tienen un horario especial.</small>";
    };
    var pintarLista = function () {
      var ks = Object.keys(especiales).sort();
      q("#dLista").innerHTML = ks.length ? '<span class="et">Días con horario especial</span>' + ks.map(function (k) { var e = especiales[k]; return '<div class="exc-fila"><span><b>' + esc(fechaCorta(e.fecha)) + "</b> · " + esc(e.tipo === "cerrado" ? "sin atención" : e.rangos) + (e.motivo ? " · " + esc(e.motivo) : "") + '</span><button type="button" class="btn btn-peq btn-sutil" data-quitar="' + esc(e.id) + '">Quitar</button></div>'; }).join("") : "";
    };
    var ajustar = function () {
      var no = opcion === "no", otro = opcion === "otro";
      q("#dHoras").classList.toggle("oculto", no); q("#dHoras2").classList.toggle("oculto", no);
      var pon = function (id, val) { q(id).value = val; };
      if (opcion === "man") { pon("#dMd", "09:00"); pon("#dMh", "13:00"); pon("#dTd", ""); pon("#dTh", ""); }
      else if (opcion === "tar") { pon("#dMd", "15:00"); pon("#dMh", "18:00"); pon("#dTd", ""); pon("#dTh", ""); }
      else if (opcion === "tod") { pon("#dMd", "09:00"); pon("#dMh", "13:00"); pon("#dTd", "15:00"); pon("#dTh", "18:00"); }
      q("#dOp").querySelectorAll("[data-op]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-op") === opcion); });
    };
    v.addEventListener("click", function (e) {
      var d = e.target.closest("[data-f]"), mm = e.target.closest("[data-mes]"), o = e.target.closest("[data-op]"), x = e.target.closest("[data-quitar]");
      if (d && !d.disabled) { var k = d.getAttribute("data-f"); if (sel[k]) delete sel[k]; else sel[k] = 1; tocado = true; pintarCal(); }
      else if (mm) { var p = mes.split("-"), t = new Date(Date.UTC(+p[0], +p[1] - 1 + Number(mm.getAttribute("data-mes")), 1)); mes = t.toISOString().slice(0, 7); pintarCal(); }
      else if (o) { opcion = o.getAttribute("data-op"); tocado = true; ajustar(); }
      else if (x) seguro(pedir("quitarExcepcion", { id: x.getAttribute("data-quitar") }).then(function (r) { O.aviso(r.ok ? "Ese día vuelve a su horario normal." : r.mensaje, r.ok ? "ok" : "error"); if (r.ok) { tocado = false; m.cerrar(); ir("agenda"); } }));
    });
    pintarCal(); ajustar();
    seguro(pedir("excepciones", { desde: h0 }).then(function (r) { (r.datos || []).forEach(function (e) { especiales[e.fecha] = e; }); pintarCal(); pintarLista(); }));
  }
  function bloquearHoras(f, desde, hasta) {
    var cuerpo = '<div class="campo"><label class="et" for="bFecha">Día</label><input type="date" id="bFecha" value="' + esc(f) + '"></div>' +
      '<div class="fila2"><div class="campo"><label class="et" for="bDesde">Desde</label><input type="time" id="bDesde" step="300" value="' + esc(desde) + '"></div><div class="campo"><label class="et" for="bHasta">Hasta</label><input type="time" id="bHasta" step="300" value="' + esc(hasta) + '"></div></div>' +
      '<div class="campo"><label class="et" for="bMotivo">Motivo (solo lo ves tú)</label><input id="bMotivo" maxlength="120" placeholder="Reunión, emergencia, almuerzo…"></div><p class="nota">Esas horas no salen libres en la página de citas.</p>';
    ventana("Bloquear horas", cuerpo, [{ t: "Volver" }, { t: "Bloquear", cls: "btn-p", fn: function (cerrar, b, v) {
      var q = function (s) { return v.querySelector(s).value; };
      if (!q("#bFecha") || !q("#bDesde") || !q("#bHasta")) return O.aviso("Elige el día y las horas.", "error");
      if (q("#bHasta") <= q("#bDesde")) return O.aviso("La hora «hasta» debe ser después de «desde».", "error");
      ocupado(b, true);
      seguro(pedir("guardarBloqueo", { fecha: q("#bFecha"), desde: q("#bDesde"), hasta: q("#bHasta"), motivo: q("#bMotivo").trim() }).then(function (r) {
        ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error");
        cerrar(); O.aviso("Horas bloqueadas.", "ok"); S.diaAgenda = q("#bFecha"); ir("agenda");
      }).catch(function (e) { ocupado(b, false); throw e; }));
    } }]);
  }

  /* ================= Pacientes (se arman solos con las citas) ================= */
  /* ================= 1.7.0 · buscador único de pacientes (adaptado del de IASYN 2 / AUROSANAX) ================= */
  /* Una sola lista (citas + fichas, unidos por celular) para Pacientes, el buscador y las sugerencias de la cita. Se guarda 2 minutos. */
  function cargarPacientes(fresco) {
    if (!fresco && S.pacLista && Date.now() - S.pacLista.t < 120000) return Promise.resolve(S.pacLista);
    return Promise.all([pedir("pacientes"), pedir("fichas")]).then(function (res) {
      var r = res[0], rf = res[1]; if (!r.ok) throw new Error(r.mensaje);
      var l = r.datos || [], odoOk = !!rf.ok; // script 1.5.1: fichas y odontograma (con script viejo no se muestran)
      if (odoOk) {
        var cl = function (c) { return O.soloNum(c).slice(-9); }, por = {};
        l.forEach(function (p) { por[cl(p.celular)] = p; });
        (rf.datos || []).forEach(function (f) {
          var p = por[f.clave];
          if (p) { p.ficha = true; p.cedula = f.cedula || ""; }
          else l.push({ clave: f.clave, nombre: f.nombre, celular: f.celular, cedula: f.cedula || "", correo: "", total: 0, atendidas: 0, no_asistio: 0, canceladas: 0, ultima: "", proxima: "", historial: [], ficha: true });
        });
      }
      S.odoOk = odoOk;
      return (S.pacLista = { t: Date.now(), l: l, odoOk: odoOk });
    });
  }
  function filaPac(p, i) {
    var sub = [p.celular, p.cedula ? "CI " + p.cedula : ""].filter(Boolean).map(esc).join(" · ");
    var est = p.proxima ? "Próxima: " + fecha(p.proxima.slice(0, 10)) + " " + p.proxima.slice(11) : p.ultima ? "Última atendida: " + fecha(p.ultima) : "Sin citas todavía";
    return '<button type="button" class="pac-fila" data-i="' + i + '"><span class="pac-ini" aria-hidden="true">' + esc(String(p.nombre || "?").trim().charAt(0).toUpperCase()) + '</span><span class="pac-txt"><b>' + esc(p.nombre) + "</b><small>" + sub + "</small><small>" + esc(est) + "</small></span></button>";
  }
  /* Acciones de un paciente elegido (las mismas de la lista de Pacientes) */
  function menuPaciente(p) {
    var m = ventana(p.nombre, '<p class="nota">' + esc(p.celular) + (p.cedula ? " · CI " + esc(p.cedula) : "") + '</p><div class="pac-acc"><button type="button" class="btn btn-g" data-a="ver">Historial de citas</button>' +
      (S.odoOk ? '<button type="button" class="btn btn-g" data-a="odo">' + (dueno() ? "Odontograma" : "Ficha del paciente") + "</button>" : "") +
      '<button type="button" class="btn btn-p" data-a="cita">+ Nueva cita</button>' + (O.wa(p.celular) ? '<button type="button" class="btn btn-wa" data-a="wa">WhatsApp</button>' : "") + "</div>", [{ t: "Cerrar" }], { sinAviso: true });
    m.v.querySelector(".pac-acc").onclick = function (e) {
      var b = e.target.closest("[data-a]"); if (!b) return; var a = b.getAttribute("data-a");
      if (a === "wa") return window.open(O.wa(p.celular, "Hola " + p.nombre.split(" ")[0] + ", te escribimos de " + (S.conf.consultorio || "el consultorio") + "."), "_blank", "noopener");
      m.cerrar();
      if (a === "odo") return dueno() ? abrirOdo(p) : modalFicha(p, function () { ir("pacientes"); });
      if (a === "cita") return modalCita(null, { nombre: p.nombre, celular: p.celular, correo: p.correo });
      historial(p);
    };
  }
  function buscarPaciente(alElegir) {
    var B = window.ODONTO_BUSCAR, vista = [], tope = 20;
    var m = ventana("Buscar paciente", '<div class="campo"><label class="et" for="bpQ">Nombre, celular o cédula</label><input id="bpQ" type="search" autocomplete="off" autocapitalize="none" enterkeyhint="search" placeholder="Ej.: maría pérez, 0991234567"></div><div id="bpCuenta" class="nota"></div><div id="bpLista" class="pac-lista"><div class="cargando">Cargando…</div></div>', [{ t: "Cerrar" }], { sinAviso: true });
    var q = function (x) { return m.v.querySelector(x); }, datos = null;
    var pintar = function () {
      if (!datos) return;
      var t = q("#bpQ").value; vista = B.filtrar(datos.l, t);
      var ver = vista.slice(0, tope);
      q("#bpCuenta").textContent = !datos.l.length ? "" : t.trim() ? vista.length + (vista.length === 1 ? " paciente" : " pacientes") : "Recientes";
      q("#bpLista").innerHTML = ver.length ? ver.map(filaPac).join("") + (vista.length > tope ? '<button type="button" class="btn btn-g pac-mas" id="bpMas">Ver 20 más (' + (vista.length - tope) + ")</button>" : "") :
        '<div class="vacio">' + (datos.l.length ? "Nadie coincide. Revisa el nombre o prueba con el celular." : "Todavía no hay pacientes. Aparecen solos cuando se agenda la primera cita.") + "</div>";
    };
    seguro(cargarPacientes().then(function (d) { datos = d; pintar(); }));
    q("#bpQ").oninput = function () { tope = 20; pintar(); };
    q("#bpLista").onclick = function (e) {
      if (e.target.closest("#bpMas")) { tope += 20; return pintar(); }
      var f = e.target.closest("[data-i]"); if (!f) return;
      var p = vista[Number(f.getAttribute("data-i"))]; if (!p) return;
      m.cerrar(); (alElegir || menuPaciente)(p);
    };
    return m;
  }
  /* Sugerencias al escribir nombre o celular en una cita: elegir una completa los dos y evita pacientes duplicados por un número mal escrito */
  function sugerirPacientes(v, alElegir) {
    var B = window.ODONTO_BUSCAR, nom = v.querySelector("#mNombre"), cel = v.querySelector("#mCel"), caja = document.createElement("div"), vista = [], uso = 0;
    caja.className = "pac-sug oculto"; caja.id = "mSug"; caja.setAttribute("role", "listbox"); nom.closest(".fila2").insertAdjacentElement("afterend", caja);
    var mirar = function (campo) {
      var t = campo.value.trim(); uso++;
      if (t.length < 2 && O.soloNum(t).length < 3) { caja.classList.add("oculto"); return; }
      var yo = uso;
      cargarPacientes().then(function (d) {
        if (yo !== uso || !document.body.contains(caja)) return;
        vista = B.filtrar(d.l, t).slice(0, 5);
        var igual = vista.length === 1 && B.norm(vista[0].nombre) === B.norm(nom.value) && B.cola(vista[0].celular) === B.cola(cel.value);
        caja.innerHTML = vista.length && !igual ? '<small class="nota">¿Es uno de estos pacientes? Tócalo para usar sus datos.</small>' + vista.map(filaPac).join("") : "";
        caja.classList.toggle("oculto", !vista.length || igual);
      }).catch(function () {});
    };
    nom.addEventListener("input", function () { mirar(nom); }); cel.addEventListener("input", function () { mirar(cel); });
    caja.onclick = function (e) {
      var f = e.target.closest("[data-i]"); if (!f) return; var p = vista[Number(f.getAttribute("data-i"))]; if (!p) return;
      nom.value = p.nombre; cel.value = p.celular; caja.classList.add("oculto"); alElegir(p);
    };
  }
  function vPacientes() {
    return cargarPacientes(true).then(function (d) {
      var l = d.l;
      $("sec").innerHTML = '<div class="cabeza"><h2>Pacientes</h2>' + (dueno() && l.length ? '<button class="btn btn-g btn-peq" id="btnCsvP">Descargar (Excel)</button>' : "") + (S.odoOk ? '<button class="btn btn-g btn-peq" id="btnNuevoP">+ Paciente</button>' : "") + '<button class="btn btn-p" id="btnNueva">+ Nueva cita</button></div>' +
        '<p class="nota">Se arman solos con las citas: el mismo celular es el mismo paciente. Toca uno para ver su historial.</p>' +
        '<div class="filtros"><input id="pBuscar" class="buscar" placeholder="Buscar por nombre, celular o cédula…" aria-label="Buscar paciente" type="search" autocomplete="off"><span class="nota" id="pCuenta"></span></div><div id="pLista"></div>';
      var vista = [];
      var pintar = function (t) {
        vista = window.ODONTO_BUSCAR.filtrar(l, t); // 1.7.0: sin tildes, palabras en cualquier orden, celular o cédula
        $("pCuenta").textContent = vista.length + " de " + l.length;
        $("pLista").innerHTML = vista.length ? vista.map(function (p, i) {
          return '<div class="cita paciente" data-i="' + i + '"><div class="hora">' + esc(p.total) + '<small>cita' + (p.total === 1 ? "" : "s") + '</small></div><div class="quien"><b>' + esc(p.nombre) + "</b><span>" + esc(p.celular) + (p.correo ? " · " + esc(p.correo) : "") + "</span>" +
            "<span>" + (p.proxima ? "Próxima: " + esc(fecha(p.proxima.slice(0, 10))) + " " + esc(p.proxima.slice(11)) : "Sin cita próxima") + (p.ultima ? " · Última atendida: " + esc(fecha(p.ultima)) : "") + "</span>" +
            (p.no_asistio ? '<span class="estado No asistió">No asistió ' + esc(p.no_asistio) + "</span>" : "") + '</div><div class="acciones"><button type="button" class="btn btn-peq btn-g" data-a="ver">Historial</button>' +
            (S.odoOk ? '<button type="button" class="btn btn-peq btn-g" data-a="odo">' + (dueno() ? "Odontograma" : "Ficha") + "</button>" : "") + (O.wa(p.celular) ? '<button type="button" class="btn btn-peq btn-wa" data-a="wa">WhatsApp</button>' : "") + '<button type="button" class="btn btn-peq btn-p" data-a="cita">+ Cita</button></div></div>';
        }).join("") : '<div class="vacio">' + (l.length ? "Nadie coincide con la búsqueda." : "Todavía no hay pacientes. Aparecen solos cuando se agenda la primera cita.") + "</div>";
      };
      pintar("");
      $("pBuscar").oninput = function () { pintar(this.value); };
      $("btnNueva").onclick = function () { modalCita(null); };
      if ($("btnNuevoP")) $("btnNuevoP").onclick = function () { modalFicha(null, function (n) { if (dueno()) abrirOdo(n); else ir("pacientes"); }); };
      if ($("btnCsvP")) $("btnCsvP").onclick = function () {
        descargarCsv("pacientes-" + hoy() + ".csv", [["Paciente", "Celular", "Correo", "Citas", "Atendidas", "No asistió", "Canceladas", "Última atendida", "Próxima cita"]].concat(vista.map(function (p) {
          return [p.nombre, p.celular, p.correo, p.total, p.atendidas, p.no_asistio, p.canceladas, p.ultima, p.proxima];
        })));
        O.aviso("Descargados " + vista.length + " pacientes.", "ok");
      };
      $("pLista").onclick = function (e) {
        var b = e.target.closest("[data-a]"), fila = e.target.closest("[data-i]"); if (!fila) return;
        var p = vista[Number(fila.getAttribute("data-i"))], a = b ? b.getAttribute("data-a") : "ver";
        if (a === "wa") return window.open(O.wa(p.celular, "Hola " + p.nombre.split(" ")[0] + ", te escribimos de " + (S.conf.consultorio || "el consultorio") + "."), "_blank", "noopener");
        if (a === "odo") return dueno() ? abrirOdo(p) : modalFicha(p, function () { ir("pacientes"); });
        if (a === "cita") return modalCita(null, { nombre: p.nombre, celular: p.celular, correo: p.correo });
        historial(p);
      };
    });
  }
  function historial(p) {
    var m = ventana("Historial de " + p.nombre, '<div class="cargando">Cargando…</div>', [{ t: "Cerrar" }, { t: "+ Nueva cita", cls: "btn-p", fn: function (c) { c(); modalCita(null, { nombre: p.nombre, celular: p.celular, correo: p.correo }); } }]);
    seguro(pedir("pacientes", { celular: p.celular }).then(function (r) {
      var x = (r.ok && r.datos && r.datos[0]) || null, cuerpo = m.v.querySelector(".v-cuerpo");
      if (!x) { cuerpo.innerHTML = '<p class="nota">No encontramos citas de este paciente.</p>'; return; }
      cuerpo.innerHTML = '<p class="nota">' + esc(x.celular) + (x.correo ? " · " + esc(x.correo) : "") + " · " + esc(x.total) + (x.total === 1 ? " cita · " : " citas · ") + esc(x.atendidas) + (x.atendidas === 1 ? " atendida" : " atendidas") + (x.no_asistio ? " · " + esc(x.no_asistio) + " no asistió" : "") + "</p>" +
        '<table class="tabla"><thead><tr><th>Día</th><th>Servicio</th><th>Estado</th></tr></thead><tbody>' + x.historial.map(function (c) {
          return "<tr><td>" + esc(c.fecha) + " " + esc(c.hora) + "</td><td>" + esc(c.servicio || "Consulta") + (c.nota ? "<br><small>Nota: " + esc(c.nota) + "</small>" : "") + '</td><td><span class="estado ' + esc(c.estado) + '">' + esc(c.estado) + "</span></td></tr>";
        }).join("") + "</tbody></table>";
    }));
  }
  /* ================= Ficha del paciente y odontograma (script 1.5.1) ================= */
  var HALL = { caries: ["Caries", "#d64545"], obturacion: ["Obturación", "#2a6fdb"], fractura: ["Fractura", "#e08a00"], sellante: ["Sellante", "#27a376"], endodoncia: ["Endodoncia", "#8e5bd6"], corona: ["Corona", "#c9a227"], ausente: ["Ausente", "#9aa6b2"], implante: ["Implante", "#475569"] };
  var HALL_CARA = ["sano", "caries", "obturacion", "fractura", "sellante"], HALL_TODO = ["sano", "ausente", "corona", "implante", "endodoncia"];
  var CARAS5 = ["V", "P", "M", "D", "O"];
  var ARCO = {
    adulto: { sup: [[18, 17, 16, 15, 14, 13, 12, 11], [21, 22, 23, 24, 25, 26, 27, 28]], inf: [[48, 47, 46, 45, 44, 43, 42, 41], [31, 32, 33, 34, 35, 36, 37, 38]] },
    nino: { sup: [[55, 54, 53, 52, 51], [61, 62, 63, 64, 65]], inf: [[85, 84, 83, 82, 81], [71, 72, 73, 74, 75]] }
  };
  function hNombre(h) { return h === "sano" ? "Sano" : (HALL[h] || [h])[0]; }
  function caraNombre(c, n) { return { V: "Vestibular", M: "Mesial", D: "Distal", O: "Oclusal", T: "Todo el diente" }[c] || (Math.floor(n / 10) % 4 === 1 || Math.floor(n / 10) % 4 === 2 || Math.floor(n / 10) === 5 || Math.floor(n / 10) === 6 ? "Palatina" : "Lingual"); }
  function nombreDiente(n) {
    var q = Math.floor(n / 10), p = n % 10, nino = q >= 5, sup = q === 1 || q === 2 || q === 5 || q === 6;
    var lado = (sup ? "superior " : "inferior ") + ((q === 1 || q === 4 || q === 5 || q === 8) ? "derecho" : "izquierdo"), t;
    if (p <= 2) t = p === 1 ? "Incisivo central" : "Incisivo lateral"; else if (p === 3) t = "Canino";
    else if (!nino && p <= 5) t = (p === 4 ? "Primer" : "Segundo") + " premolar";
    else t = ({ 4: "Primer", 5: "Segundo", 6: "Primer", 7: "Segundo", 8: "Tercer" }[p]) + " molar";
    return t + " " + lado + (nino ? " (de leche)" : "");
  }
  function edad(nac) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nac || "")) return null;
    var h = hoy().split("-").map(Number), n = nac.split("-").map(Number), a = h[0] - n[0];
    if (h[1] < n[1] || (h[1] === n[1] && h[2] < n[2])) a--; return a >= 0 ? a : null;
  }
  function estadoEn(filas, f) { var e = {}; filas.forEach(function (r) { if (r.f > f) return; (e[r.d] = e[r.d] || {})[r.c] = r.h; }); return e; }
  function resumenDiente(est) { var l = []; Object.keys(est || {}).forEach(function (c) { if (est[c] && est[c] !== "sano") l.push(hNombre(est[c]).toLowerCase() + (c === "T" ? "" : " en " + { V: "vestibular", P: "palatina o lingual", M: "mesial", D: "distal", O: "oclusal" }[c])); }); return l.join(", ") || "sano"; }
  /* Dibujo de un diente: 4 caras alrededor y la oclusal al centro. M y D cambian de lado según el cuadrante (M siempre mira al centro de la boca). */
  function svgDiente(n, est, o) {
    o = o || {}; est = est || {};
    var q = Math.floor(n / 10), sup = q === 1 || q === 2 || q === 5 || q === 6, izqPant = q === 1 || q === 4 || q === 5 || q === 8;
    var arr = sup ? "V" : "P", aba = sup ? "P" : "V", izq = izqPant ? "D" : "M", der = izqPant ? "M" : "D";
    var T = est.T, st = "#6b7f92", P = {};
    var col = function (c) { var h = est[c]; return ["caries", "obturacion", "fractura", "sellante"].indexOf(h) >= 0 ? HALL[h][1] : "#fff"; };
    P[arr] = "0,0 40,0 27,13 13,13"; P[aba] = "0,40 40,40 27,27 13,27"; P[izq] = "0,0 13,13 13,27 0,40"; P[der] = "40,0 27,13 27,27 40,40";
    var s = '<svg viewBox="-4 -4 48 48"' + (o.w ? ' width="' + o.w + '" height="' + o.w + '"' : "") + ' aria-hidden="true" focusable="false"><defs><clipPath id="odoClip"><rect width="40" height="40" rx="9"/></clipPath></defs>';
    if (T === "ausente") s += '<rect x="2" y="2" width="36" height="36" rx="6" fill="#eef1f4" stroke="#9aa6b2"/><path d="M9 9L31 31M31 9L9 31" stroke="#6b7f92" stroke-width="3" stroke-linecap="round"/>';
    else {
      s += '<g clip-path="url(#odoClip)">';
      ["V", "P", "M", "D"].forEach(function (c) { s += '<polygon data-c="' + c + '" points="' + P[c] + '" fill="' + col(c) + '" stroke="' + st + '" stroke-width="1.2" stroke-linejoin="round"/>'; });
      s += '<rect data-c="O" x="13" y="13" width="14" height="14" rx="2" fill="' + col("O") + '" stroke="' + st + '" stroke-width="1.2"/></g><rect x="0.6" y="0.6" width="38.8" height="38.8" rx="9" fill="none" stroke="' + st + '" stroke-width="1.4" pointer-events="none"/>';
      if (T === "corona") s += '<rect x="1.5" y="1.5" width="37" height="37" rx="5" fill="none" stroke="' + HALL.corona[1] + '" stroke-width="3" pointer-events="none"/>';
      if (T === "endodoncia") s += '<path d="M20 4V36" stroke="' + HALL.endodoncia[1] + '" stroke-width="3.2" stroke-linecap="round" pointer-events="none"/>';
      if (T === "implante") s += '<circle cx="20" cy="20" r="17" fill="#fff" fill-opacity=".6" stroke="' + HALL.implante[1] + '" stroke-width="3" pointer-events="none"/><path d="M20 8V32M12 14H28M12 22H28" stroke="' + HALL.implante[1] + '" stroke-width="2.5" pointer-events="none"/>';
      if (o.sel && o.sel !== "T") s += o.sel === "O" ? '<rect x="13" y="13" width="14" height="14" fill="none" stroke="#0a2540" stroke-width="5" clip-path="url(#odoClip)" pointer-events="none"/>' : '<polygon points="' + P[o.sel] + '" fill="none" stroke="#0a2540" stroke-width="5" clip-path="url(#odoClip)" pointer-events="none"/>';
    }
    return s + "</svg>";
  }
  function abrirOdo(p) { S.pac = { nombre: p.nombre, celular: p.celular }; ir("odo"); }
  function modalFicha(p, alGuardar, alCancelar) {
    var cargado = Promise.resolve(null);
    p = p || {};
    if (p.celular) cargado = pedir("ficha", { celular: p.celular }).then(function (r) { return r.ok ? r.datos : null; });
    seguro(cargado.then(function (f) {
      f = f || { nombre: p.nombre || "", celular: p.celular || "", cedula: "", nacimiento: "", alergias: "", nota: "" };
      var existe = !!f.id, campo = function (k, et, tipo, extra) { return '<div class="campo"><label class="et" for="f_' + k + '">' + et + '</label><input id="f_' + k + '" ' + (tipo || 'type="text"') + ' value="' + esc(f[k] || "") + '" ' + (extra || "") + "></div>"; };
      var botones = [{ t: "Volver", fn: function (c) { c(); if (alCancelar) alCancelar(); } }];
      var enviarPapelera = function (c) {
        confirmar("¿Enviar la ficha de «" + f.nombre + "» a la papelera? Su odontograma se conserva y se recupera al restaurarla.", "Enviar a la papelera", "btn-mal").then(function (si) {
          if (si) seguro(pedir("eliminarFicha", { celular: f.celular }).then(function (r) { O.aviso(r.ok ? "Ficha enviada a la papelera." : r.mensaje, r.ok ? "ok" : "error"); if (r.ok) { c(); ir("pacientes"); } }));
        });
      };
      botones.push({ t: "Guardar ficha", cls: "btn-p", fn: function (c, b, v) {
        var g = function (k) { return v.querySelector("#f_" + k).value.trim(); };
        if (!g("nombre")) return O.aviso("Ingrese el nombre del paciente.", "error");
        if (O.soloNum(g("celular")).length < 9) return O.aviso("Ingrese el número de celular completo.", "error");
        ocupado(b, true);
        seguro(pedir("guardarFicha", { nombre: g("nombre"), celular: g("celular"), cedula: g("cedula"), nacimiento: g("nacimiento"), alergias: g("alergias"), nota: g("nota") }).then(function (r) {
          ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error");
          c(); O.aviso("Ficha guardada.", "ok"); if (alGuardar) alGuardar({ nombre: g("nombre"), celular: g("celular") });
        }).catch(function (e) { ocupado(b, false); throw e; }));
      } });
      ventana(existe ? "Ficha del paciente" : "Nuevo paciente",
        '<div class="odo-form">' + campo("nombre", "Nombre completo", 'type="text" maxlength="120" autocomplete="off"') + campo("celular", "Celular", 'type="tel" inputmode="tel" maxlength="20"') +
        '<div class="fila2">' + campo("cedula", "Cédula (opcional)", 'type="text" inputmode="numeric" maxlength="20"') + campo("nacimiento", "Nacimiento (opcional)", 'type="date"') + "</div>" +
        '<div class="campo"><label class="et" for="f_alergias">Alergias (opcional)</label><input id="f_alergias" type="text" maxlength="300" value="' + esc(f.alergias || "") + '" placeholder="Ej.: penicilina, látex"></div>' +
        '<div class="campo"><label class="et" for="f_nota">Nota (opcional)</label><textarea id="f_nota" maxlength="500">' + esc(f.nota || "") + "</textarea></div>" +
        '<p class="nota">Información de salud: solo se ve con clave de acceso y nunca se publica en la página web.</p>' +
        (existe && dueno() ? '<p class="odo-quitar"><button type="button" id="fQuitar">Enviar ficha a la papelera</button></p>' : "") + "</div>", botones);
      var vq = document.querySelector("#fQuitar"); if (vq) vq.onclick = function () { enviarPapelera(function () { var vv = vq.closest(".velo"); if (vv) vv.remove(); }); };
    }));
  }
  function vOdo() {
    var p = S.pac;
    return Promise.all([pedir("ficha", { celular: p.celular }), pedir("odontograma", { celular: p.celular })]).then(function (x) {
      if (S.pac !== p || S.sec !== "odo") return; // 1.7.0: si ya se pasó a otro paciente o pantalla, esta respuesta tarde no se pinta encima
      if (!x[0].ok || !x[1].ok) {
        var m = x[0].mensaje || x[1].mensaje || "";
        $("sec").innerHTML = '<div class="cabeza"><h2>Odontograma</h2></div><div class="vacio">' + esc(/no reconocida/i.test(m) ? "Esta hoja necesita una actualización para usar el odontograma (script 1.5.1)." : m) + '</div><p class="centro"><button class="btn btn-g odo-b" id="oVolver">Volver a pacientes</button></p>';
        $("oVolver").onclick = function () { ir("pacientes"); }; return;
      }
      if (!x[0].datos) {
        $("sec").innerHTML = '<div class="cabeza"><h2>Odontograma</h2></div><div class="vacio">Cree la ficha de ' + esc(p.nombre) + " para abrir su odontograma.</div>";
        return modalFicha(p, function () { ir("odo"); }, function () { ir("pacientes"); });
      }
      var a = edad(x[0].datos.nacimiento);
      S.odo = null; S.odo = { ficha: x[0].datos, filas: ordenarOdo(x[1].datos.filas || []), tipo: a !== null && a < 12 ? "nino" : "adulto", lado: "d", hoy: x[1].datos.hoy, ver: x[1].datos.hoy };
      pintarOdo();
    });
  }
  function ordenarOdo(l) { return l.slice().sort(function (a, b) { return a.f < b.f ? -1 : a.f > b.f ? 1 : 0; }); }
  function pintarOdo() {
    var od = S.odo, f = od.ficha, est = estadoEn(od.filas, od.ver), a = edad(f.nacimiento), editable = od.ver === od.hoy;
    var fechas = []; od.filas.forEach(function (r) { if (r.f < od.hoy && fechas.indexOf(r.f) < 0) fechas.push(r.f); }); fechas.sort().reverse();
    var arco = function (filas) {
      return filas.map(function (lado, i) {
        return '<div class="q ' + (i ? "q-i" : "q-d") + '">' + lado.map(function (n) {
          return '<button type="button" class="dte" data-d="' + n + '" aria-label="Diente ' + n + ", " + esc(nombreDiente(n)) + ": " + esc(resumenDiente(est[n])) + '">' + svgDiente(n, est[n]) + "<i>" + n + "</i></button>";
        }).join("") + "</div>";
      }).join("");
    };
    var usados = {}; Object.keys(est).forEach(function (n) { Object.keys(est[n]).forEach(function (c) { if (est[n][c] && est[n][c] !== "sano") usados[est[n][c]] = 1; }); });
    $("sec").innerHTML = '<button type="button" class="odo-atras" id="oVolver">' + "Volver a pacientes" + '</button><div class="cabeza"><h2>' + esc(f.nombre) + '</h2><button class="btn btn-g odo-b" id="oFicha">Editar ficha</button></div>' +
      '<div class="odo-ficha"><span>' + esc(f.celular) + (f.cedula ? " · Cédula " + esc(f.cedula) : "") + (a !== null ? " · " + a + (a === 1 ? " año" : " años") : "") + "</span></div>" +
      (f.alergias ? '<div class="odo-alerta"><b>Alergias:</b> ' + esc(f.alergias) + "</div>" : "") +
      '<div class="odo-barra"><div class="seg" role="group" aria-label="Tipo de dentadura"><button type="button" data-t="adulto" class="' + (od.tipo === "adulto" ? "on" : "") + '">Adulto</button><button type="button" data-t="nino" class="' + (od.tipo === "nino" ? "on" : "") + '">Niño</button></div>' +
      '<div class="odo-ver"><label class="et" for="oVer">Estado al</label><select id="oVer"><option value="' + esc(od.hoy) + '"' + (editable ? " selected" : "") + ">Hoy · editable</option>" + fechas.map(function (x) { return '<option value="' + esc(x) + '"' + (od.ver === x ? " selected" : "") + ">" + esc(fecha(x)) + " · solo consulta</option>"; }).join("") + "</select></div></div>" +
      '<div class="seg odo-lado" role="group" aria-label="Lado de la boca"><button type="button" data-l="d" class="' + (od.lado === "d" ? "on" : "") + '">Lado derecho</button><button type="button" data-l="i" class="' + (od.lado === "i" ? "on" : "") + '">Lado izquierdo</button></div>' +
      (editable ? "" : '<div class="odo-aviso">Consulta del estado al ' + esc(fecha(od.ver)) + ". Para registrar hallazgos, seleccione «Hoy».</div>") +
      '<div class="tarjeta odo-arco lado-' + od.lado + '"><div class="odo-tit">Arriba</div><div class="odo-fila" id="oSup">' + arco(ARCO[od.tipo].sup) + '</div><div class="odo-sep"></div><div class="odo-fila" id="oInf">' + arco(ARCO[od.tipo].inf) + '</div><div class="odo-tit">Abajo</div></div>' +
      '<div class="tarjeta odo-leyenda">' + Object.keys(HALL).map(function (h) { return '<span class="' + (usados[h] ? "" : "tenue") + '"><b style="background:' + HALL[h][1] + '"></b>' + HALL[h][0] + "</span>"; }).join("") + "</div>" +
      '<p class="nota">' + (editable ? "Toque un diente para registrar un hallazgo. Cada cambio queda guardado con su fecha." : "Modo consulta: no se puede modificar.") + "</p>";
    $("oVolver").onclick = function () { ir("pacientes"); };
    $("oFicha").onclick = function () { modalFicha({ nombre: f.nombre, celular: f.celular }, function () { ir("odo"); }); };
    $("oVer").onchange = function () { od.ver = this.value; pintarOdo(); };
    $("sec").querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { od.tipo = b.getAttribute("data-t"); pintarOdo(); }; });
    $("sec").querySelectorAll("[data-l]").forEach(function (b) { b.onclick = function () { od.lado = b.getAttribute("data-l"); pintarOdo(); }; });
    $("sec").querySelectorAll(".dte").forEach(function (b) { b.onclick = function () { modalDiente(Number(b.getAttribute("data-d"))); }; });
  }
  function modalDiente(n) {
    var od = S.odo, editable = od.ver === od.hoy, est0 = estadoEn(od.filas, od.ver)[n] || {}, draft = Object.assign({}, est0), cara = "O";
    var cuerpo = document.createElement("div"); cuerpo.className = "odo-form";
    var hist = od.filas.filter(function (r) { return Number(r.d) === n; }).reverse().slice(0, 10);
    var chip = function (attr, val, txt, on, color) { return '<button type="button" class="chip' + (on ? " on" : "") + '" ' + attr + '="' + val + '">' + (color ? '<b class="pto" style="background:' + color + '"></b>' : "") + esc(txt) + "</button>"; };
    var pintar = function () {
      cuerpo.innerHTML = '<p class="nota">' + esc(nombreDiente(n)) + "</p>" +
        '<div class="odo-grande" id="dGrande">' + svgDiente(n, draft, { sel: editable ? cara : "" }) + "</div>" +
        (editable ? '<div class="odo-grupo"><span class="et">1. Elige la cara</span><div class="chips">' + CARAS5.map(function (c) { return chip("data-cara", c, caraNombre(c, n), cara === c); }).join("") + "</div></div>" +
          '<div class="odo-grupo"><span class="et">2. Hallazgo en la cara ' + esc(caraNombre(cara, n).toLowerCase()) + "</span>" + (draft.T === "ausente" ? '<p class="nota">Diente ausente: no hay caras que marcar.</p>' : '<div class="chips">' + HALL_CARA.map(function (h) { return chip("data-h", h, hNombre(h), (draft[cara] || "sano") === h, HALL[h] && HALL[h][1]); }).join("") + "</div>") + "</div>" +
          '<div class="odo-grupo"><span class="et">O seleccione el diente completo</span><div class="chips">' + HALL_TODO.map(function (h) { return chip("data-t", h, hNombre(h), (draft.T || "sano") === h, HALL[h] && HALL[h][1]); }).join("") + "</div></div>" +
          '<div class="campo"><label class="et" for="dNota">Nota (opcional)</label><input id="dNota" type="text" maxlength="200" placeholder="Ej.: se controla en 6 meses"></div>'
          : '<p class="nota">Ahora: ' + esc(resumenDiente(draft)) + ".</p>") +
        (hist.length ? '<div class="odo-hist"><span class="et">Historial de este diente</span>' + hist.map(function (r) { return "<div><b>" + esc(fecha(r.f)) + "</b> · " + esc(caraNombre(r.c, n)) + ": " + esc(hNombre(r.h)) + (r.n ? " · " + esc(r.n) : "") + "</div>"; }).join("") + "</div>" : "");
    };
    var nota = ""; pintar();
    var botones = [{ t: editable ? "Cancelar" : "Cerrar" }];
    if (editable) botones.push({ t: "Guardar diente", cls: "btn-p", fn: function (cerrar, b) {
      var cambios = {}, hay = false;
      ["V", "P", "M", "D", "O", "T"].forEach(function (c) { if ((draft[c] || "sano") !== (est0[c] || "sano")) { cambios[c] = draft[c] || "sano"; hay = true; } });
      if (!hay) { cerrar(); return O.aviso("Sin cambios para guardar."); }
      var nt = cuerpo.querySelector("#dNota"); nota = nt ? nt.value.trim() : "";
      ocupado(b, true);
      seguro(pedir("guardarDiente", { celular: od.ficha.celular, diente: n, caras: cambios, nota: nota }).then(function (r) {
        if (!r.ok) { ocupado(b, false); return O.aviso(r.mensaje, "error"); }
        return pedir("odontograma", { celular: od.ficha.celular }).then(function (x) {
          ocupado(b, false); if (x.ok) { od.filas = ordenarOdo(x.datos.filas || []); od.hoy = x.datos.hoy; }
          cerrar(); O.aviso("Diente " + n + " guardado.", "ok"); if (S.sec === "odo") pintarOdo();
        });
      }).catch(function (e) { ocupado(b, false); throw e; }));
    } });
    var m = ventana("Diente " + n, cuerpo, botones, { sucio: function () { if (!editable) return false; var nt = cuerpo.querySelector("#dNota"); return (nt && nt.value.trim()) || ["V", "P", "M", "D", "O", "T"].some(function (c) { return (draft[c] || "sano") !== (est0[c] || "sano"); }); } });
    cuerpo.addEventListener("click", function (e) {
      if (!editable) return;
      var t = e.target.closest("[data-cara],[data-h],[data-t]"), poly = e.target.closest("polygon[data-c],rect[data-c]");
      var cur = (cuerpo.querySelector("#dNota") || {}).value;
      if (poly && !t) { cara = poly.getAttribute("data-c"); }
      else if (t && t.hasAttribute("data-cara")) cara = t.getAttribute("data-cara");
      else if (t && t.hasAttribute("data-h")) { var h = t.getAttribute("data-h"); if (h === "sano") delete draft[cara]; else draft[cara] = h; }
      else if (t && t.hasAttribute("data-t")) { var k = t.getAttribute("data-t"); if (k === "sano") delete draft.T; else draft.T = k; }
      else return;
      pintar(); var nt = cuerpo.querySelector("#dNota"); if (nt && cur) nt.value = cur;
    });
  }
  /* ================= Licencia (tarjeta en Configuración, solo informa; nunca bloquea) ================= */
  var TIENDA_LIC = "https://script.google.com/macros/s/AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg/exec";
  var LIC_EST = {
    vigente: ["Vigente", "ok", "Tu licencia está al día."],
    aviso: ["Por vencer", "aviso", "Tu licencia vence pronto. Renuévala para no quedarte sin el sistema."],
    gracia: ["Vencida", "alto", "Tu licencia venció y estás en días de gracia. Renuévala para seguir usando el sistema."],
    cerrada: ["Pausada", "mal", "Tu licencia está pausada. Tus datos están a salvo en tu Google Drive: no se borró nada."],
    sin: ["Sin licencia vinculada", "neutro", "Pegue su código de licencia para vincularla a este consultorio."]
  };
  function fechaCorta(f) { var p = String(f || "").split("-"); return p.length === 3 && /^\d{4}$/.test(p[0]) ? p[2] + "/" + p[1] + "/" + p[0] : ""; }
  function consultarLicencia() {
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
    var url = TIENDA_LIC + "?accion=licencia&exec=" + encodeURIComponent(O.CFG.URL_SCRIPT || "") + "&version=" + encodeURIComponent(String(O.CFG.VERSION || "").slice(0, 30)) + "&_=" + Date.now();
    return fetch(url, { method: "GET", cache: "no-store", redirect: "follow", signal: ctl ? ctl.signal : undefined })
      .then(function (x) { if (!x.ok) throw new Error("http"); return x.json(); })
      .then(function (j) { clearTimeout(tm); if (!j || typeof j !== "object" || !j.estado) throw new Error("raro"); return j; })
      .catch(function (e) { clearTimeout(tm); return null; });
  }
  function dibujarLicencia(caja, d, simulada) {
    var e = LIC_EST[d.estado] || LIC_EST.sin, venc = d.vence && /^\d{4}-\d{2}-\d{2}$/.test(d.vence) ? "Vence el " + fechaCorta(d.vence) + (typeof d.dias === "number" && d.dias >= 0 && d.estado !== "cerrada" ? " · faltan " + d.dias + (d.dias === 1 ? " día" : " días") : "") : (d.vence ? esc(d.vence) : "");
    var etiqueta = d.sin_venta === true ? "Licencia propia" : d.sin_venta === false ? "Licencia de cliente" : "";
    var wa = d.whatsapp && O.wa ? O.wa(d.whatsapp, "Hola IASYN. Quiero renovar mi licencia de Odontología" + (d.codigo ? " (" + d.codigo + ")" : "") + ".") : "";
    var avisaRenovar = d.estado === "aviso" || d.estado === "gracia" || d.estado === "cerrada";
    caja.innerHTML = '<div class="lic-cab"><span class="lic-pill lic-' + e[1] + '">' + esc(e[0]) + "</span>" + (etiqueta ? '<span class="lic-etq">' + etiqueta + "</span>" : "") + "</div>" +
      (/sin vencimiento/i.test(String(d.mensaje || "")) && /sin vencimiento/i.test(String(d.vence || "")) ? "" : "<p>" + esc(d.mensaje && !simulada ? d.mensaje : e[2]) + "</p>") +
      (venc || d.codigo ? '<dl class="lic-datos">' + (venc ? "<div><dt>Vencimiento</dt><dd>" + venc.replace(/^Vence el /, "") + "</dd></div>" : "") + (d.codigo ? "<div><dt>Código</dt><dd>" + esc(d.codigo) + "</dd></div>" : "") + "</dl>" : "") +
      '<div class="lic-acc">' + (avisaRenovar && wa ? '<a class="btn btn-wa odo-b" href="' + esc(wa) + '" target="_blank" rel="noopener">Renovar por WhatsApp</a>' : "") +
      (simulada ? "" : '<button type="button" class="btn btn-g odo-b" id="licOtra">Actualizar</button>') + "</div>";
    if (d.estado === "sin" && !simulada) formVincular(caja);
    var b = caja.querySelector("#licOtra"); if (b) b.onclick = function () { pintarLicencia(); };
  }
  /* 1.5.3 · pegar el código de licencia aquí mismo: la pantalla ya sabe la dirección de este consultorio */
  function formVincular(caja) {
    caja.insertAdjacentHTML("beforeend", '<form class="lic-vinc" id="licForm" novalidate><label for="licCod">Código de licencia</label><div class="lic-vinc-fila"><input id="licCod" type="text" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="IAS-000000-XXXXX"><button type="submit" class="btn btn-p odo-b" id="licVinc">Vincular licencia</button></div><p class="nota lic-vinc-msg" id="licMsg" role="status"></p></form>');
    var form = caja.querySelector("#licForm"), inp = form.querySelector("#licCod"), bot = form.querySelector("#licVinc"), msg = form.querySelector("#licMsg"), reloj = 0, pct = 0;
    var decir = function (t, mal) { msg.textContent = t; msg.classList.toggle("mal", !!mal); };
    var avance = function (n) { pct = n; bot.textContent = "Vinculando… " + n + " %"; bot.style.setProperty("--pct", n + "%"); };
    var parar = function () { clearInterval(reloj); bot.disabled = false; bot.textContent = "Vincular licencia"; bot.style.removeProperty("--pct"); bot.classList.remove("lic-va"); };
    var enviar = function (datos) {
      var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 30000);
      return fetch(TIENDA_LIC, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(datos), signal: ctl ? ctl.signal : undefined })
        .then(function (x) { if (!x.ok) throw new Error("http"); return x.json(); })
        .then(function (j) { clearTimeout(tm); return j; }, function (e) { clearTimeout(tm); throw e; });
    };
    inp.oninput = function () { decir(""); };
    form.onsubmit = function (ev) {
      ev.preventDefault();
      if (bot.disabled) return;
      var cod = String(inp.value || "").toUpperCase().replace(/\s+/g, "");
      inp.value = cod;
      if (!/^IAS-\d{6}-[A-Z0-9]{5}$/.test(cod)) { decir("Revise el código. Ejemplo: IAS-261206-7K2PQ.", true); inp.focus(); return; }
      decir(""); bot.disabled = true; bot.classList.add("lic-va"); avance(10);
      reloj = setInterval(function () { if (pct < 92) avance(pct + 2); }, 250);
      enviar({ accion: "validarLicencia", codigo: cod }).then(function (v) {
        if (!v || v.ok !== true) return v || {};
        if (v.producto_tipo !== "odontologia") return { ok: false, mensaje: "Esa licencia corresponde a otro producto." };
        return enviar({ accion: "amarrarLicencia", codigo: cod, url_exec: O.CFG.URL_SCRIPT || "", gmail: "", version: String(O.CFG.VERSION || "") });
      }).then(function (j) {
        if (!j || j.ok !== true) {
          parar();
          var m = (j && j.mensaje) || "No fue posible vincular. Intente nuevamente.";
          return decir(/ya está instalada/i.test(m) ? "Esta licencia ya está vinculada a otro consultorio." : m, true);
        }
        clearInterval(reloj); avance(100); bot.textContent = "Licencia vinculada ✓";
        setTimeout(pintarLicencia, 900);
      }).catch(function () { parar(); decir("Sin conexión con IASYN. Revise su internet e intente nuevamente.", true); });
    };
  }
  function pintarLicencia() {
    var caja = $("licCuerpo"); if (!caja) return;
    caja.innerHTML = '<p class="nota">Consultando la licencia…</p>';
    Promise.all([consultarLicencia(), O.api("estado", {}, true).catch(function () { return null; })]).then(function (x) {
      if (!$("licCuerpo")) return;
      var j = x[0], prueba = !!(x[1] && /prueba/i.test(String(x[1].hoja || "")));
      var real = !j ? null : j.estado === "no_existe" ? { estado: "sin" } : j;
      if (!real) { caja.innerHTML = '<p class="nota">No pudimos consultar la licencia. Revisa tu internet.</p><div class="lic-acc"><button type="button" class="btn btn-g odo-b" id="licOtra">Reintentar</button></div>'; $("licOtra").onclick = pintarLicencia; if (!prueba) return; }
      if (!prueba) return dibujarLicencia(caja, real, false);
      var ES = [["vigente", "Vigente"], ["aviso", "Por vencer"], ["cerrada", "Pausada"], ["sin", "Sin licencia"]], cur = real ? (real.estado === "sin" ? "sin" : real.estado) : "sin";
      var hoy = new Date(); hoy.setDate(hoy.getDate() + 5);
      var SIM = { vigente: { estado: "vigente", vence: "2027-12-06", dias: 342, codigo: "IAS-000000-EJEMPL" }, aviso: { estado: "aviso", vence: hoy.toISOString().slice(0, 10), dias: 5, codigo: "IAS-000000-EJEMPL", whatsapp: "0999999999" }, cerrada: { estado: "cerrada", codigo: "IAS-000000-EJEMPL", whatsapp: "0999999999" }, sin: { estado: "sin" } };
      caja.innerHTML = '<p class="nota">Hoja de prueba. Elige un estado para ver cómo lo vería un consultorio. Es solo una vista: no se guarda, no se envía y no bloquea nada.</p>' +
        '<div class="seg lic-sim" role="group" aria-label="Ver cómo se ve la licencia">' + ES.map(function (s2) { return '<button type="button" data-ls="' + s2[0] + '" class="' + (cur === s2[0] ? "on" : "") + '">' + s2[1] + "</button>"; }).join("") + '</div><div id="licSim"></div>';
      var ver = function (k) { caja.querySelectorAll("[data-ls]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-ls") === k); }); dibujarLicencia($("licSim"), k === cur && real ? real : SIM[k], k !== cur || !real); };
      caja.querySelectorAll("[data-ls]").forEach(function (b) { b.onclick = function () { ver(b.getAttribute("data-ls")); }; });
      ver(cur);
    });
  }
  /* Descargar como Excel (CSV con punto y coma; textos protegidos contra fórmulas) */
  function descargarCsv(nombre, filas) {
    var celda = function (v) { v = String(v == null ? "" : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var txt = "\ufeff" + filas.map(function (f) { return f.map(celda).join(";"); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" })); a.download = nombre;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
  }

  /* ================= Listas: servicios, especialidades, promociones, reseñas ================= */
  function vLista(p) {
    var def = LISTAS[p];
    return pedir("lista", { pestana: p }).then(function (r) {
      if (!r.ok) throw new Error(r.mensaje);
      var l = r.datos || [];
      if (p === "Servicios") S.servicios = l;
      $("sec").innerHTML = '<div class="cabeza"><h2>' + esc(SECCIONES.filter(function (s) { return s[0] === p; })[0][1]) + '</h2><button class="btn btn-p" id="btnNuevo">+ ' + esc(def.nuevo) + "</button></div>" +
        (def.nota ? '<p class="nota">' + esc(def.nota) + "</p>" : "") +
        (l.length ? '<div class="items" id="items">' + l.map(function (x, i) {
          var f = O.url(x.foto_movil || x.foto), titulo = x[def.principal];
          var det = p === "Servicios" ? (O.precio(x.precio) ? "Desde " + O.precio(x.precio) + (/^s[ií]$/i.test(String(S.conf.mostrar_precios || "").trim()) ? "" : " (no se muestra al público)") : "") + " · " + (x.duracion_min || 30) + " min" : p === "Promociones" ? (x.vence ? "Hasta " + x.vence : "Sin fecha de fin") : p === "Resenas" ? "★★★★★".slice(0, Number(x.estrellas) || 5) : "";
          return '<div class="item' + (x.activo === "no" ? " inactivo" : "") + '" data-i="' + i + '">' + (def.campos.some(function (c) { return c[2] === "foto"; }) ? (f ? '<img src="' + esc(f) + '" alt="" loading="lazy">' : '<img alt="">') : "") +
            '<div class="cuerpo">' + (x.activo === "no" ? '<span class="marca-oculto">OCULTO EN LA PÁGINA</span>' : "") + "<b>" + esc(titulo) + "</b><p>" + esc(det) + "</p><p>" + esc(String(x.descripcion || x.texto || "").slice(0, 120)) + "</p></div>" +
            '<div class="pie"><button class="btn btn-peq btn-g" data-a="editar">Editar</button><button class="btn btn-peq btn-g" data-a="ver">' + (x.activo === "no" ? "Mostrar" : "Ocultar") + '</button><button class="btn btn-peq btn-sutil" data-a="borrar">Eliminar</button></div></div>';
        }).join("") + "</div>" : '<div class="vacio">Todavía no hay nada aquí. Toca «' + esc(def.nuevo) + "».</div>");
      $("btnNuevo").onclick = function () { modalItem(p, null); };
      var items = $("items");
      if (items) items.onclick = function (e) {
        var b = e.target.closest("[data-a]"); if (!b) return;
        var x = l[Number(b.closest("[data-i]").getAttribute("data-i"))], a = b.getAttribute("data-a");
        if (a === "editar") return modalItem(p, x);
        if (a === "ver") { ocupado(b, true, "…"); return seguro(pedir("guardarItem", { pestana: p, datos: { id: x.id, activo: x.activo === "no" ? "sí" : "no", [def.principal]: x[def.principal] } }).then(function (r) { O.aviso(r.ok ? "Listo." : r.mensaje, r.ok ? "ok" : "error"); ir(p); })); }
        if (a === "borrar") confirmar("¿Mandar «" + x[def.principal] + "» a la papelera? Podrás restaurarlo.", "Sí, a la papelera", "btn-mal").then(function (si) {
          if (si) seguro(pedir("eliminarItem", { pestana: p, id: x.id }).then(function (r) { O.aviso(r.ok ? "Enviado a la papelera." : r.mensaje, r.ok ? "ok" : "error"); ir(p); }));
        });
      };
    });
  }
  function campoFoto(clave, valor, valorMovil, etiqueta) {
    var u = O.url(valorMovil || valor);
    return '<div class="campo" data-foto="' + clave + '"><span class="et">' + esc(etiqueta) + '</span><div class="foto-campo"><div class="vista" style="' + (u ? "background-image:url(&quot;" + esc(u) + "&quot;)" : "") + '">' + (u ? "" : "Sin foto") + "</div>" +
      '<input type="hidden" data-c="' + clave + '" value="' + esc(valor || "") + '"><input type="hidden" data-c="' + clave + '_movil" value="' + esc(valorMovil || "") + '">' +
      '<label class="btn btn-g btn-peq">Subir foto<input type="file" accept="image/*" hidden></label><button type="button" class="btn btn-mal btn-peq" data-quitar>Quitar</button></div><small>Se comprime sola (WebP) y se crea la versión para celular.</small></div>';
  }
  /* Comprime, muestra la vista previa y sube. listo(url, urlMovil) */
  function subirConVista(file, op, nombre, listo) {
    O.aviso("Preparando la foto…");
    window.ODONTO_FOTOS.preparar(file, op).then(function (f) {
      ventana("Vista previa", '<img class="vista-foto" src="' + f.foto + '" alt="Vista previa"><p class="nota centro">' + esc(f.info) + "</p>", [{ t: "Cancelar" }, { t: "Guardar foto", cls: "btn-p", fn: function (cerrar, b) {
        ocupado(b, true, "Subiendo…");
        seguro(pedir("subirFoto", { foto: f.foto, foto_movil: f.foto_movil, nombre: nombre }).then(function (r) {
          ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error");
          cerrar(); if (r.aviso) O.aviso(r.aviso, "error"); listo(r.url, r.url_movil);
        }).catch(function (e) { ocupado(b, false); throw e; }));
      } }]);
    }).catch(function (e) { O.aviso(e.message || "No se pudo preparar la foto.", "error"); });
  }
  function enlazarFoto(caja, nombre) {
    caja.querySelectorAll("[data-foto]").forEach(function (cf) {
      var k = cf.getAttribute("data-foto"), vista = cf.querySelector(".vista"), a = cf.querySelector('[data-c="' + k + '"]'), m = cf.querySelector('[data-c="' + k + '_movil"]');
      var poner = function (u, um) { a.value = u || ""; m.value = um || ""; var x = O.url(um || u); vista.style.backgroundImage = x ? 'url("' + x + '")' : ""; vista.textContent = x ? "" : "Sin foto"; };
      cf.querySelector("input[type=file]").onchange = function () { var file = this.files[0]; this.value = ""; if (file) subirConVista(file, { max: 1200, movil: 640 }, nombre(), poner); };
      cf.querySelector("[data-quitar]").onclick = function () { poner("", ""); };
    });
  }
  function modalItem(p, x) {
    var def = LISTAS[p], nuevo = !x; x = x || {};
    var html = def.campos.map(function (c) {
      var k = c[0], v = x[k] != null && x[k] !== "" ? x[k] : (nuevo ? (c[3] || "") : ""), id = "i_" + k;
      if (c[2] === "foto") return campoFoto(k, x.foto, x.foto_movil, c[1]);
      if (c[2] === "si") return '<label class="recordar"><input type="checkbox" data-c="' + k + '"' + (x.activo === "no" ? "" : " checked") + "> " + esc(c[1]) + "</label>";
      if (c[2] === "area") return '<div class="campo"><label class="et" for="' + id + '">' + esc(c[1]) + '</label><textarea id="' + id + '" data-c="' + k + '" maxlength="600">' + esc(v) + "</textarea></div>";
      if (c[2] === "estrellas") return '<div class="campo"><label class="et" for="' + id + '">' + esc(c[1]) + '</label><select id="' + id + '" data-c="' + k + '">' + [5, 4, 3, 2, 1].map(function (n) { return '<option value="' + n + '"' + (String(v) === String(n) ? " selected" : "") + ">" + "★★★★★".slice(0, n) + "</option>"; }).join("") + "</select></div>";
      var t = c[2] === "num" ? 'type="text" inputmode="decimal"' : c[2] === "date" ? 'type="date"' : 'type="text" maxlength="120"';
      return '<div class="campo"><label class="et" for="' + id + '">' + esc(c[1]) + "</label><input " + t + ' id="' + id + '" data-c="' + k + '" value="' + esc(v) + '"></div>';
    }).join("");
    var m = ventana(nuevo ? def.nuevo : "Editar", html, [{ t: "Volver" }, { t: "Guardar", cls: "btn-p", fn: function (cerrar, b) {
      var d = { id: x.id || "" };
      m.v.querySelectorAll("[data-c]").forEach(function (el) { d[el.getAttribute("data-c")] = el.type === "checkbox" ? (el.checked ? "sí" : "no") : el.value.trim(); });
      if (!String(d[def.principal] || "").trim()) return O.aviso("Escribe el " + (def.principal === "titulo" ? "título" : "nombre") + ".", "error");
      ocupado(b, true);
      seguro(pedir("guardarItem", { pestana: p, datos: d }).then(function (r) { ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error"); cerrar(); O.aviso("Guardado. Ya se ve en la página.", "ok"); ir(p); }).catch(function (e) { ocupado(b, false); throw e; }));
    } }]);
    enlazarFoto(m.v, function () { return (m.v.querySelector('[data-c="' + def.principal + '"]') || {}).value || p; });
  }

  /* ================= Configuración ================= */
  function vConfig() {
    return pedir("config").then(function (r) {
      if (!r.ok) throw new Error(r.mensaje);
      var val = {}, desc = {};
      (r.datos || []).forEach(function (x) { val[x.clave] = String(x.valor || "").replace(/^'/, ""); desc[x.clave] = x.descripcion; });
      Object.assign(S.conf, val);
      var ETIQ = { citas_confirmar_solas: "Confirmar solas las citas que llegan por la página", mostrar_precios: "Mostrar los precios al público en la página" }; // 1.4.0: hojas viejas aún sin esta fila
      var ETIQ_FIJA = { dias_cerrados: "Días sin atención (feriados, vacaciones)" }; // 1.6.2: la descripción vieja traía fechas de ejemplo pegadas y parecían ya puestas
      var et = function (k) { return ETIQ_FIJA[k] || desc[k] || ETIQ[k] || k; };
      var campo = function (s) {
        var p = s.split(":"), k = p[0], t = p[1] || "text", v = val[k] || "", id = "k_" + k, ay = AYUDA[k] ? "<small>" + esc(AYUDA[k]) + "</small>" : "";
        if (t === "si0") return '<div class="campo campo-sw"><label class="recordar"><input type="checkbox" data-k="' + k + '"' + (/^s[ií]$/i.test(String(v).trim()) ? " checked" : "") + "> " + esc(et(k)) + "</label>" + ay + "</div>"; // 1.4.0: apagado salvo «sí»
        if (t === "si") return '<div class="campo campo-sw"><label class="recordar"><input type="checkbox" data-k="' + k + '"' + (String(v).toLowerCase() === "no" ? "" : " checked") + "> " + esc(et(k)) + "</label>" + ay + "</div>";
        if (t === "area") return '<div class="campo"><label class="et" for="' + id + '">' + esc(et(k)) + '</label><textarea id="' + id + '" data-k="' + k + '">' + esc(v) + "</textarea>" + ay + "</div>";
        return '<div class="campo"><label class="et" for="' + id + '">' + esc(et(k)) + '</label><input id="' + id + '" data-k="' + k + '" ' + (t === "num" ? 'inputmode="numeric"' : "") + ' value="' + esc(v) + '">' + ay + "</div>";
      };
      var fotos = FOTOS_CONFIG.map(function (f) {
        var u = O.url(val[f[0]]);
        return '<div class="campo img-item" data-cf="' + f[0] + '"><span class="et">' + esc(f[1]) + '</span><div class="foto-campo"><div class="vista" style="' + (u ? "background-image:url(&quot;" + esc(u) + "&quot;)" : "") + '">' + (u ? "" : "Sin imagen") + "</div>" +
          '<label class="btn btn-g btn-peq">Subir<input type="file" accept="image/*" hidden></label><button type="button" class="btn btn-g btn-peq" data-fab>Original</button><button type="button" class="btn btn-mal btn-peq" data-quitar>Quitar</button></div></div>';
      }).join("");
      var colores = '<div class="colores">' + [["color_principal", "Principal"], ["color_claro", "Claro"], ["color_oscuro", "Oscuro"]].map(function (c) {
        return '<div class="campo"><input type="color" data-k="' + c[0] + '" value="' + esc(/^#[0-9a-f]{6}$/i.test(val[c[0]] || "") ? val[c[0]] : "#0077b6") + '" aria-label="Color ' + c[1] + '"><span>' + c[1] + "</span></div>";
      }).join("") + "</div>";
      var horario = O.DIAS.slice(1).map(function (dn, i) {
        var r2 = O.rangos(val["horario_" + (i + 1)]), a = r2[0] || ["", ""], b = r2[1] || ["", ""];
        return '<div class="dia-horario" data-d="' + (i + 1) + '"><label><input type="checkbox" data-atiende' + (r2.length ? " checked" : "") + "> " + dn + "</label>" +
          '<div class="rango" data-p="Mañana"><input type="time" value="' + esc(a[0]) + '" aria-label="' + dn + ' desde"> – <input type="time" value="' + esc(a[1]) + '" aria-label="' + dn + ' hasta"></div>' +
          '<div class="rango" data-p="Tarde (opcional)"><input type="time" value="' + esc(b[0]) + '" aria-label="' + dn + ' tarde desde"> – <input type="time" value="' + esc(b[1]) + '" aria-label="' + dn + ' tarde hasta"></div></div>';
      }).join("");
      $("sec").innerHTML = '<div class="cabeza"><h2>Configuración</h2></div><p class="nota">Todo lo que cambies aquí se ve en la página del consultorio. No hace falta tocar el código.</p>' +
        '<div class="tarjeta cfg"><h3>Licencia</h3><div id="licCuerpo"></div></div>' +
        '<div class="tarjeta cfg"><h3>Imágenes</h3><p class="nota">Se comprimen solas antes de subir y se guardan en la carpeta «ODONTOLOGIA · Fotos» de tu Drive. Se guardan al instante.</p><div class="img-rejilla">' + fotos + "</div></div>" +
        '<div class="tarjeta cfg"><h3>Colores</h3>' + colores + "</div>" +
        GRUPOS.slice(0, 4).map(function (g) { return '<div class="tarjeta cfg"><h3>' + esc(g[0]) + "</h3>" + g[1].map(campo).join("") + "</div>"; }).join("") +
        '<div class="tarjeta cfg"><h3>Horario de atención</h3><p class="nota">Marca los días que atiendes. La tarde es opcional.</p><div class="horario-cab" aria-hidden="true"><span></span><span>Mañana</span><span>Tarde</span></div>' + horario + "</div>" +
        GRUPOS.slice(4).map(function (g) { return '<div class="tarjeta cfg"><h3>' + esc(g[0]) + "</h3>" + g[1].map(campo).join("") + "</div>"; }).join("") +
        '<div class="barra-guardar"><span class="nota" id="sinGuardar"></span><button class="btn btn-p" id="btnGuardarConf">Guardar cambios</button></div>';
      var sec = $("sec");
      var leer = function () {
        var d = {};
        sec.querySelectorAll("[data-k]").forEach(function (el) { d[el.getAttribute("data-k")] = el.type === "checkbox" ? (el.checked ? "sí" : "no") : el.value.trim(); });
        sec.querySelectorAll("[data-d]").forEach(function (fila) {
          var t = fila.querySelectorAll("input[type=time]"), on = fila.querySelector("[data-atiende]").checked, r2 = [];
          if (on && t[0].value && t[1].value) r2.push(t[0].value + "-" + t[1].value);
          if (on && t[2].value && t[3].value) r2.push(t[2].value + "-" + t[3].value);
          d["horario_" + fila.getAttribute("data-d")] = r2.join(", ");
        });
        return d;
      };
      pintarLicencia();
      var inicial = leer();
      var cambios = function () { var a = leer(), c = {}; Object.keys(a).forEach(function (k) { if (a[k] !== inicial[k]) c[k] = a[k]; }); return c; };
      sec.addEventListener("input", function () { var n = Object.keys(cambios()).length; $("sinGuardar").textContent = n ? n + " cambio(s) sin guardar" : ""; });
      sec.addEventListener("change", function () { var n = Object.keys(cambios()).length; $("sinGuardar").textContent = n ? n + " cambio(s) sin guardar" : ""; });
      $("btnGuardarConf").onclick = function () {
        var c = cambios(), b = this;
        if (!Object.keys(c).length) return O.aviso("No hay cambios para guardar.");
        var mal = [].filter.call(sec.querySelectorAll("[data-d]"), function (fila) {
          var t = [].map.call(fila.querySelectorAll("input[type=time]"), function (x) { return !!x.value; });
          return fila.querySelector("[data-atiende]").checked && (!t[0] || !t[1] || t[2] !== t[3]);
        });
        if (mal.length) return O.aviso("Revisa el horario del " + O.DIAS[Number(mal[0].getAttribute("data-d"))].toLowerCase() + ": falta la hora de inicio o de fin.", "error");
        ocupado(b, true);
        seguro(pedir("guardarConfig", { datos: c }).then(function (r) {
          ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error");
          O.aviso("Guardado. La página ya muestra los cambios.", "ok"); ir("config");
        }).catch(function (e) { ocupado(b, false); throw e; }));
      };
      sec.querySelectorAll("[data-cf]").forEach(function (cf) {
        var k = cf.getAttribute("data-cf"), f = FOTOS_CONFIG.filter(function (x) { return x[0] === k; })[0];
        var guardarFoto = function (u, um, msj) {
          var d = {}; d[k] = u; if (f[2].pareja) d[f[2].pareja] = um || "";
          seguro(pedir("guardarConfig", { datos: d }).then(function (r) {
            if (!r.ok) return O.aviso(r.mensaje, "error");
            O.aviso(msj, "ok"); Object.assign(S.conf, d);
            var v = cf.querySelector(".vista"), x = O.url(um || u); v.style.backgroundImage = x ? 'url("' + x + '")' : ""; v.textContent = x ? "" : "Sin imagen";
            if (k === "favicon") pintarBarra({});
          }));
        };
        cf.querySelector("input[type=file]").onchange = function () { var file = this.files[0]; this.value = ""; if (file) subirConVista(file, f[2], k, function (u, um) { guardarFoto(u, um, "Imagen guardada. Ya se ve en la página."); }); };
        cf.querySelector("[data-fab]").onclick = function () { confirmar("¿Volver a la imagen original de la plantilla?").then(function (si) { if (si) guardarFoto(FABRICA[k], f[2].pareja ? FABRICA[f[2].pareja] : "", "Se puso la imagen original."); }); };
        cf.querySelector("[data-quitar]").onclick = function () { confirmar("¿Quitar esta imagen de la página?", "Quitar", "btn-mal").then(function (si) { if (si) guardarFoto("", "", "Imagen quitada."); }); };
      });
    });
  }

  /* ================= Usuarios ================= */
  function vUsuarios() {
    return pedir("usuarios").then(function (r) {
      if (!r.ok) throw new Error(r.mensaje);
      var l = r.datos || [];
      $("sec").innerHTML = '<div class="cabeza"><h2>Usuarios</h2><button class="btn btn-p" id="btnNuevoU">+ Nuevo usuario</button></div>' +
        '<p class="nota">Dueño: todo el panel. Secretaria: inicio, citas y su clave.</p><div class="tarjeta"><table class="tabla"><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th class="ocultar-cel">Último ingreso</th><th></th></tr></thead><tbody>' +
        l.map(function (u, i) { return "<tr><td><b>" + esc(u.usuario) + "</b>" + (u.activo === "no" ? ' <span class="marca-oculto">INACTIVO</span>' : "") + "</td><td>" + esc(u.nombre) + "</td><td>" + esc(u.rol) + '</td><td class="ocultar-cel">' + esc(u.ultimo_ingreso || "—") + '</td><td><button class="btn btn-g btn-peq" data-i="' + i + '">Editar</button></td></tr>'; }).join("") + "</tbody></table></div>";
      $("btnNuevoU").onclick = function () { modalUsuario(null); };
      $("sec").querySelector("tbody").onclick = function (e) { var b = e.target.closest("[data-i]"); if (b) modalUsuario(l[Number(b.getAttribute("data-i"))]); };
    });
  }
  function modalUsuario(u) {
    var nuevo = !u; u = u || { usuario: "", nombre: "", rol: "Secretaria", activo: "sí" };
    var html = '<div class="campo"><label class="et" for="uU">Usuario</label><input id="uU" autocapitalize="none" maxlength="30" value="' + esc(u.usuario) + '"' + (nuevo ? "" : " disabled") + "><small>De 3 a 30 letras o números, sin espacios.</small></div>" +
      '<div class="campo"><label class="et" for="uN">Nombre</label><input id="uN" maxlength="60" value="' + esc(u.nombre) + '"></div>' +
      '<div class="campo"><label class="et" for="uR">Rol</label><select id="uR"><option' + (u.rol === "Secretaria" ? " selected" : "") + ">Secretaria</option><option" + (u.rol === "Dueño" ? " selected" : "") + ">Dueño</option></select></div>" +
      '<div class="campo"><label class="et" for="uC">' + (nuevo ? "Clave" : "Clave nueva (déjala vacía para no cambiarla)") + '</label><input id="uC" type="password" autocomplete="new-password"><small>Mínimo 8 caracteres.</small></div>' +
      (nuevo ? "" : '<label class="recordar"><input type="checkbox" id="uA"' + (u.activo === "no" ? "" : " checked") + "> Usuario activo (puede ingresar)</label>");
    var m = ventana(nuevo ? "Nuevo usuario" : "Editar " + u.usuario, html, [{ t: "Volver" }, { t: "Guardar", cls: "btn-p", fn: function (cerrar, b) {
      var q = function (s) { return m.v.querySelector(s); };
      var d = { usuario: nuevo ? q("#uU").value.trim().toLowerCase() : u.usuario, nombre: q("#uN").value.trim(), rol: q("#uR").value, clave: q("#uC").value };
      if (!nuevo) d.activo = q("#uA").checked ? "sí" : "no";
      if (nuevo && d.clave.length < 8) return O.aviso("La clave debe tener al menos 8 caracteres.", "error");
      if (!nuevo && d.clave && d.clave.length < 8) return O.aviso("La clave nueva debe tener al menos 8 caracteres.", "error");
      ocupado(b, true);
      seguro(pedir("guardarUsuario", d).then(function (r) { ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error"); cerrar(); O.aviso("Usuario guardado.", "ok"); ir("usuarios"); }).catch(function (e) { ocupado(b, false); throw e; }));
    } }]);
  }
  function vCuenta() {
    $("sec").innerHTML = '<div class="cabeza"><h2>Mi clave</h2></div><div class="tarjeta" style="max-width:460px"><p class="nota">Usuario: <b>' + esc(S.usuario) + "</b> · " + esc(S.rol) + "</p>" +
      '<div class="campo"><label class="et" for="cA">Clave actual</label><input id="cA" type="password" autocomplete="current-password"></div>' +
      '<div class="campo"><label class="et" for="cN">Clave nueva</label><input id="cN" type="password" autocomplete="new-password"><small>Mínimo 8 caracteres.</small></div>' +
      '<div class="campo"><label class="et" for="cR">Repite la clave nueva</label><input id="cR" type="password" autocomplete="new-password"></div><button class="btn btn-p" id="btnClave">Cambiar mi clave</button></div>';
    $("btnClave").onclick = function () {
      var a = $("cA").value, n = $("cN").value, b = this;
      if (n.length < 8) return O.aviso("La clave nueva debe tener al menos 8 caracteres.", "error");
      if (n !== $("cR").value) return O.aviso("Las dos claves nuevas no son iguales.", "error");
      ocupado(b, true);
      seguro(pedir("cambiarClave", { actual: a, nueva: n }).then(function (r) { ocupado(b, false); if (!r.ok) return O.aviso(r.mensaje, "error"); ["cA", "cN", "cR"].forEach(function (x) { $(x).value = ""; }); O.aviso("Clave cambiada.", "ok"); }).catch(function (e) { ocupado(b, false); throw e; }));
    };
  }

  /* ================= Papelera y bitácora ================= */
  function vPapelera() {
    return pedir("papelera").then(function (r) {
      if (!r.ok) throw new Error(r.mensaje);
      var l = r.datos || [], nombres = { Resenas: "Reseña", Servicios: "Servicio", Especialidades: "Especialidad", Promociones: "Promoción", Citas: "Cita" };
      $("sec").innerHTML = '<div class="cabeza"><h2>Papelera</h2></div><p class="nota">Lo que eliminas queda aquí. Puedes devolverlo a su lugar.</p>' +
        (l.length ? '<div class="tarjeta"><table class="tabla"><thead><tr><th>Qué</th><th>Detalle</th><th class="ocultar-cel">Cuándo / quién</th><th></th></tr></thead><tbody>' + l.map(function (x, i) {
          return "<tr><td>" + esc(nombres[x.pestana] || x.pestana) + "</td><td>" + esc(x.resumen) + '</td><td class="ocultar-cel">' + esc(x.fecha) + " · " + esc(x.usuario) + '</td><td><button class="btn btn-g btn-peq" data-i="' + i + '">Restaurar</button></td></tr>';
        }).join("") + "</tbody></table></div>" : '<div class="vacio">La papelera está vacía.</div>');
      var tb = $("sec").querySelector("tbody");
      if (tb) tb.onclick = function (e) { var b = e.target.closest("[data-i]"); if (!b) return; ocupado(b, true, "…"); seguro(pedir("restaurar", { id: l[Number(b.getAttribute("data-i"))].id }).then(function (r) { O.aviso(r.ok ? "Restaurado." : r.mensaje, r.ok ? "ok" : "error"); ir("papelera"); })); };
    });
  }
  function vBitacora() {
    return pedir("bitacora").then(function (r) {
      if (!r.ok) throw new Error(r.mensaje);
      var l = r.datos || [];
      $("sec").innerHTML = '<div class="cabeza"><h2>Bitácora</h2><input id="bBuscar" placeholder="Buscar…" style="max-width:240px"></div><p class="nota">Registro de ingresos, cambios y avisos de seguridad (últimos 400).</p><div class="tarjeta"><table class="tabla"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th class="ocultar-cel">Detalle</th></tr></thead><tbody id="bFilas"></tbody></table></div>';
      var pintar = function (t) {
        t = (t || "").toLowerCase();
        $("bFilas").innerHTML = l.filter(function (x) { return !t || (x.fecha + x.usuario + x.accion + x.detalle).toLowerCase().indexOf(t) >= 0; }).map(function (x) {
          return "<tr" + (/aviso|error/.test(x.accion) ? ' style="background:#fff8ec"' : "") + "><td>" + esc(x.fecha) + "</td><td>" + esc(x.usuario) + "</td><td>" + esc(x.accion) + '</td><td class="ocultar-cel">' + esc(x.detalle) + "</td></tr>";
        }).join("");
      };
      pintar(""); $("bBuscar").oninput = function () { pintar(this.value); };
    });
  }

  inicioAcceso();
  O.registrarApp();
})();
