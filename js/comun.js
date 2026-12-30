/* ODONTOLOGIA · funciones comunes (páginas del paciente, panel e instalador) · v1.0.0 */
(function (g) {
  "use strict";
  var CFG = g.ODONTO_CONFIG || {};
  var DIAS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  /* Datos iniciales: los mismos que crea el script al instalar. Se ven mientras carga o si aún no hay script. */
  var BASE = {
    instalado: false,
    config: {
      consultorio: "Consultorio odontológico", profesional: "Tu odontólogo o odontóloga", especialidad_profesional: "Odontología general y estética",
      logo: "img/logo.webp", favicon: "img/favicon.png", foto_profesional: "img/profesional.webp", foto_profesional_movil: "img/profesional-640.webp",
      portada: "img/portada.webp", portada_movil: "img/portada-movil.webp",
      color_principal: "#0077b6", color_claro: "#00b4d8", color_oscuro: "#023e8a",
      whatsapp: "", telefono: "", correo: "", direccion: "", ciudad: "", mapa_enlace: "", mapa_embed: "",
      facebook: "", instagram: "", tiktok: "", youtube: "",
      portada_titulo: "Sonrisas saludables y", portada_resaltado: "estética dental profesional",
      portada_texto: "Atención odontológica integral para el cuidado de tu sonrisa, con enfoque preventivo, estético y personalizado. Atendemos con cita previa.",
      nosotros_titulo: "Sobre nosotros",
      nosotros_texto: "Brindamos atención dental integral, priorizando la prevención, el diagnóstico oportuno y el cuidado estético de la sonrisa.\nCada tratamiento se define según una valoración odontológica personalizada, con atención profesional, responsable y orientada al bienestar del paciente.",
      confianza: "Atención profesional | Evaluación personalizada según las necesidades del paciente.\nEquipo moderno | Consultorio ordenado y enfocado en atención odontológica integral.\nBioseguridad | Higiene y cuidado durante cada valoración.\nCuidado integral | Salud bucal, estética y bienestar del paciente.",
      aviso_servicios: "Todo tratamiento odontológico se define únicamente después de una valoración profesional personalizada.",
      aviso_general: "", mensaje_whatsapp: "Hola, deseo agendar una cita odontológica.",
      aviso_legal: "Este sitio es informativo y no sustituye la valoración odontológica profesional.",
      privacidad: "Tus datos se usan solo para gestionar tu cita y se manejan de forma confidencial.",
      horario_1: "09:00-13:00, 15:00-18:00", horario_2: "09:00-13:00, 15:00-18:00", horario_3: "09:00-13:00, 15:00-18:00",
      horario_4: "09:00-13:00, 15:00-18:00", horario_5: "09:00-13:00, 15:00-18:00", horario_6: "09:00-13:00", horario_7: "",
      citas_activas: "sí", mostrar_precios: "no", citas_confirmar_solas: "no", cita_minutos: "30", cita_dias_adelante: "30", cita_anticipacion_horas: "2", dias_cerrados: "",
      cita_texto_confirmada: "Recibimos tu solicitud. Te confirmaremos la cita por WhatsApp.", zona_horaria: "America/Guayaquil"
    },
    servicios: [
      ["Odontología general", "Consulta, diagnóstico, limpieza dental profesional y control preventivo.", "general"],
      ["Estética dental", "Diseño de sonrisa, blanqueamiento, carillas y armonización estética.", "estetica"],
      ["Ortodoncia", "Valoración para brackets, ortodoncia convencional y seguimiento.", "ortodoncia"],
      ["Rehabilitación oral", "Coronas, puentes, prótesis removibles e implantes según valoración.", "rehabilitacion"],
      ["Odontología preventiva", "Profilaxis, aplicación de flúor, sellantes y educación en higiene oral.", "preventiva"],
      ["Atención familiar", "Atención para adultos, orientación para niños y control familiar.", "familiar"]
    ].map(function (s, i) { return { id: "base-" + (i + 1), nombre: s[0], descripcion: s[1], precio: "", duracion_min: "30", foto: "img/" + s[2] + ".webp", foto_movil: "img/" + s[2] + "-640.webp" }; }),
    especialidades: [
      { id: "e1", nombre: "Odontología general", descripcion: "Diagnóstico y tratamiento integral." },
      { id: "e2", nombre: "Estética dental", descripcion: "Blanqueamiento, carillas y diseño de sonrisa." },
      { id: "e3", nombre: "Ortodoncia", descripcion: "Corrección de la posición de los dientes." }
    ],
    promociones: [], resenas: []
  };

  function hayScript() { return /^https:\/\/script\.google(usercontent)?\.com\/.+\/exec$/.test(CFG.URL_SCRIPT || ""); }
  function api(accion, datos, get) {
    if (!hayScript()) return Promise.reject(new Error("sin-script"));
    var corta = get && window.AbortController ? new AbortController() : null, reloj = corta ? setTimeout(function () { corta.abort(); }, 25000) : 0;
    var pedir = get
      ? fetch(CFG.URL_SCRIPT + "?" + new URLSearchParams(Object.assign({ accion: accion }, datos || {})) + "&_=" + Date.now(), corta ? { signal: corta.signal } : undefined)
      : fetch(CFG.URL_SCRIPT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ accion: accion }, datos || {})) });
    return pedir.then(function (r) { clearTimeout(reloj); return r.json(); }, function (e) { clearTimeout(reloj); throw e; });
  }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  /* Solo enlaces https o archivos propios (img/, iconos/): nada de javascript: */
  function url(v) {
    v = String(v || "").trim();
    if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v;
    if (/^(img|iconos)\/[a-z0-9._\-\/]+$/i.test(v) && v.indexOf("..") < 0) return v;
    return "";
  }
  function soloNum(t) { return String(t || "").replace(/\D/g, ""); }
  function wa(numero, texto) {
    var n = soloNum(numero).replace(/^0(\d{9})$/, "593$1");
    return n.length >= 9 ? "https://wa.me/" + n + (texto ? "?text=" + encodeURIComponent(texto) : "") : "";
  }
  function guardarLocal(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function leerLocal(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function unir(datos) {
    var d = JSON.parse(JSON.stringify(BASE));
    if (datos) { Object.assign(d.config, datos.config || {}); ["servicios", "especialidades", "promociones", "resenas"].forEach(function (k) { if (Array.isArray(datos[k])) d[k] = datos[k]; }); d.instalado = true; }
    return d;
  }
  /* Pinta al instante lo último conocido y luego lo actualiza desde el script */
  function cargarPublico(pintar) {
    var clave = "odonto_publico_" + (CFG.URL_SCRIPT || "base").slice(-24), ultimo = leerLocal(clave);
    pintar(unir(ultimo), { desdeCache: true });
    if (!hayScript()) return;
    api("publico", {}, true).then(function (r) {
      if (!r || !r.ok || !r.instalado || !r.datos) return;
      guardarLocal(clave, r.datos);
      if (JSON.stringify(r.datos) !== JSON.stringify(ultimo)) pintar(unir(r.datos), { desdeCache: false });
    }).catch(function () {});
  }
  function color(v, def) { return /^#[0-9a-f]{6}$/i.test(String(v || "")) ? v : def; }
  function tema(c) {
    var r = document.documentElement.style;
    r.setProperty("--principal", color(c.color_principal, "#0077b6"));
    r.setProperty("--claro", color(c.color_claro, "#00b4d8"));
    r.setProperty("--oscuro", color(c.color_oscuro, "#023e8a"));
    var fav = url(c.favicon);
    if (fav) document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]').forEach(function (l) { l.href = fav; });
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = color(c.color_oscuro, "#023e8a");
  }
  function rangos(t) {
    return String(t || "").split(/[,;]/).map(function (p) { var m = /(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/.exec(p); return m ? [m[1], m[2]] : null; }).filter(Boolean);
  }
  /* Agrupa días con el mismo horario: «Lunes a Viernes: 09:00 - 13:00 y 15:00 - 18:00» */
  function horario(c) {
    var out = [], i = 1;
    while (i <= 7) {
      var h = String(c["horario_" + i] || "").trim(), j = i;
      while (j < 7 && String(c["horario_" + (j + 1)] || "").trim() === h) j++;
      if (h) out.push({ dias: DIAS[i] + (j > i ? (j === i + 1 ? " y " : " a ") + DIAS[j] : ""), horas: rangos(h).map(function (r) { return r[0] + " - " + r[1]; }).join(" y ") });
      i = j + 1;
    }
    return out;
  }
  function fechaLarga(f) { var p = String(f).split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)); var ds = d.getUTCDay() || 7; return DIAS[ds] + " " + Number(p[2]) + " de " + MESES[+p[1] - 1]; }
  function hoyEn(zona) {
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: zona || "America/Guayaquil", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function sumarDias(f, n) { var d = new Date(f + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function diaSemana(f) { return new Date(f + "T12:00:00Z").getUTCDay() || 7; }
  function aviso(m, tipo) {
    var a = document.getElementById("aviso"); if (!a) return;
    a.textContent = m; a.className = "aviso ver" + (tipo ? " " + tipo : "");
    clearTimeout(aviso.t); aviso.t = setTimeout(function () { a.className = "aviso"; }, tipo === "error" ? 6000 : 4000);
  }
  function precio(v) { var n = Number(String(v || "").replace(",", ".")); return String(v || "").trim() !== "" && !isNaN(n) ? "$" + n.toFixed(n % 1 ? 2 : 0) : ""; }
  function registrarApp() { if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(function () {}); }

  g.ODONTO = { CFG: CFG, BASE: BASE, DIAS: DIAS, hayScript: hayScript, api: api, esc: esc, url: url, wa: wa, soloNum: soloNum,
    cargarPublico: cargarPublico, tema: tema, horario: horario, rangos: rangos, fechaLarga: fechaLarga, hoyEn: hoyEn, sumarDias: sumarDias,
    diaSemana: diaSemana, aviso: aviso, precio: precio, leerLocal: leerLocal, guardarLocal: guardarLocal, registrarApp: registrarApp,
    PRIVACIDAD_VERSION: "PR-2" }; /* 1.4.2 · si cambia el texto de privacidad.html (sitio.js), subir este número */
})(window);
