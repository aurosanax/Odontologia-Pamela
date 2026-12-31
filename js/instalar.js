/* ODONTOLOGIA · instalador de 5 minutos · pantalla 1.2.0
   (lo mejor de MiPedido 3.1.76 + IASYN 2 instalacion.js 1.6.0)
   1) Licencia IAS OBLIGATORIA y solo de Odontología (validarLicencia en la tienda; si no responde reintenta 8 × 15 s; sin licencia no se instala).
   2) Dirección /exec revisada al pegarla: otro sistema · script viejo · ya instalado (muestra sus enlaces y oculta el formulario).
   3) Avisos junto a cada casilla, código corto automático, ojito, clave ≥ 8.
   4) «¿Instalar?», doble toque bloqueado y se revisa OTRA VEZ la hoja justo antes de instalar (nunca dos veces).
   5) Barra sin «Error» falso: si Google tarda, revisa sola cada 5 s hasta 3 min.
   6) ✅ por paso, amarra la licencia (amarrarLicencia) y «¡Listo!» con 4 QR (Dueño, Secretaria, Pacientes, Citas) + copiar + WhatsApp.
   La licencia NUNCA va en los enlaces ni en los QR. Habla directo con la /exec pegada (no con la de js/config.js). */
(function (g) {
  "use strict";
  var O = g.ODONTO, esc = O.esc, CFG = O.CFG;
  var TIENDA = "https://script.google.com/macros/s/AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg/exec";
  var FORMATO_LIC = /^IAS-\d{6}-[A-Z0-9]{4,8}$/;
  var $ = function (id) { return document.getElementById(id); };
  var lic = { codigo: "", r: "" }, ex = { url: "", ok: false, version: "", hojas: 0 };
  var turnoLic = 0, turnoEx = 0, reintento = null, reintentos = 0, codigoTocado = false, trabajando = false;

  /* ---------- utilidades ---------- */
  function msg(id, tipo, t) { var e = $(id); if (e) { e.className = "ins-msg " + (tipo || ""); e.textContent = t || ""; } }
  function marcar(id, tipo) { var e = $(id); if (e) { e.classList.remove("bien", "mal"); if (tipo) e.classList.add(tipo); } }
  var cortoDe = null; // 1.5.4: enlace corto que devolvió la tienda al vincular
  function idExec(u) { var m = /\/macros\/s\/([A-Za-z0-9_-]{20,120})\/exec$/.exec(String(u || "")); return m ? m[1] : ""; }
  function limpiarExec(v) {
    var m = /^https:\/\/script\.google\.com\/(?:a\/[^/]+\/)?macros\/s\/([A-Za-z0-9_-]{20,120})\/(?:exec|dev)/.exec(String(v || "").trim().replace(/\s+/g, ""));
    return m ? "https://script.google.com/macros/s/" + m[1] + "/exec" : "";
  }
  /* 1.6.6 · la dirección decide el consultorio: nombre.iasyndigital.fyi (gratis) o dominio propio. Nunca ?x ni ?c. */
  var RESERVADOS = /^(odontologia|www|medico|pedidos|boutique|tienda|panel|admin|api|mail|app|salud|max|maxsalud|tarjetas|iasyn|toqueurbano|aurosanax)$/;
  function dominioDe(t) {
    t = String(t || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
    if (!t || /\.(github\.io|pages\.dev)$/.test(t) || /(^|\.)iasyndigital\.fyi$/.test(t)) return "";
    return /^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(t) ? t : "";
  }
  function sitioDe(codigo, dominio) {
    var d = dominioDe(dominio); if (d) return d;
    codigo = nombreDe(codigo);
    return codigo.length >= 3 && !RESERVADOS.test(codigo) ? codigo + ".iasyndigital.fyi" : "";
  }
  /* 1.6.7 · el nombre de la dirección acepta guion: «Dr-Pérez» → dr-perez */
  function nombreDe(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9-]+/g, "").replace(/-{2,}/g, "-").slice(0, 40).replace(/^-|-$/g, ""); }
  /* 1.6.7 · DIRECCIONES ÚNICAS: cada hoja tiene su ID; la dirección es solo el letrero. Nunca se entrega la de otro consultorio. */
  function execDe(sitio) {
    var L = CFG.SITIOS_CLINICAS || {}, de = function (s) { return Object.prototype.hasOwnProperty.call(L, s) ? String(L[s] || "").trim() : ""; }, v = de(sitio);
    return de(v) || v;
  }
  function sitioDeExec(url) { var L = CFG.SITIOS_CLINICAS || {}, k; for (k in L) if (String(L[k]).trim() === url) return k; return ""; }
  function ocupada(sitio, url) { return !!sitio && ((CFG.SITIOS_PRINCIPALES || []).indexOf(sitio) >= 0 || (!!execDe(sitio) && execDe(sitio) !== url)); }
  function nombreLibre(codigo, url) {
    var b = nombreDe(codigo).slice(0, 36) || "consultorio", i, n;
    for (i = 1; i < 200; i++) { n = i === 1 ? b : b + i; var s = sitioDe(n, ""); if (s && !ocupada(s, url)) return n; }
    return "";
  }
  function datosActivar(nombre, sitio, url) { return ["Activar consultorio", "Consultorio: " + nombre, "Sitio: " + sitio, "Script: " + url].join("\n"); }
  function compartido() { return ((CFG.SITIOS_PRINCIPALES || []).length > 0); }
  function codigoDe(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "").slice(0, 40); }
  function versionMenor(a, b) { var x = String(a || "0").split(".").map(Number), y = String(b || "0").split(".").map(Number); for (var i = 0; i < 3; i++) { if ((x[i] || 0) < (y[i] || 0)) return true; if ((x[i] || 0) > (y[i] || 0)) return false; } return false; }
  function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function pedir(url, opciones, ms) {
    var ctl = g.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 20000);
    if (ctl) opciones.signal = ctl.signal; opciones.cache = "no-store";
    return fetch(url, opciones).then(function (r) { if (!r.ok) return { red: true }; return r.json().catch(function () { return { raro: true }; }); })
      .catch(function (e) { return { red: true, tiempo: !!(e && e.name === "AbortError") }; })
      .then(function (x) { clearTimeout(t); return x; });
  }
  function post(url, cuerpo, ms) { return pedir(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(cuerpo) }, ms); }
  var yaIns = null, unida = "";
  function estadoDe(url, ms) { return pedir(url + "?accion=estado&_=" + Date.now(), { method: "GET" }, ms); }
  function confirmar(titulo, texto, si) {
    return new Promise(function (ok) {
      var v = document.createElement("div"); v.className = "velo";
      v.innerHTML = '<div class="ventana" role="dialog" aria-modal="true"><div class="v-cab"><h3>' + esc(titulo) + '</h3></div><div class="v-cuerpo"><p>' + esc(texto) + '</p></div><div class="v-pie"><button type="button" class="btn btn-g">No</button><button type="button" class="btn btn-p">' + esc(si) + "</button></div></div>";
      var b = v.querySelectorAll(".v-pie button");
      b[0].onclick = function () { v.remove(); ok(false); }; b[1].onclick = function () { v.remove(); ok(true); };
      document.body.appendChild(v);
    });
  }

  /* ---------- 1) Licencia (obligatoria, solo de Odontología) ---------- */
  function revisarLicencia(esReintento) {
    var cod = String($("iLic").value || "").toUpperCase().replace(/\s+/g, ""), turno = ++turnoLic;
    clearTimeout(reintento); if (!esReintento) reintentos = 0;
    lic = { codigo: cod, r: "" }; marcar("iLic", ""); habilitar();
    if (!cod) return msg("mLic", "espera", "Pega el código de licencia. Se crea en el panel de IASYN › 🔑 Licencias.");
    if (!FORMATO_LIC.test(cod)) { marcar("iLic", "mal"); lic.r = "formato"; return msg("mLic", "aviso", "Revisa el código. Es así: IAS-261206-7K2PQ"); }
    msg("mLic", "espera", "⏳ Revisando la licencia en IASYN…");
    return post(TIENDA, { accion: "validarLicencia", codigo: cod }, 15000).then(function (r) {
      if (turno !== turnoLic) return;
      if (r.red || r.raro) {
        lic.r = "sin_tienda";
        if (reintentos < 8) { reintentos++; reintento = setTimeout(function () { revisarLicencia(true); }, 15000); }
        return msg("mLic", "aviso", "La tienda IASYN no respondió. Vuelvo a intentar sola en unos segundos; sin licencia revisada no se instala.");
      }
      var tipo = String(r.producto_tipo || "") + " " + String(r.producto || "");
      if (r.ok !== true) { marcar("iLic", "mal"); lic.r = "mal"; return msg("mLic", "mal", "❌ " + (r.mensaje || "Licencia no válida.") + " Revísala en el panel › 🔑 Licencias."); }
      if (!/odonto/i.test(tipo)) { marcar("iLic", "mal"); lic.r = "otro"; return msg("mLic", "mal", "⛔ Esta licencia es de otro producto (" + (r.producto || r.producto_tipo || "sin producto") + "). Crea una de Odontología en el panel › 🔑 Licencias."); }
      if (r.instalada === true) { marcar("iLic", "mal"); lic.r = "instalada"; return msg("mLic", "mal", "⛔ Esta licencia ya está instalada en otro consultorio. Usa otra, o en el panel toca «♻ Liberar instalación»."); }
      if (r.color === "rojo" || r.estado === "cerrada") { marcar("iLic", "mal"); lic.r = "cerrada"; return msg("mLic", "mal", "⛔ Esta licencia está cerrada o vencida. Renuévala en el panel."); }
      lic.r = "bien"; marcar("iLic", "bien");
      msg("mLic", "bien", "✅ Licencia válida" + (r.cliente ? " · " + r.cliente : "") + (r.vence ? " · vence " + r.vence : ""));
      habilitar(); unirLicencia();
    });
  }

  /* ---------- 2) Dirección /exec ---------- */
  function revisarExec() {
    var crudo = String($("iUrl").value || "").trim(), url = limpiarExec(crudo), turno = ++turnoEx;
    ex = { url: url, ok: false, version: "", hojas: 0 }; yaIns = null;
    $("yaInstalado").classList.add("oculto"); $("formInstalar").classList.remove("oculto");
    marcar("iUrl", ""); habilitar();
    if (!crudo) return Promise.resolve(msg("mUrl", "", ""));
    if (!url) { marcar("iUrl", "mal"); return Promise.resolve(msg("mUrl", "mal", "Esa no es una dirección de Apps Script. Debe terminar en /exec.")); }
    msg("mUrl", "espera", "⏳ Revisando la hoja…");
    return estadoDe(url, 20000).then(function (e) {
      if (turno !== turnoEx) return;
      if (e.red) { marcar("iUrl", "mal"); return msg("mUrl", "mal", e.tiempo ? "Google tardó mucho. Vuelve a pegarla." : "No responde. Revisa que esté implementada como «Aplicación web» con acceso «Cualquier usuario»."); }
      if (!e || e.ok !== true || e.sistema !== "ODONTOLOGIA") { marcar("iUrl", "mal"); return msg("mUrl", "mal", "⛔ Esa dirección es de otro sistema. La hoja debe ser copia de ODONTOLOGIA-MAESTRO."); }
      if (versionMenor(e.version, CFG.SCRIPT)) { marcar("iUrl", "mal"); return msg("mUrl", "mal", "El script de esa hoja es viejo (" + e.version + "). Copia otra vez del MAESTRO o pega el script " + CFG.SCRIPT + " y publica una «Nueva versión»."); }
      if (e.instalado) { marcar("iUrl", "mal"); msg("mUrl", "aviso", "⚠ Este consultorio ya está instalado" + (e.consultorio ? ": «" + e.consultorio + "»" : "") + ". No se instala dos veces."); yaIns = { url: url, e: e }; mostrarYaInstalado(url, e); return unirLicencia(); }
      if (e.usada === true) { marcar("iUrl", "mal"); return msg("mUrl", "mal", "⛔ Esta hoja ya tiene datos de otro consultorio. Haga una copia nueva de la hoja MAESTRA y pegue esa dirección. No se cambió nada."); }
      /* script anterior a 1.6.2: no sabe decir si la hoja está usada; si ya tiene pestañas, se pregunta */
      var dudosa = e.usada !== false && (e.hojas || []).some(function (h) { return h.nombre === "Citas" && h.existe; });
      ex = { url: url, dudosa: dudosa, ok: true, version: e.version, hojas: (e.hojas || []).length };
      marcar("iUrl", "bien"); msg("mUrl", "bien", "✅ Conectada · script " + e.version + " · hoja «" + (e.hoja || "") + "» · lista para instalar");
      habilitar();
    });
  }
  function mostrarYaInstalado(url, e) {
    var caja = $("yaInstalado"), nombre = e.consultorio || "Consultorio", dom = dominioDe($("iDominio").value);
    /* 1.6.7 · solo se dan enlaces de la dirección que YA abre esta misma hoja; si no está activada, se dan los datos para activarla. */
    var propia = !compartido() || url === CFG.URL_FIJA, activo = propia ? "" : sitioDeExec(url);
    if (propia || activo) {
      caja.innerHTML = '<p class="nota"><b>✅ ' + esc(nombre) + "</b> · ábrelo con estos enlaces:</p>" +
        enlaces(activo).map(function (x) { return '<a class="btn btn-g" href="' + esc(x.enlace) + '">' + esc(x.quien) + "</a> "; }).join("") + '<p class="ins-msg" id="mUnir"></p>';
    } else {
      var sitio = dom && !ocupada(dom, url) ? dom : sitioDe(nombreLibre($("iCodigo").value || codigoDe(nombre), url), "");
      caja.innerHTML = '<p class="nota"><b>✅ ' + esc(nombre) + "</b> · instalado, pero su dirección todavía no está activada. Dirección libre: <b>" + esc(sitio) + '</b></p><button type="button" class="btn btn-g" id="btnActivarYa">Copiar datos para activar</button><p class="ins-msg" id="mUnir"></p>';
      $("btnActivarYa").onclick = function () { copiar(datosActivar(nombre, sitio, url), "Datos copiados."); };
    }
    caja.classList.remove("oculto"); $("formInstalar").classList.add("oculto");
  }
  /* 1.5.1 · consultorio YA instalado + licencia válida: une la licencia sin instalar ni tocar la hoja (solo avisa a la tienda). */
  function unirLicencia() {
    if (!yaIns || !$("mUnir")) return Promise.resolve();
    var url = yaIns.url, e = yaIns.e, clave = lic.codigo + "|" + url;
    if (lic.r !== "bien") { msg("mUnir", "aviso", "Para vincular la licencia de este consultorio, escribe un código válido en el paso 1."); return Promise.resolve(); }
    if (unida === clave) return Promise.resolve();
    unida = clave; msg("mUnir", "espera", "⏳ Vinculando la licencia a este consultorio…");
    return post(TIENDA, { accion: "amarrarLicencia", codigo: lic.codigo, url_exec: url, gmail: "", version: String(e.version || "") }, 15000).then(function (j) {
      if (!yaIns || yaIns.url !== url) return;
      if (j && j.ok === true) return msg("mUnir", "bien", "✅ Licencia " + lic.codigo + " vinculada a «" + (e.consultorio || "este consultorio") + "». No se cambió nada de la hoja.");
      unida = "";
      var m = (j && !j.red && !j.raro && j.mensaje) || "";
      msg("mUnir", "mal", /ya está instalada/i.test(m) ? "⛔ Esta licencia ya está vinculada a otro consultorio. En el panel toca «♻ Liberar instalación» o usa otra." : (m ? "⛔ " + m : "La tienda no respondió. Vuelve a escribir el código para reintentar."));
    });
  }

  /* ---------- 3) Datos ---------- */
  function datos() {
    var v = function (id) { return String($(id).value || "").trim(); };
    return { consultorio: v("iConsultorio"), codigo: nombreDe($("iCodigo").value), dominio: v("iDominio"), profesional: v("iProfesional"), nombre: v("iNombre"), usuario: v("iUsuario").toLowerCase(), clave: $("iClave").value, clave2: $("iClave2").value };
  }
  function revisarDatos(todo) {
    var d = datos(), malos = 0;
    function campo(id, m, problema, bien) {
      var tocado = todo || $(id).dataset.tocado === "1";
      if (problema) { malos++; if (tocado) { marcar(id, "mal"); msg(m, "aviso", "⚠ " + problema); } else { marcar(id, ""); msg(m, "", ""); } }
      else { marcar(id, $(id).value ? "bien" : ""); msg(m, bien ? "bien" : "", bien || ""); }
    }
    campo("iConsultorio", "mConsultorio", !d.consultorio ? "Escribe el nombre del consultorio." : "");
    var sitio = sitioDe(d.codigo, d.dominio);
    campo("iCodigo", "mCodigo", d.codigo.length < 3 ? "Mínimo 3 letras o números, sin espacios (ej. sonrisaclara)." : RESERVADOS.test(d.codigo) ? "Ese nombre está reservado. Elija otro." : compartido() && !d.dominio && ocupada(sitio, ex.url) ? "Esa dirección ya la usa otro consultorio. Pruebe con: " + nombreLibre(d.codigo, ex.url) : "", sitio && !d.dominio ? "Su sitio: " + sitio : "");
    campo("iDominio", "mDominio", d.dominio && !dominioDe(d.dominio) ? "Escriba un dominio válido (ej. www.odontologiaperez.com), sin github.io ni iasyndigital.fyi." : compartido() && d.dominio && ocupada(sitio, ex.url) ? "Ese dominio ya lo usa otro consultorio. Revíselo." : "", d.dominio ? "Su sitio: " + sitio : "");
    campo("iProfesional", "mProfesional", "");
    campo("iUsuario", "mUsuario", !/^[a-z0-9._-]{3,30}$/.test(d.usuario) ? "De 3 a 30 letras o números, sin espacios (ej. ana)." : "");
    campo("iNombre", "mNombre", !d.nombre ? "Escribe el nombre del dueño." : "");
    campo("iClave", "mClave", d.clave.length < 8 ? "Al menos 8 caracteres." : "", d.clave && !/\d/.test(d.clave) ? "Sirve. Más segura con un número." : "");
    campo("iClave2", "mClave2", !d.clave2 || d.clave2 !== d.clave ? "Las dos claves deben ser iguales." : "");
    return malos === 0;
  }
  function habilitar() {
    var listo = lic.r === "bien" && ex.ok && revisarDatos(false);
    $("btnInstalar").disabled = !listo || trabajando;
    msg("mBoton", "", listo ? "" : lic.r !== "bien" ? "Falta la licencia (paso 1)." : !ex.ok ? "Falta la dirección de la hoja (paso 2)." : "Revisa los datos.");
  }

  /* ---------- 4) Instalar ---------- */
  var PASOS = [["conexion", "Conexión con la hoja"], ["hojas", "Pestañas de la hoja"], ["fotos", "Carpeta de fotos"], ["dueno", "Usuario dueño"], ["licencia", "Licencia"]];
  function pintarPasos(est) { $("pasos").innerHTML = PASOS.map(function (p) { var e = est[p[0]] || ["⬜", ""]; return "<li>" + e[0] + " " + esc(p[1]) + (e[1] ? " <small>· " + esc(e[1]) + "</small>" : "") + "</li>"; }).join(""); }
  function avance(pct, t) { $("barra").style.width = Math.max(0, Math.min(100, pct)) + "%"; if (t != null) $("mAvance").textContent = t; }
  function mostrarForm(si) { ["pasoLic", "pasoExec", "formInstalar", "pasoHoja"].forEach(function (id) { $(id).classList.toggle("oculto", !si); }); $("avance").classList.toggle("oculto", si); }

  function instalar(ev) {
    ev.preventDefault();
    if (trabajando) return;
    if (lic.r !== "bien") return O.aviso("Primero pega un código de licencia válido (paso 1).", "error");
    if (!revisarDatos(true) || !ex.ok) return O.aviso("Revisa los avisos en amarillo antes de instalar.", "error");
    var d = datos(), url = ex.url;
    trabajando = true; habilitar();
    confirmar("¿Instalar «" + d.consultorio + "»?", (ex.dudosa ? "OJO: esta hoja ya tiene pestañas. Ábrala y mire «Citas» y «Fichas»: si hay pacientes, toque «No» y use una copia nueva de la MAESTRA. " : "") + "Se crean las pestañas, la carpeta de fotos y el usuario dueño en esa hoja. Se hace una sola vez.", ex.dudosa ? "Está vacía, instalar" : "Sí, instalar").then(function (si) {
      if (!si) { trabajando = false; habilitar(); return; }
      msg("mBoton", "espera", "⏳ Revisando la hoja otra vez…");
      return estadoDe(url, 20000).then(function (e0) { /* revisa justo antes: nunca instala dos veces */
        if (e0 && e0.ok === true && e0.instalado) { trabajando = false; marcar("iUrl", "mal"); msg("mUrl", "aviso", "⚠ Este consultorio ya está instalado. No se instala dos veces."); mostrarYaInstalado(url, e0); return; }
        mostrarForm(false);
        var est = { conexion: ["✅", "script " + ex.version] }; pintarPasos(est);
        avance(15, "Creando pestañas, carpeta de fotos y dueño… (Google tarda 1 o 2 minutos)");
        var subir = setInterval(function () { var w = parseFloat($("barra").style.width) || 15; if (w < 80) avance(w + 3); }, 2500);
        return post(url, { accion: "instalar", consultorio: d.consultorio, profesional: d.profesional, nombre: d.nombre, usuario: d.usuario, clave: d.clave }, 150000).then(function (r) {
          clearInterval(subir);
          if (!r.red && !r.raro && r.ok !== true && !/ya está instalado/i.test(r.mensaje || "")) {
            trabajando = false; avance(0, ""); mostrarForm(true); habilitar();
            return O.aviso((r.mensaje || "Google no aceptó los datos.") + " Corrige y vuelve a tocar «Instalar».", "error");
          }
          return confirmarInstalado(url, r.red || r.raro).then(function (e) {
            if (!e) { avance(92, "Google no respondió a tiempo. Abre esta página otra vez y pega la misma dirección: si dice «ya instalado», salió bien."); est.hojas = ["⏳", "sin confirmar"]; pintarPasos(est); trabajando = false; return; }
            var hs = e.hojas || [], faltan = hs.filter(function (h) { return !h.existe; }).length;
            est.hojas = faltan ? ["⚠", "faltan " + faltan + "; se crean solas al entrar"] : ["✅", hs.length + " pestañas"];
            est.fotos = e.carpeta ? ["✅", "creada"] : ["⚠", "se crea sola con la primera foto"];
            est.dueno = ["✅", "«" + d.usuario + "»"];
            pintarPasos(est); avance(95, "Amarrando la licencia…");
            return amarrar(url).then(function (l) { est.licencia = l; pintarPasos(est); avance(100, "✅ Instalación completa"); mostrarListo(d, url); });
          });
        });
      });
    });
  }
  /* Si Google tardó o se cortó NO es error: se pregunta a la hoja cada 5 s hasta 3 min. */
  function confirmarInstalado(url, tardo) {
    var i = 0;
    function vuelta() {
      if (i >= 36) return Promise.resolve(null);
      if (tardo || i > 0) avance(Math.min(92, 80 + i), "Google sigue trabajando. No cierres esta página; reviso sola cada 5 segundos…");
      i++;
      return estadoDe(url, 20000).then(function (s) { if (s && s.ok === true && s.instalado) return s; return esperar(i === 1 && !tardo ? 0 : 5000).then(vuelta); });
    }
    return vuelta();
  }
  function amarrar(url) {
    return post(TIENDA, { accion: "amarrarLicencia", codigo: lic.codigo, url_exec: url, gmail: "", version: String(ex.version || "") }, 15000).then(function (j) {
      if (j && j.ok === true) { cortoDe = /^[a-z0-9]{2,40}$/.test(String(j.corto || "")) ? { url: url, c: j.corto } : null; return ["✅", lic.codigo]; }
      if (j && !j.red && !j.raro) return ["⚠", (j.mensaje || "no se amarró") + " · el consultorio sí quedó instalado"];
      return ["⚠", "la tienda no respondió · el consultorio sí quedó instalado"];
    });
  }

  /* ---------- 5) Listo: 4 enlaces + QR (sin licencia) ---------- */
  function enlaces(sitio) {
    var base = compartido() && sitio ? "https://" + sitio + "/" : String(g.location.href).split("#")[0].split("?")[0].replace(/[^/]*$/, "");
    return [
      { quien: "👑 Dueño", para: "Panel · entra con tu usuario", enlace: base + "panel.html" },
      { quien: "🧑‍💼 Secretaria", para: "Panel · usuario que crea el dueño", enlace: base + "panel.html" },
      { quien: "🙋 Pacientes", para: "Página del consultorio", enlace: base + "index.html" },
      { quien: "📅 Citas", para: "Agendar en línea", enlace: base + "cita.html" }
    ];
  }
  function qr(t) { return "https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&ecc=M&format=png&data=" + encodeURIComponent(t); }
  function copiar(t, aviso) {
    var hecho = function () { O.aviso(aviso || "Enlace copiado.", "ok"); };
    try { if (g.navigator.clipboard) return g.navigator.clipboard.writeText(t).then(hecho, function () { O.aviso("Mantén presionado el enlace para copiarlo."); }); } catch (e) {}
    O.aviso("Mantén presionado el enlace para copiarlo.");
  }
  function mostrarListo(d, url) {
    var sitio = sitioDe(d.codigo, d.dominio), l = enlaces(sitio);
    $("listoTitulo").textContent = "¡Listo! «" + d.consultorio + "» ya funciona";
    $("qrs").innerHTML = l.map(function (e, i) {
      return '<div class="ins-qr"><b>' + esc(e.quien) + '</b><img src="' + esc(qr(e.enlace)) + '" alt="Código QR: ' + esc(e.quien) + '" loading="lazy"><small>' + esc(e.para) + '</small><a href="' + esc(e.enlace) + '" target="_blank" rel="noopener">Abrir</a><button type="button" class="btn btn-g btn-peq" data-copiar="' + i + '">Copiar enlace</button></div>';
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("[data-copiar]"), function (b) { b.addEventListener("click", function () { copiar(l[+b.getAttribute("data-copiar")].enlace); }); });
    $("btnWa").href = "https://wa.me/?text=" + encodeURIComponent("*" + d.consultorio + "* · tus enlaces\n\n" + l.map(function (e) { return e.quien + " (" + e.para + "):\n" + e.enlace; }).join("\n\n") + "\n\nUsuario dueño: " + d.usuario);
    $("btnEntrar").href = l[0].enlace;
    var act = $("activar"), datosAct = datosActivar(d.consultorio, sitio, url);
    if (compartido() && sitio) {
      $("aSitio").textContent = sitio; act.classList.remove("oculto");
      $("btnActivar").onclick = function () { copiar(datosAct, "Datos copiados."); };
      msg("mListo", "", d.dominio ? "Para el dominio propio, el cliente debe apuntar su DNS (CNAME) a este sitio." : "");
    } else { act.classList.add("oculto"); msg("mListo", "", ""); }
    $("avance").classList.add("oculto"); $("listo").classList.remove("oculto");
    trabajando = false; g.scrollTo(0, 0);
  }

  /* ---------- arranque ---------- */
  var q = new URLSearchParams(g.location.search || ""), tLic = null, tEx = null;
  var cLic = String(q.get("lic") || "").toUpperCase(); if (cLic) $("iLic").value = cLic;
  $("iLic").addEventListener("input", function () { clearTimeout(tLic); tLic = setTimeout(revisarLicencia, 500); });
  $("iUrl").addEventListener("input", function () { clearTimeout(tEx); tEx = setTimeout(revisarExec, 400); });
  $("iConsultorio").addEventListener("input", function () { if (!codigoTocado) $("iCodigo").value = codigoDe(this.value); });
  $("iCodigo").addEventListener("input", function () { codigoTocado = true; });
  $("iCodigo").addEventListener("blur", function () { this.value = nombreDe(this.value); });
  Array.prototype.forEach.call(document.querySelectorAll("#formInstalar .ins-in"), function (el) {
    el.addEventListener("blur", function () { el.dataset.tocado = "1"; habilitar(); });
    el.addEventListener("input", habilitar);
  });
  $("formInstalar").addEventListener("submit", instalar);
  revisarLicencia();
  if (/^[A-Za-z0-9_-]{20,120}$/.test(String(q.get("x") || ""))) $("iUrl").value = "https://script.google.com/macros/s/" + q.get("x") + "/exec";
  if ($("iUrl").value) revisarExec();
  // 1.4.7 · franja «Paso N de 4» (solo mira el estado de la pantalla; no cambia nada de la instalación)
  try {
    (function () {
      var lis = document.querySelectorAll("#progreso li"), txt = $("pasoN");
      function pintar() {
        var hecho = [
          $("iUrl").classList.contains("bien"),
          $("iLic").classList.contains("bien"),
          !$("btnInstalar").disabled || !$("avance").classList.contains("oculto") || !$("listo").classList.contains("oculto"),
          !$("listo").classList.contains("oculto")
        ], n = 0;
        while (n < 4 && hecho[n]) n++;
        if (!$("avance").classList.contains("oculto") && n < 3) n = 3;
        Array.prototype.forEach.call(lis, function (li, i) { li.className = hecho[i] ? "hecho" : (i === n ? "actual" : ""); });
        txt.textContent = hecho[3] ? "¡Listo! Todo instalado" : "Paso " + Math.min(n + 1, 4) + " de 4";
      }
      var mo = new MutationObserver(pintar), op = { attributes: true, attributeFilter: ["class", "disabled"] };
      ["iUrl", "iLic", "btnInstalar", "avance", "listo"].forEach(function (id) { mo.observe($(id), op); });
      pintar();
    })();
  } catch (e) { /* la franja es solo ayuda visual */ }
  g.ODONTO_INSTALAR = { codigoDe: codigoDe, limpiarExec: limpiarExec, enlaces: enlaces, nombreDe: nombreDe, ocupada: ocupada, nombreLibre: nombreLibre, sitioDe: sitioDe, versionMenor: versionMenor }; // para las pruebas
})(window);
