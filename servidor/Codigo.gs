/**
 * ODONTOLOGIA · Script del consultorio · v1.6.2 (no se instala sobre una hoja usada: nadie hereda pacientes de otro)
 * v1.6.1 (disponibilidad por día, precios opcionales, hoja limpia)
 * v1.4.7 (cada cita web guarda la prueba del permiso del paciente: versión de la política y fecha)
 * v1.4.0 (agenda fácil: disponibilidad de varios días, «Mi cita», confirmar solas, bloquear horas)
 * Proyecto de Apps Script: «ODONTOLOGIA PAMELA» (el nombre del script NO se cambia).
 *
 * CÓMO SE USA
 * 1. Abre el proyecto de Apps Script, borra todo lo que haya (myFunction) y pega ESTE archivo completo. Guarda.
 * 2. Implementar > Nueva implementación > Aplicación web.
 *    Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario. Autoriza los permisos que pide Google.
 * 3. Copia la dirección que termina en /exec y ponla en js/config.js (o pásala para que la pongan).
 * 4. Abre tusitio/instalar.html: crea las pestañas, columnas y el usuario dueño.
 *
 * REGLAS DE ESTE SCRIPT
 * - Las columnas se buscan POR NOMBRE (fila 1). Puedes mover columnas y pestañas de lugar.
 *   No cambies los títulos de las columnas ni los nombres de las pestañas.
 * - Si falta una columna, el script la agrega sola al final (no reordena nada).
 * - Claves con SHA-256 + sal, sesión con vencimiento, roles y bitácora.
 */
var VERSION = "1.6.2";
var HOJAS = {
  Configuracion: ["clave", "valor", "descripcion"],
  Servicios: ["id", "nombre", "descripcion", "precio", "duracion_min", "foto", "foto_movil", "orden", "activo", "creado"],
  Especialidades: ["id", "nombre", "descripcion", "orden", "activo", "creado"],
  Promociones: ["id", "titulo", "descripcion", "precio", "vence", "foto", "foto_movil", "orden", "activo", "creado"],
  Resenas: ["id", "nombre", "texto", "estrellas", "fecha", "activo", "creado"],
  Citas: ["id", "creada", "fecha", "hora", "duracion_min", "servicio_id", "servicio", "nombre", "celular", "correo", "nota", "estado", "origen", "motivo", "actualizado", "actualizado_por", "recordado", "consentimiento"],
  Usuarios: ["usuario", "nombre", "rol", "sal", "hash", "activo", "creado", "ultimo_ingreso"],
  Papelera: ["id", "fecha", "usuario", "pestana", "registro_id", "resumen", "datos"],
  Bloqueos: ["id", "fecha", "desde", "hasta", "motivo", "activo", "creado", "usuario"], // 1.4.0: horas sueltas sin atención (se crea sola)
  Excepciones: ["id", "fecha", "tipo", "rangos", "motivo", "activo", "creado", "usuario"], // 1.6.0: horario distinto o sin atención en un día puntual (se crea sola)
  Fichas: ["id", "clave", "nombre", "celular", "cedula", "nacimiento", "alergias", "nota", "creado", "actualizado", "actualizado_por"], // 1.5.0: ficha del paciente (se crea sola)
  Odontograma: ["id", "clave", "fecha", "diente", "cara", "hallazgo", "nota", "usuario", "creado"], // 1.5.0: un renglón por cambio
  Bitacora: ["fecha", "usuario", "accion", "detalle"]
};
var EDITABLES = { Servicios: "SER", Especialidades: "ESP", Promociones: "PRO", Resenas: "RES" };
var ESTADOS_CITA = ["Pendiente", "Confirmada", "Atendida", "No asistió", "Cancelada"];
var ROLES = ["Dueño", "Secretaria"];
var CARPETA_FOTOS = "ODONTOLOGIA · Fotos";
var CONFIG_INICIAL = [
  ["consultorio", "Consultorio odontológico", "Nombre del consultorio"],
  ["profesional", "Tu odontólogo o odontóloga", "Nombre del profesional (nombre de prueba: cámbialo)"],
  ["especialidad_profesional", "Odontología general y estética", "Especialidad que se muestra junto a la foto"],
  ["logo", "img/logo.webp", "Logo (se sube desde el panel)"],
  ["favicon", "img/favicon.png", "Ícono de la pestaña (se sube desde el panel)"],
  ["foto_profesional", "img/profesional.webp", "Foto del profesional"],
  ["foto_profesional_movil", "img/profesional-640.webp", "Foto del profesional para celular"],
  ["portada", "img/portada.webp", "Portada para computadora"],
  ["portada_movil", "img/portada-movil.webp", "Portada para celular"],
  ["color_principal", "#0077b6", "Color principal"],
  ["color_claro", "#00b4d8", "Color claro"],
  ["color_oscuro", "#023e8a", "Color oscuro"],
  ["whatsapp", "", "WhatsApp con código de país (ej. 593991234567)"],
  ["telefono", "", "Teléfono fijo o celular"],
  ["correo", "", "Correo de contacto"],
  ["direccion", "", "Dirección del consultorio"],
  ["ciudad", "", "Ciudad"],
  ["mapa_enlace", "", "Enlace de Google Maps para «Cómo llegar»"],
  ["mapa_embed", "", "Mapa insertado de Google Maps (Compartir > Insertar un mapa)"],
  ["facebook", "", "Enlace de Facebook"],
  ["instagram", "", "Enlace de Instagram"],
  ["tiktok", "", "Enlace de TikTok"],
  ["youtube", "", "Enlace de YouTube"],
  ["portada_titulo", "Sonrisas saludables y", "Título de la portada"],
  ["portada_resaltado", "estética dental profesional", "Parte resaltada del título"],
  ["portada_texto", "Atención odontológica integral para el cuidado de tu sonrisa, con enfoque preventivo, estético y personalizado. Atendemos con cita previa.", "Texto de la portada"],
  ["nosotros_titulo", "Sobre nosotros", "Título de Nosotros"],
  ["nosotros_texto", "Brindamos atención dental integral, priorizando la prevención, el diagnóstico oportuno y el cuidado estético de la sonrisa.\nCada tratamiento se define según una valoración odontológica personalizada, con atención profesional, responsable y orientada al bienestar del paciente.", "Texto de Nosotros (un párrafo por línea)"],
  ["confianza", "Atención profesional | Evaluación personalizada según las necesidades del paciente.\nEquipo moderno | Consultorio ordenado y enfocado en atención odontológica integral.\nBioseguridad | Higiene y cuidado durante cada valoración.\nCuidado integral | Salud bucal, estética y bienestar del paciente.", "Tarjetas de confianza: Título | texto (una por línea)"],
  ["aviso_servicios", "Todo tratamiento odontológico se define únicamente después de una valoración profesional personalizada.", "Aviso debajo de los servicios"],
  ["aviso_general", "", "Aviso destacado arriba de la página (vacío = no se muestra)"],
  ["mensaje_whatsapp", "Hola, deseo agendar una cita odontológica.", "Mensaje que se escribe solo en WhatsApp"],
  ["aviso_legal", "Este sitio es informativo y no sustituye la valoración odontológica profesional.", "Aviso legal"],
  ["privacidad", "Tus datos se usan solo para gestionar tu cita y se manejan de forma confidencial.", "Política de privacidad"],
  ["horario_1", "09:00-13:00, 15:00-18:00", "Lunes (vacío = cerrado)"],
  ["horario_2", "09:00-13:00, 15:00-18:00", "Martes"],
  ["horario_3", "09:00-13:00, 15:00-18:00", "Miércoles"],
  ["horario_4", "09:00-13:00, 15:00-18:00", "Jueves"],
  ["horario_5", "09:00-13:00, 15:00-18:00", "Viernes"],
  ["horario_6", "09:00-13:00", "Sábado"],
  ["horario_7", "", "Domingo"],
  ["citas_activas", "sí", "Recibir citas en línea (sí / no)"],
  ["mostrar_precios", "no", "Mostrar los precios al público en la página (sí / no)"],
  ["citas_confirmar_solas", "no", "Confirmar solas las citas que llegan por la página (sí / no)"],
  ["cita_minutos", "30", "Duración normal de una cita (minutos)"],
  ["cita_dias_adelante", "30", "Cuántos días adelante se puede agendar"],
  ["cita_anticipacion_horas", "2", "Horas mínimas de anticipación para agendar"],
  ["dias_cerrados", "", "Días sin atención (feriados, vacaciones): 2026-12-25, 2027-01-01"],
  ["cita_texto_confirmada", "Recibimos tu solicitud. Te confirmaremos la cita por WhatsApp.", "Mensaje al paciente después de agendar"],
  ["zona_horaria", "America/Guayaquil", "Zona horaria"],
  ["intentos_max", "10", "Intentos de ingreso seguidos antes de pedir una pausa corta"],
  ["intentos_minutos", "2", "Minutos de pausa tras muchos intentos"]
];
var CONFIG_PRIVADA = ["intentos_max", "intentos_minutos"];
var CONFIG_URL = ["logo", "favicon", "foto_profesional", "foto_profesional_movil", "portada", "portada_movil", "mapa_enlace", "facebook", "instagram", "tiktok", "youtube"];
var SERVICIOS_INICIALES = [
  ["Odontología general", "Consulta, diagnóstico, limpieza dental profesional y control preventivo.", "general"],
  ["Estética dental", "Diseño de sonrisa, blanqueamiento, carillas y armonización estética.", "estetica"],
  ["Ortodoncia", "Valoración para brackets, ortodoncia convencional y seguimiento.", "ortodoncia"],
  ["Rehabilitación oral", "Coronas, puentes, prótesis removibles e implantes según valoración.", "rehabilitacion"],
  ["Odontología preventiva", "Profilaxis, aplicación de flúor, sellantes y educación en higiene oral.", "preventiva"],
  ["Atención familiar", "Atención para adultos, orientación para niños y control familiar.", "familiar"]
];
var ESPECIALIDADES_INICIALES = [
  ["Odontología general", "Diagnóstico y tratamiento integral."],
  ["Estética dental", "Blanqueamiento, carillas y diseño de sonrisa."],
  ["Ortodoncia", "Corrección de la posición de los dientes."]
];

/* ======================= Entrada ======================= */
function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.accion === "publico") return salida(publico());
    if (p.accion === "horas") return salida({ ok: true, datos: horasLibres(p.fecha, p.servicio_id, "") });
    if (p.accion === "disponibilidad") return salida(disponibilidad(p.servicio_id)); // 1.4.0: todos los días y horas en una sola llamada
    if (p.accion === "estado") return salida(estado());
    return salida({ ok: true, version: VERSION, sistema: "ODONTOLOGIA" });
  } catch (err) { return error(err); }
}

function doPost(e) {
  var d = {};
  try { d = JSON.parse((e && e.postData && e.postData.contents) || "{}"); } catch (x) { return salida({ ok: false, mensaje: "Solicitud no válida." }); }
  var lock = LockService.getScriptLock();
  try { lock.waitLock(25000); } catch (x) { return salida({ ok: false, mensaje: "El sistema está ocupado. Inténtalo en unos segundos." }); }
  try {
    switch (d.accion) {
      case "crearCita": return salida(crearCitaPublica(d));
      case "miCita": return salida(miCita(d)); // 1.4.0: el paciente ve su cita con código + celular
      case "cancelarMiCita": return salida(cancelarMiCita(d));
      case "cambiarMiCita": return salida(cambiarMiCita(d));
      case "instalar": return salida(instalar(d));
      case "login": return salida(login(d));
    }
    var u = sesion(d.token);
    if (!u) return salida({ ok: false, sesion: false, mensaje: "Tu sesión terminó. Ingresa otra vez." });
    var acc = ACCIONES[d.accion];
    if (!acc) return salida({ ok: false, mensaje: "Acción no reconocida." });
    if (acc.roles.indexOf(u.rol) < 0) {
      bitacora(u.usuario, "aviso", "Intento sin permiso: " + d.accion);
      return salida({ ok: false, mensaje: "Tu usuario no tiene permiso para esta parte. Pídeselo al dueño." });
    }
    return salida(acc.fn(d, u));
  } catch (err) { return error(err); }
  finally { try { lock.releaseLock(); } catch (x) {} }
}

var TODOS = ["Dueño", "Secretaria"], DUENO = ["Dueño"];
var ACCIONES = {
  resumen: { roles: TODOS, fn: function (d, u) { return resumen(u); } },
  citas: { roles: TODOS, fn: function (d) { return listarCitas(d); } },
  horas: { roles: TODOS, fn: function (d) { return { ok: true, datos: horasLibres(d.fecha, d.servicio_id, d.ignorar || "", true) }; } },
  guardarCita: { roles: TODOS, fn: guardarCita },
  estadoCita: { roles: TODOS, fn: estadoCita },
  recordatorio: { roles: TODOS, fn: recordatorio },
  pacientes: { roles: TODOS, fn: pacientes },
  lista: { roles: TODOS, fn: function (d) { return listar(d.pestana); } },
  guardarItem: { roles: DUENO, fn: guardarItem },
  eliminarItem: { roles: DUENO, fn: eliminarItem },
  eliminarCita: { roles: DUENO, fn: function (d, u) { return aPapelera("Citas", d.id, u); } },
  papelera: { roles: DUENO, fn: function () { return { ok: true, datos: filas("Papelera").reverse().map(function (r) { return { id: r.id, fecha: r.fecha, usuario: r.usuario, pestana: r.pestana, resumen: r.resumen }; }) }; } },
  restaurar: { roles: DUENO, fn: restaurar },
  config: { roles: DUENO, fn: function () { return { ok: true, datos: filas("Configuracion").map(function (r) { return { clave: r.clave, valor: r.valor, descripcion: r.descripcion }; }) }; } },
  guardarConfig: { roles: DUENO, fn: guardarConfig },
  subirFoto: { roles: DUENO, fn: subirFoto },
  usuarios: { roles: DUENO, fn: function () { return { ok: true, datos: filas("Usuarios").map(function (x) { return { usuario: x.usuario, nombre: x.nombre, rol: x.rol, activo: x.activo, ultimo_ingreso: x.ultimo_ingreso }; }) }; } },
  guardarUsuario: { roles: DUENO, fn: guardarUsuario },
  cambiarClave: { roles: TODOS, fn: cambiarClave },
  fichas: { roles: TODOS, fn: listarFichas }, // 1.5.0
  ficha: { roles: TODOS, fn: verFicha },
  guardarFicha: { roles: TODOS, fn: guardarFicha },
  eliminarFicha: { roles: DUENO, fn: eliminarFicha },
  odontograma: { roles: DUENO, fn: verOdontograma },
  guardarDiente: { roles: DUENO, fn: guardarDiente },
  bloqueos: { roles: TODOS, fn: listarBloqueos }, // 1.4.0
  guardarBloqueo: { roles: TODOS, fn: guardarBloqueo },
  quitarBloqueo: { roles: TODOS, fn: quitarBloqueo },
  excepciones: { roles: TODOS, fn: listarExcepciones }, // 1.6.0
  guardarExcepcion: { roles: TODOS, fn: guardarExcepcion },
  quitarExcepcion: { roles: TODOS, fn: quitarExcepcion },
  bitacora: { roles: DUENO, fn: function () { return { ok: true, datos: filas("Bitacora").reverse().slice(0, 400) }; } },
  cerrar: { roles: TODOS, fn: function (d) { CacheService.getScriptCache().remove("t_" + d.token); return { ok: true }; } }
};

function salida(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function error(err) {
  var m = err && err.publico ? err.message : "";
  try { if (!m) bitacora("sistema", "error", String(err && err.stack || err).slice(0, 400)); } catch (x) {}
  return salida({ ok: false, mensaje: m || "No pudimos completar la acción. Inténtalo otra vez." });
}
function fallo(m) { var e = new Error(m); e.publico = true; return e; }

/* ======================= Hoja: columnas POR NOMBRE ======================= */
var _T = {};
function libro() { return SpreadsheetApp.getActiveSpreadsheet(); }
function tabla(n) {
  if (_T[n]) return _T[n];
  var h = libro().getSheetByName(n), base = HOJAS[n];
  if (!h) {
    h = libro().insertSheet(n);
    h.getRange(1, 1, Math.min(h.getMaxRows(), 2000), base.length).setNumberFormat("@");
    h.getRange(1, 1, 1, base.length).setValues([base]).setFontWeight("bold").setBackground("#cfeefc");
    h.setFrozenRows(1);
  }
  var ancho = Math.max(h.getLastColumn(), 1), tit = h.getRange(1, 1, 1, ancho).getValues()[0].map(function (x) { return String(x).trim(); });
  var faltan = base.filter(function (c) { return tit.indexOf(c) < 0; });
  if (faltan.length) { // agrega columnas faltantes al final, sin reordenar
    var desde = tit.join("") === "" ? 1 : ancho + 1;
    if (desde === 1) tit = [];
    if (h.getMaxColumns() < desde + faltan.length - 1) h.insertColumnsAfter(h.getMaxColumns(), desde + faltan.length - 1 - h.getMaxColumns());
    h.getRange(1, desde, 1, faltan.length).setValues([faltan]).setFontWeight("bold").setBackground("#cfeefc");
    h.getRange(2, desde, Math.max(h.getMaxRows() - 1, 1), faltan.length).setNumberFormat("@");
    tit = tit.concat(faltan); ancho = tit.length;
  }
  var cab = {}, dup = [];
  tit.forEach(function (c, i) { if (!c) return; if (c in cab) dup.push(c); else cab[c] = i; });
  _T[n] = { h: h, cab: cab, ancho: ancho, dup: dup, agregadas: faltan };
  return _T[n];
}
function texto(v, tz) {
  if (v instanceof Date) {
    tz = tz || "America/Guayaquil";
    if (v.getFullYear() < 1901) return Utilities.formatDate(v, tz, "HH:mm");
    var t = Utilities.formatDate(v, tz, "HH:mm");
    return Utilities.formatDate(v, tz, t === "00:00" ? "yyyy-MM-dd" : "yyyy-MM-dd HH:mm");
  }
  return v == null ? "" : String(v);
}
function filas(n) {
  var t = tabla(n), v = t.h.getDataRange().getValues();
  var out = [];
  for (var r = 1; r < v.length; r++) {
    if (v[r].join("") === "") continue;
    var o = { _fila: r + 1 };
    HOJAS[n].forEach(function (c) { o[c] = texto(v[r][t.cab[c]]); });
    out.push(o);
  }
  return out;
}
function agregar(n, obj) {
  var t = tabla(n), fila = new Array(t.ancho);
  for (var i = 0; i < t.ancho; i++) fila[i] = "";
  HOJAS[n].forEach(function (c) { if (obj[c] != null) fila[t.cab[c]] = obj[c]; });
  var r = t.h.getLastRow() + 1;
  if (r > t.h.getMaxRows()) t.h.insertRowsAfter(t.h.getMaxRows(), 500); // la hoja crece sola (bitácora y citas)
  t.h.getRange(r, 1, 1, t.ancho).setNumberFormat("@").setValues([fila]);
  return r;
}
function cambiar(n, fila, cambios) {
  var t = tabla(n);
  Object.keys(cambios).forEach(function (c) {
    if (!(c in t.cab)) return;
    t.h.getRange(fila, t.cab[c] + 1).setNumberFormat("@").setValue(cambios[c]);
  });
}
function buscar(n, col, valor) {
  var l = filas(n);
  for (var i = 0; i < l.length; i++) if (String(l[i][col]) === String(valor)) return l[i];
  return null;
}
function limpiarObj(r) { var o = {}; Object.keys(r).forEach(function (k) { if (k !== "_fila") o[k] = r[k]; }); return o; }

/* ======================= Utilidades ======================= */
function cfg() { if (!cfg._c) { var o = {}; filas("Configuracion").forEach(function (r) { if (r.clave) o[r.clave] = r.valor; }); cfg._c = o; } return cfg._c; }
function zona() { return (instalado() && cfg().zona_horaria) || "America/Guayaquil"; }
function ahora() { return Utilities.formatDate(new Date(), zona(), "yyyy-MM-dd HH:mm"); }
function hoy() { return Utilities.formatDate(new Date(), zona(), "yyyy-MM-dd"); }
function limpio(t, max) { t = String(t == null ? "" : t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max || 300); return /^[=+\-@]/.test(t) ? "'" + t : t; }
function sinApostrofe(t) { return String(t || "").replace(/^'/, ""); }
function urlSegura(v) {
  v = String(v || "").trim();
  if (!v) return "";
  if (/^https:\/\/[^\s"'<>]+$/i.test(v)) return v.slice(0, 1000);
  if (/^(img|iconos)\/[a-z0-9._\-\/]+$/i.test(v) && v.indexOf("..") < 0) return v;
  return "";
}
function mapaEmbed(v) {
  v = String(v || "").trim(); if (!v) return "";
  var m = /src="([^"]+)"/i.exec(v); if (m) v = m[1];
  v = v.replace(/&amp;/g, "&");
  return /^https:\/\/(www\.)?google\.[a-z.]+\/maps\/embed\?[^\s"'<>]+$/i.test(v) ? v : "";
}
function codigo(pref) { var a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", s = ""; for (var i = 0; i < 5; i++) s += a.charAt(Math.floor(Math.random() * a.length)); return pref + "-" + Utilities.formatDate(new Date(), zona(), "yyMMdd") + "-" + s; }
function bitacora(u, a, det) { try { agregar("Bitacora", { fecha: ahora(), usuario: u, accion: a, detalle: limpio(det, 400) }); } catch (x) {} }
function instalado() { var h = libro().getSheetByName("Usuarios"); return !!h && h.getLastRow() > 1; }
function sn(v) { return String(v || "").toLowerCase() !== "no"; }
function num(v, def) { var n = Number(String(v == null ? "" : v).replace(",", ".").replace(/[^0-9.\-]/g, "")); return isNaN(n) || String(v).trim() === "" ? def : n; }
function borrarCache() { CacheService.getScriptCache().remove("publico_" + VERSION); }
function aMin(h) { var m = /^(\d{1,2}):(\d{2})$/.exec(String(h || "").trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; }
function aHora(m) { return ("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + (m % 60)).slice(-2); }
function diaSemana(f) { var d = new Date(f + "T12:00:00Z").getUTCDay(); return d === 0 ? 7 : d; }
function sumarDias(f, n) { var d = new Date(f + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function rangos(txt) {
  var out = [];
  String(txt || "").split(/[,;]/).forEach(function (p) {
    var m = /(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/.exec(p);
    if (m && aMin(m[2]) > aMin(m[1])) out.push([aMin(m[1]), aMin(m[2])]);
  });
  return out;
}
/* Carpeta de fotos: queda junto a la hoja de Google */
function carpetaFotos(crear) {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty("carpeta_fotos");
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) {} }
  if (!crear) return null;
  var padres = DriveApp.getFileById(libro().getId()).getParents();
  var base = padres.hasNext() ? padres.next() : DriveApp.getRootFolder();
  var it = base.getFoldersByName(CARPETA_FOTOS), c = it.hasNext() ? it.next() : base.createFolder(CARPETA_FOTOS);
  p.setProperty("carpeta_fotos", c.getId());
  return c;
}
/* Ejecutar UNA vez desde el editor si Google no pidió permisos al implementar */
function autorizar() { DriveApp.getRootFolder(); SpreadsheetApp.getActiveSpreadsheet().getName(); return "Permisos listos · ODONTOLOGIA " + VERSION; }

/* 1.6.2 · ¿hoja usada de otro consultorio? (solo lee). Sin usuarios pero con pacientes, citas o WhatsApp = no es una copia limpia de la MAESTRA.
   Una instalación que quedó a medias (pestañas y configuración inicial, sin pacientes) NO cuenta como usada: se puede repetir. */
function hojaUsada() {
  var con = ["Citas", "Fichas", "Odontograma", "Papelera", "Promociones", "Resenas"].some(function (n) { var h = libro().getSheetByName(n); return !!h && h.getLastRow() > 1; });
  if (con) return true;
  return !!libro().getSheetByName("Configuracion") && filas("Configuracion").some(function (r) { return r.clave === "whatsapp" && String(r.valor || "").trim() !== ""; });
}

/* ======================= Diagnóstico (solo lee) ======================= */
function estado() {
  var hojas = Object.keys(HOJAS).map(function (n) {
    var h = libro().getSheetByName(n), faltan = [], dup = [];
    if (h && h.getLastColumn() > 0) {
      var t = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
      faltan = HOJAS[n].filter(function (c) { return t.indexOf(c) < 0; });
      dup = HOJAS[n].filter(function (c) { return t.indexOf(c) !== t.lastIndexOf(c); });
    } else if (h) faltan = HOJAS[n].slice();
    return { nombre: n, existe: !!h, faltan: faltan, repetidas: dup };
  });
  var ins = instalado();
  return { ok: true, version: VERSION, sistema: "ODONTOLOGIA", instalado: ins, usada: !ins && hojaUsada(), hojas: hojas, carpeta: !!carpetaFotos(false),
    consultorio: ins ? (cfg().consultorio || "") : "", hoja: libro().getName() };
}

/* ======================= Público ======================= */
function publico() {
  var c = CacheService.getScriptCache(), k = "publico_" + VERSION, g = c.get(k);
  if (g) return JSON.parse(g);
  if (!instalado()) return { ok: true, instalado: false, datos: null };
  var conf = {}, todo = cfg();
  Object.keys(todo).forEach(function (x) { if (CONFIG_PRIVADA.indexOf(x) < 0) conf[x] = sinApostrofe(todo[x]); });
  var activos = function (n, campos) {
    return filas(n).filter(function (r) { return sn(r.activo); })
      .sort(function (a, b) { return num(a.orden, 999) - num(b.orden, 999); })
      .map(function (r) { var o = {}; campos.forEach(function (x) { o[x] = sinApostrofe(r[x]); }); return o; });
  };
  var h = hoy();
  var out = { ok: true, instalado: true, version: VERSION, datos: {
    config: conf,
    servicios: activos("Servicios", ["id", "nombre", "descripcion", "precio", "duracion_min", "foto", "foto_movil"]),
    especialidades: activos("Especialidades", ["id", "nombre", "descripcion"]),
    promociones: activos("Promociones", ["id", "titulo", "descripcion", "precio", "vence", "foto", "foto_movil"]).filter(function (p) { return !p.vence || p.vence >= h; }),
    resenas: activos("Resenas", ["id", "nombre", "texto", "estrellas", "fecha"])
  } };
  try { c.put(k, JSON.stringify(out), 600); } catch (x) {}
  return out;
}
function duracionServicio(id) {
  var base = num(cfg().cita_minutos, 30);
  if (!id) return { dur: base, nombre: "" };
  var s = buscar("Servicios", "id", id);
  return s ? { dur: num(s.duracion_min, base) || base, nombre: sinApostrofe(s.nombre) } : { dur: base, nombre: "" };
}
/* Horas libres de un día. interno=true (panel): no aplica anticipación ni días adelante. */
function bloqueosDe(fecha, todos) {
  return (todos || filas("Bloqueos")).filter(function (b) { return sn(b.activo) && (!fecha || b.fecha === fecha) && aMin(b.hasta) > aMin(b.desde); });
}
/* 1.6.0 · Horario de un día: si hay una excepción activa para esa fecha manda ella («cerrado» o su propio horario); si no, el horario de la semana. */
function excepcionDe(fecha, todas) {
  var l = (todas || filas("Excepciones")).filter(function (e) { return sn(e.activo) && e.fecha === fecha; });
  return l.length ? l[l.length - 1] : null;
}
function rangosDelDia(fecha, c, pre) {
  var ex = excepcionDe(fecha, pre && pre.excepciones);
  if (ex) return ex.tipo === "cerrado" ? [] : rangos(ex.rangos);
  return rangos(c["horario_" + diaSemana(fecha)]);
}
/* 1.4.0: «pre» trae citas y bloqueos ya leídos (disponibilidad de muchos días con una sola lectura de la hoja). */
function horasLibres(fecha, servicioId, ignorarId, interno, pre) {
  if (!instalado() || !/^\d{4}-\d{2}-\d{2}$/.test(fecha || "")) return [];
  var c = cfg(), h = hoy();
  if (!interno) {
    if (!sn(c.citas_activas)) return [];
    if (fecha < h || fecha > sumarDias(h, num(c.cita_dias_adelante, 30))) return [];
  }
  if (String(c.dias_cerrados || "").indexOf(fecha) >= 0) return [];
  pre = pre || {};
  var paso = Math.max(5, num(c.cita_minutos, 30)), dur = pre.dur || duracionServicio(servicioId).dur;
  var ocupadas = (pre.citas || filas("Citas")).filter(function (r) { return r.fecha === fecha && r.estado !== "Cancelada" && r.id !== ignorarId; })
    .map(function (r) { var i = aMin(r.hora); return [i, i + (num(r.duracion_min, paso) || paso)]; })
    .concat(bloqueosDe(fecha, pre.bloqueos).map(function (b) { return [aMin(b.desde), aMin(b.hasta)]; }));
  var minimo = -1;
  if (fecha === h) {
    var a = pre.ahoraHM || Utilities.formatDate(new Date(), zona(), "HH:mm");
    minimo = aMin(a) + (interno ? 0 : num(c.cita_anticipacion_horas, 2) * 60);
  }
  var out = [];
  rangosDelDia(fecha, c, pre).forEach(function (rg) {
    for (var t = rg[0]; t + dur <= rg[1]; t += paso) {
      if (t < minimo) continue;
      var cruza = ocupadas.some(function (o) { return t < o[1] && t + dur > o[0]; });
      if (!cruza) out.push(aHora(t));
    }
  });
  return out;
}
/* 1.4.0 · Disponibilidad de todos los días que se pueden agendar: { "2026-12-15": ["09:00", …], … }.
   Solo trae días con atención; un día lleno llega con lista vacía. Una sola lectura de Citas y Bloqueos. */
function disponibilidad(servicioId) {
  if (!instalado()) return { ok: true, instalado: false, dias: {} };
  var c = cfg(), h = hoy(), out = {};
  if (!sn(c.citas_activas)) return { ok: true, activas: false, dias: {}, hoy: h, version: VERSION };
  var n = Math.max(1, Math.min(120, num(c.cita_dias_adelante, 30)));
  var pre = { citas: filas("Citas"), bloqueos: filas("Bloqueos"), excepciones: filas("Excepciones"), dur: duracionServicio(servicioId).dur, ahoraHM: Utilities.formatDate(new Date(), zona(), "HH:mm") };
  for (var i = 0; i <= n; i++) {
    var f = sumarDias(h, i);
    if (!rangosDelDia(f, c, pre).length || String(c.dias_cerrados || "").indexOf(f) >= 0) continue;
    out[f] = horasLibres(f, servicioId, "", false, pre);
  }
  return { ok: true, activas: true, dias: out, hoy: h, confirmar_solas: confirmarSolas(), version: VERSION };
}
function confirmarSolas() { return /^s[ií]$/i.test(String(cfg().citas_confirmar_solas || "").trim()); }
function crearCitaPublica(d) {
  if (!instalado()) return { ok: false, mensaje: "La agenda aún no está lista." };
  if (d.sitio_web) return { ok: true, id: "OK" }; // campo trampa para robots
  var c = cfg();
  if (!sn(c.citas_activas)) return { ok: false, mensaje: "Por ahora las citas se agendan por WhatsApp." };
  var nombre = String(d.nombre || "").trim(), cel = String(d.celular || "").replace(/[^\d+]/g, "");
  if (nombre.length < 3) return { ok: false, mensaje: "Escribe tu nombre completo." };
  if (cel.replace(/\D/g, "").length < 9) return { ok: false, mensaje: "Revisa tu número de celular." };
  if (horasLibres(d.fecha, d.servicio_id, "").indexOf(d.hora) < 0) return { ok: false, ocupada: true, mensaje: "Esa hora ya no está libre. Elige otra, por favor." };
  var pend = filas("Citas").filter(function (r) { return r.celular.replace(/\D/g, "").slice(-9) === cel.replace(/\D/g, "").slice(-9) && r.fecha >= hoy() && (r.estado === "Pendiente" || r.estado === "Confirmada"); }).length;
  if (pend >= 3) return { ok: false, mensaje: "Ya tienes citas por atender. Escríbenos por WhatsApp para otra." };
  var s = duracionServicio(d.servicio_id), id = codigo("C");
  /* 1.4.2 · prueba del permiso del paciente (LOPDP): qué versión de la política aceptó y cuándo. Una pantalla vieja sin el dato no se bloquea: queda anotado. */
  var consen = d.acepto === true || d.acepto === "sí" ? "Aceptó política de privacidad " + limpio(d.privacidad_version || "PR-1", 12) + " · incluye motivo de consulta · " + ahora() : "Sin registro (pantalla anterior a 1.4.2) · " + ahora();
  agregar("Citas", { id: id, creada: ahora(), fecha: d.fecha, hora: d.hora, duracion_min: String(s.dur), servicio_id: limpio(d.servicio_id, 40), servicio: limpio(s.nombre || d.servicio, 80),
    nombre: limpio(nombre, 100), celular: limpio(cel, 20), correo: limpio(d.correo, 100), nota: limpio(d.nota, 400), estado: confirmarSolas() ? "Confirmada" : "Pendiente", origen: "Web", motivo: "", actualizado: ahora(), actualizado_por: "paciente", consentimiento: consen });
  bitacora("paciente", "cita nueva", id + " · " + d.fecha + " " + d.hora + " · " + nombre + (confirmarSolas() ? " · confirmada sola" : ""));
  return { ok: true, id: id, fecha: d.fecha, hora: d.hora, servicio: s.nombre, estado: confirmarSolas() ? "Confirmada" : "Pendiente" };
}

/* ======================= 1.4.0 · «Mi cita» (el paciente, sin usuario: código + celular) ======================= */
function citaDelPaciente(d) {
  var id = String(d.id || "").trim().toUpperCase(), cel = clavePaciente(d.celular);
  if (!/^C-\d{6}-[A-Z0-9]{5}$/.test(id) || !cel) return { error: "Escribe el código de tu cita (ej. C-261215-7K2PQ) y tu celular." };
  var c = CacheService.getScriptCache(), k = "mc_" + cel, n = Number(c.get(k) || 0);
  if (n >= 12) return { error: "Muchos intentos seguidos. Espera unos minutos o escríbenos por WhatsApp." };
  var r = buscar("Citas", "id", id);
  if (!r || clavePaciente(r.celular) !== cel) { c.put(k, String(n + 1), 600); return { error: "No encontramos una cita con ese código y ese celular." }; }
  return { r: r };
}
function puedeCambiar(r) {
  if (r.estado !== "Pendiente" && r.estado !== "Confirmada") return false;
  var h = hoy(); if (r.fecha < h) return false;
  if (r.fecha > h) return true;
  return aMin(r.hora) - aMin(Utilities.formatDate(new Date(), zona(), "HH:mm")) >= num(cfg().cita_anticipacion_horas, 2) * 60;
}
function citaPublica(r) {
  return { id: r.id, fecha: r.fecha, hora: r.hora, servicio: sinApostrofe(r.servicio) || "Consulta o valoración general", servicio_id: r.servicio_id,
    estado: r.estado, nombre: sinApostrofe(r.nombre).split(/\s+/)[0], puede_cambiar: puedeCambiar(r) };
}
function miCita(d) {
  if (!instalado()) return { ok: false, mensaje: "La agenda aún no está lista." };
  var x = citaDelPaciente(d); if (x.error) return { ok: false, mensaje: x.error };
  return { ok: true, cita: citaPublica(x.r) };
}
function cancelarMiCita(d) {
  if (!instalado()) return { ok: false, mensaje: "La agenda aún no está lista." };
  var x = citaDelPaciente(d); if (x.error) return { ok: false, mensaje: x.error };
  var r = x.r;
  if (r.estado === "Cancelada") return { ok: true, cita: citaPublica(r), ya: true };
  if (!puedeCambiar(r)) return { ok: false, mensaje: "Esta cita ya no se puede cancelar desde aquí. Escríbenos por WhatsApp." };
  cambiar("Citas", r._fila, { estado: "Cancelada", motivo: limpio("Cancelada por el paciente" + (d.motivo ? ": " + d.motivo : ""), 200), actualizado: ahora(), actualizado_por: "paciente" });
  bitacora("paciente", "cita cancelada", r.id + " · " + r.fecha + " " + r.hora + " · " + sinApostrofe(r.nombre));
  r.estado = "Cancelada";
  return { ok: true, cita: citaPublica(r) };
}
function cambiarMiCita(d) {
  if (!instalado()) return { ok: false, mensaje: "La agenda aún no está lista." };
  var x = citaDelPaciente(d); if (x.error) return { ok: false, mensaje: x.error };
  var r = x.r;
  if (!puedeCambiar(r)) return { ok: false, mensaje: "Esta cita ya no se puede cambiar desde aquí. Escríbenos por WhatsApp." };
  if (horasLibres(d.fecha, r.servicio_id, r.id).indexOf(d.hora) < 0) return { ok: false, ocupada: true, mensaje: "Esa hora ya no está libre. Elige otra, por favor." };
  var antes = r.fecha + " " + r.hora, est = confirmarSolas() ? "Confirmada" : "Pendiente";
  cambiar("Citas", r._fila, { fecha: d.fecha, hora: d.hora, estado: est, recordado: "", actualizado: ahora(), actualizado_por: "paciente" });
  bitacora("paciente", "cita cambiada", r.id + " · " + antes + " → " + d.fecha + " " + d.hora + " · " + sinApostrofe(r.nombre));
  r.fecha = d.fecha; r.hora = d.hora; r.estado = est;
  return { ok: true, cita: citaPublica(r) };
}

/* ======================= 1.4.0 · Bloquear horas sueltas (panel) ======================= */
function listarBloqueos(d) {
  var l = bloqueosDe("").filter(function (b) { return (!d.desde || b.fecha >= d.desde) && (!d.hasta || b.fecha <= d.hasta); });
  return { ok: true, datos: l.map(limpiarObj).map(function (b) { b.motivo = sinApostrofe(b.motivo); return b; }) };
}
function guardarBloqueo(d, u) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha || "") || aMin(d.desde) < 0 || aMin(d.hasta) <= aMin(d.desde)) return { ok: false, mensaje: "Elige el día y una hora de inicio menor que la de fin." };
  var id = codigo("B");
  agregar("Bloqueos", { id: id, fecha: d.fecha, desde: aHora(aMin(d.desde)), hasta: aHora(aMin(d.hasta)), motivo: limpio(d.motivo, 120), activo: "sí", creado: ahora(), usuario: u.usuario });
  bitacora(u.usuario, "hora bloqueada", id + " · " + d.fecha + " " + d.desde + "-" + d.hasta + (d.motivo ? " · " + d.motivo : ""));
  return { ok: true, id: id };
}
function quitarBloqueo(d, u) {
  var r = buscar("Bloqueos", "id", d.id); if (!r) return { ok: false, mensaje: "Ese bloqueo ya no existe. Toca Actualizar." };
  cambiar("Bloqueos", r._fila, { activo: "no" });
  bitacora(u.usuario, "bloqueo quitado", r.id + " · " + r.fecha + " " + r.desde + "-" + r.hasta);
  return { ok: true };
}

/* ======================= 1.6.0 · Disponibilidad de un día puntual (panel) ======================= */
function listarExcepciones(d) {
  var l = filas("Excepciones").filter(function (e) { return sn(e.activo) && (!d.desde || e.fecha >= d.desde) && (!d.hasta || e.fecha <= d.hasta); });
  return { ok: true, datos: l.map(limpiarObj).map(function (e) { e.motivo = sinApostrofe(e.motivo); return e; }) };
}
/* 1.6.1: la hoja no se llena de basura: borra filas ya inactivas de días que pasaron (las activas y futuras no se tocan) */
function limpiarExcepciones() {
  var hoyF = hoy(), h = tabla("Excepciones").h;
  filas("Excepciones").filter(function (e) { return !sn(e.activo) && e.fecha && e.fecha < hoyF; }).map(function (e) { return e._fila; })
    .sort(function (a, b) { return b - a; }).forEach(function (f) { try { h.deleteRow(f); } catch (x) {} });
}
function guardarExcepcion(d, u) {
  var fechas = (Array.isArray(d.fechas) ? d.fechas : String(d.fechas || "").split(/[,;\s]+/)).filter(function (f) { return /^\d{4}-\d{2}-\d{2}$/.test(f); });
  var vistas = {}; fechas = fechas.filter(function (f) { if (vistas[f]) return false; vistas[f] = 1; return true; });
  if (!fechas.length) return { ok: false, mensaje: "Elige al menos un día." };
  if (fechas.length > 31) return { ok: false, mensaje: "Elige hasta 31 días a la vez." };
  var h = hoy();
  if (fechas.some(function (f) { return f < h; })) return { ok: false, mensaje: "No se puede cambiar un día que ya pasó." };
  var tipo = d.tipo === "cerrado" ? "cerrado" : "horario", txt = "";
  if (tipo === "horario") {
    var r = rangos(d.rangos);
    if (!r.length) return { ok: false, mensaje: "Escribe el horario de atención, por ejemplo 09:00-13:00." };
    r.sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 1; i < r.length; i++) if (r[i][0] < r[i - 1][1]) return { ok: false, mensaje: "Los tramos del horario se cruzan. Revísalos." };
    txt = r.map(function (x) { return aHora(x[0]) + "-" + aHora(x[1]); }).join(", ");
  }
  var antes = filas("Excepciones");
  fechas.forEach(function (f) {
    antes.forEach(function (e) { if (sn(e.activo) && e.fecha === f) cambiar("Excepciones", e._fila, { activo: "no" }); });
    agregar("Excepciones", { id: codigo("X"), fecha: f, tipo: tipo, rangos: txt, motivo: limpio(d.motivo, 120), activo: "sí", creado: ahora(), usuario: u.usuario });
  });
  try { limpiarExcepciones(); } catch (x) {}
  bitacora(u.usuario, "disponibilidad", fechas.length + " día(s) · " + (tipo === "cerrado" ? "sin atención" : txt) + " · " + fechas.slice(0, 3).join(", ") + (fechas.length > 3 ? "…" : ""));
  return { ok: true, dias: fechas.length };
}
function quitarExcepcion(d, u) {
  var r = buscar("Excepciones", "id", d.id); if (!r) return { ok: false, mensaje: "Ese cambio ya no existe. Toca Actualizar." };
  cambiar("Excepciones", r._fila, { activo: "no" });
  bitacora(u.usuario, "disponibilidad quitada", r.fecha + " vuelve al horario normal");
  return { ok: true };
}

/* ======================= Instalación y acceso ======================= */
function instalar(d) {
  if (instalado()) return { ok: false, mensaje: "El consultorio ya está instalado. Ingresa al panel con tu usuario." };
  var us = String(d.usuario || "").trim().toLowerCase();
  if (!String(d.consultorio || "").trim()) return { ok: false, mensaje: "Escribe el nombre del consultorio." };
  if (!/^[a-z0-9._-]{3,30}$/.test(us)) return { ok: false, mensaje: "El usuario debe tener de 3 a 30 letras o números, sin espacios." };
  if (String(d.clave || "").length < 8) return { ok: false, mensaje: "La clave debe tener al menos 8 caracteres." };
  if (hojaUsada()) return { ok: false, usada: true, mensaje: "Esta hoja ya tiene datos de otro consultorio. Haz una copia nueva de la hoja MAESTRA e instala en esa. No se cambió nada." };
  Object.keys(HOJAS).forEach(tabla);
  if (filas("Configuracion").length === 0) CONFIG_INICIAL.forEach(function (r) {
    var v = r[0] === "consultorio" ? limpio(d.consultorio, 80) : r[0] === "profesional" && d.profesional ? limpio(d.profesional, 80) : r[1];
    agregar("Configuracion", { clave: r[0], valor: v, descripcion: r[2] });
  });
  else { // si ya había configuración, solo agrega las claves que falten
    var ya = {}; filas("Configuracion").forEach(function (r) { ya[r.clave] = 1; });
    CONFIG_INICIAL.forEach(function (r) { if (!ya[r[0]]) agregar("Configuracion", { clave: r[0], valor: r[1], descripcion: r[2] }); });
    filas("Configuracion").forEach(function (r) { // 1.6.2: una instalación repetida lleva el nombre nuevo, nunca el anterior
      if (r.clave === "consultorio") cambiar("Configuracion", r._fila, { valor: limpio(d.consultorio, 80) });
      if (r.clave === "profesional" && d.profesional) cambiar("Configuracion", r._fila, { valor: limpio(d.profesional, 80) });
    });
  }
  cfg._c = null;
  if (filas("Servicios").length === 0) SERVICIOS_INICIALES.forEach(function (s, i) {
    agregar("Servicios", { id: codigo("SER"), nombre: s[0], descripcion: s[1], precio: "", duracion_min: "30", foto: "img/" + s[2] + ".webp", foto_movil: "img/" + s[2] + "-640.webp", orden: String(i + 1), activo: "sí", creado: ahora() });
  });
  if (filas("Especialidades").length === 0) ESPECIALIDADES_INICIALES.forEach(function (s, i) {
    agregar("Especialidades", { id: codigo("ESP"), nombre: s[0], descripcion: s[1], orden: String(i + 1), activo: "sí", creado: ahora() });
  });
  ["Hoja 1", "Sheet1", "Hoja1"].forEach(function (n) { var h = libro().getSheetByName(n); if (h && h.getLastRow() === 0 && libro().getSheets().length > 1) libro().deleteSheet(h); });
  try { carpetaFotos(true); } catch (x) { bitacora("sistema", "aviso", "No se pudo crear la carpeta de fotos: " + x); }
  crearUsuario(us, d.nombre || d.profesional || "Dueño", d.clave, "Dueño");
  bitacora(us, "instalación", "ODONTOLOGIA " + VERSION + " instalado");
  borrarCache();
  return { ok: true };
}
function hashClave(sal, clave) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sal + "|" + clave, Utilities.Charset.UTF_8));
}
function crearUsuario(us, nombre, clave, rol) {
  var sal = Utilities.getUuid();
  agregar("Usuarios", { usuario: us, nombre: limpio(nombre, 60), rol: rol, sal: sal, hash: hashClave(sal, clave), activo: "sí", creado: ahora(), ultimo_ingreso: "" });
}
function login(d) {
  if (!instalado()) return { ok: false, instalar: true, mensaje: "Falta instalar el sistema. Abre instalar.html." };
  var us = String(d.usuario || "").trim().toLowerCase(), c = CacheService.getScriptCache(), conf = cfg();
  var max = num(conf.intentos_max, 10), mins = Math.max(1, num(conf.intentos_minutos, 2));
  var k = "i_" + us, n = Number(c.get(k) || 0);
  if (max > 0 && n >= max) return { ok: false, mensaje: "Muchos intentos seguidos. Espera " + mins + " minuto(s) e inténtalo otra vez." };
  var r = buscar("Usuarios", "usuario", us);
  if (!r || !sn(r.activo) || hashClave(r.sal, String(d.clave || "")) !== r.hash) {
    c.put(k, String(n + 1), mins * 60);
    if (n + 1 === max) bitacora(us || "?", "aviso", "Muchos intentos de ingreso fallidos");
    return { ok: false, mensaje: "Usuario o clave incorrectos." };
  }
  c.remove(k);
  var token = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
  c.put("t_" + token, JSON.stringify({ usuario: us, nombre: r.nombre, rol: ROLES.indexOf(r.rol) >= 0 ? r.rol : "Secretaria" }), 21600);
  cambiar("Usuarios", r._fila, { ultimo_ingreso: ahora() });
  bitacora(us, "ingreso", String(d.equipo || "").slice(0, 80));
  return { ok: true, token: token, nombre: r.nombre, rol: r.rol, usuario: us, version: VERSION };
}
function sesion(token) {
  if (!token || !/^[a-f0-9-]{30,60}$/i.test(String(token))) return null;
  var c = CacheService.getScriptCache(), v = c.get("t_" + token);
  if (!v) return null;
  c.put("t_" + token, v, 21600); // se renueva con cada uso (6 horas sin usar = cierra)
  return JSON.parse(v);
}
function guardarUsuario(d, u) {
  var us = String(d.usuario || "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(us)) return { ok: false, mensaje: "Usuario no válido: de 3 a 30 letras o números, sin espacios." };
  var rol = ROLES.indexOf(d.rol) >= 0 ? d.rol : "Secretaria";
  var r = buscar("Usuarios", "usuario", us);
  if (!r) {
    if (String(d.clave || "").length < 8) return { ok: false, mensaje: "La clave debe tener al menos 8 caracteres." };
    crearUsuario(us, d.nombre || us, d.clave, rol);
    bitacora(u.usuario, "usuario nuevo", us + " · " + rol);
    return { ok: true };
  }
  var cambios = {};
  if (d.nombre) cambios.nombre = limpio(d.nombre, 60);
  if (d.rol) {
    if (us === u.usuario && rol !== "Dueño") return { ok: false, mensaje: "No puedes quitarte el rol de dueño a ti mismo." };
    cambios.rol = rol;
  }
  if (d.activo) {
    if (us === u.usuario && d.activo === "no") return { ok: false, mensaje: "No puedes desactivar tu propio usuario." };
    cambios.activo = d.activo === "no" ? "no" : "sí";
  }
  if (d.clave) {
    if (String(d.clave).length < 8) return { ok: false, mensaje: "La clave debe tener al menos 8 caracteres." };
    cambios.sal = Utilities.getUuid(); cambios.hash = hashClave(cambios.sal, d.clave);
  }
  cambiar("Usuarios", r._fila, cambios);
  bitacora(u.usuario, "usuario", us + (d.clave ? " · clave cambiada" : "") + (d.activo ? " · activo: " + cambios.activo : ""));
  return { ok: true };
}
function cambiarClave(d, u) {
  var r = buscar("Usuarios", "usuario", u.usuario);
  if (!r || hashClave(r.sal, String(d.actual || "")) !== r.hash) return { ok: false, mensaje: "La clave actual no es correcta." };
  if (String(d.nueva || "").length < 8) return { ok: false, mensaje: "La clave nueva debe tener al menos 8 caracteres." };
  var sal = Utilities.getUuid();
  cambiar("Usuarios", r._fila, { sal: sal, hash: hashClave(sal, d.nueva) });
  bitacora(u.usuario, "clave", "Cambió su propia clave");
  return { ok: true };
}

/* ======================= Panel ======================= */
function resumen(u) {
  var c = filas("Citas"), h = hoy(), en7 = sumarDias(h, 7), conf = cfg(), avisos = [];
  var activas = function (x) { return x.estado === "Pendiente" || x.estado === "Confirmada"; };
  if (!conf.whatsapp) avisos.push("Falta el número de WhatsApp (Configuración > Contacto).");
  if (!conf.direccion) avisos.push("Falta la dirección del consultorio.");
  if (/Pamela Ríos|Tu odontólogo o odontóloga/.test(conf.profesional || "")) avisos.push("El nombre del profesional es de prueba: cámbialo en Configuración.");
  if (u.rol === "Dueño") estado().hojas.forEach(function (x) { if (x.repetidas.length) avisos.push("La pestaña " + x.nombre + " tiene títulos repetidos: " + x.repetidas.join(", ") + "."); });
  var ultima = c.reduce(function (m, x) { return x.creada > m ? x.creada : m; }, "");
  return { ok: true, datos: {
    hoy: c.filter(function (x) { return x.fecha === h && activas(x); }).length,
    pendientes: c.filter(function (x) { return x.estado === "Pendiente" && x.fecha >= h; }).length,
    semana: c.filter(function (x) { return x.fecha >= h && x.fecha <= en7 && activas(x); }).length,
    manana: c.filter(function (x) { return x.fecha === sumarDias(h, 1) && activas(x); }).length,
    manana_sin_recordar: c.filter(function (x) { return x.fecha === sumarDias(h, 1) && activas(x) && !x.recordado; }).length,
    ultima_creada: ultima, ultimas_web: c.filter(function (x) { return x.origen === "Web" && x.creada === ultima; }).map(function (x) { return x.nombre; }),
    consultorio: conf.consultorio || "", whatsapp: conf.whatsapp || "", version: VERSION, avisos: avisos } };
}
function listarCitas(d) {
  var l = filas("Citas");
  if (d.desde) l = l.filter(function (x) { return x.fecha >= d.desde; });
  if (d.hasta) l = l.filter(function (x) { return x.fecha <= d.hasta; });
  if (d.estado) l = l.filter(function (x) { return x.estado === d.estado; });
  l.sort(function (a, b) { return (a.fecha + a.hora).localeCompare(b.fecha + b.hora); });
  return { ok: true, datos: l.map(limpiarObj).map(function (x) { Object.keys(x).forEach(function (k) { x[k] = sinApostrofe(x[k]); }); return x; }), estados: ESTADOS_CITA };
}
function guardarCita(d, u) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha || "") || aMin(d.hora) < 0) return { ok: false, mensaje: "Elige el día y la hora." };
  if (String(d.nombre || "").trim().length < 2) return { ok: false, mensaje: "Escribe el nombre del paciente." };
  var s = duracionServicio(d.servicio_id), dur = num(d.duracion_min, s.dur) || s.dur, ini = aMin(d.hora);
  var otro = filas("Citas").filter(function (x) {
    if (x.fecha !== d.fecha || x.estado === "Cancelada" || x.id === d.id) return false;
    var i = aMin(x.hora), f = i + (num(x.duracion_min, 30) || 30); return ini < f && ini + dur > i;
  })[0];
  if (otro && !d.forzar) return { ok: false, conflicto: true, mensaje: "A esa hora ya está la cita de " + sinApostrofe(otro.nombre) + " (" + otro.hora + "). ¿Guardar de todos modos?" };
  var bl = bloqueosDe(d.fecha).filter(function (b) { return ini < aMin(b.hasta) && ini + dur > aMin(b.desde); })[0]; // 1.4.0
  if (bl && !d.forzar) return { ok: false, conflicto: true, mensaje: "Esa hora está bloqueada (" + bl.desde + "–" + bl.hasta + (bl.motivo ? " · " + sinApostrofe(bl.motivo) : "") + "). ¿Guardar de todos modos?" };
  var datos = { fecha: d.fecha, hora: aHora(ini), duracion_min: String(dur), servicio_id: limpio(d.servicio_id, 40), servicio: limpio(s.nombre || d.servicio, 80),
    nombre: limpio(d.nombre, 100), celular: limpio(String(d.celular || "").replace(/[^\d+]/g, ""), 20), correo: limpio(d.correo, 100), nota: limpio(d.nota, 400), actualizado: ahora(), actualizado_por: u.usuario };
  if (d.id) {
    var r = buscar("Citas", "id", d.id); if (!r) return { ok: false, mensaje: "Esa cita ya no existe. Toca Actualizar." };
    var antes = r.fecha + " " + r.hora;
    cambiar("Citas", r._fila, datos);
    bitacora(u.usuario, "cita cambiada", d.id + " · " + antes + " → " + d.fecha + " " + datos.hora + (otro ? " · AVISO: se cruza con " + otro.id : ""));
    return { ok: true, id: d.id, aviso: otro ? "Guardada. Ojo: se cruza con otra cita." : "" };
  }
  var id = codigo("C");
  datos.id = id; datos.creada = ahora(); datos.estado = d.estado === "Confirmada" ? "Confirmada" : "Pendiente"; datos.origen = "Panel";
  agregar("Citas", datos);
  bitacora(u.usuario, "cita nueva", id + " · " + d.fecha + " " + datos.hora + " · " + d.nombre + (otro ? " · AVISO: se cruza con " + otro.id : ""));
  return { ok: true, id: id, aviso: otro ? "Guardada. Ojo: se cruza con otra cita." : "" };
}
function estadoCita(d, u) {
  if (ESTADOS_CITA.indexOf(d.estado) < 0) return { ok: false, mensaje: "Estado no válido." };
  var r = buscar("Citas", "id", d.id); if (!r) return { ok: false, mensaje: "No encontramos esa cita. Toca Actualizar." };
  cambiar("Citas", r._fila, { estado: d.estado, motivo: limpio(d.motivo, 200), actualizado: ahora(), actualizado_por: u.usuario });
  bitacora(u.usuario, "cita " + d.estado.toLowerCase(), d.id + (d.motivo ? " · " + d.motivo : ""));
  return { ok: true };
}
/* Recordatorio: el panel abre WhatsApp con el mensaje y aquí queda marcado (no se envía nada solo) */
function recordatorio(d, u) {
  var r = buscar("Citas", "id", d.id); if (!r) return { ok: false, mensaje: "No encontramos esa cita. Toca Actualizar." };
  var cuando = ahora();
  cambiar("Citas", r._fila, { recordado: cuando });
  bitacora(u.usuario, "recordatorio", d.id + " · " + r.fecha + " " + r.hora + " · " + sinApostrofe(r.nombre));
  return { ok: true, recordado: cuando };
}
/* Pacientes: se arman solos con las citas (mismo celular = mismo paciente). Con d.celular devuelve su historial. */
function clavePaciente(cel) { var n = String(cel || "").replace(/\D/g, ""); return n.length >= 9 ? n.slice(-9) : ""; }

/* ======================= Fichas y odontograma (1.5.0) =======================
   Solo con sesión. Nada de esto sale en publico(). El odontograma guarda un renglón por cambio
   (fecha, diente, cara, hallazgo): el estado en cualquier fecha es el último renglón hasta ese día. */
var DIENTES_VALIDOS = ",18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28,48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38,55,54,53,52,51,61,62,63,64,65,85,84,83,82,81,71,72,73,74,75,";
var CARAS_VALIDAS = ["V", "P", "M", "D", "O", "T"]; // vestibular, palatina/lingual, mesial, distal, oclusal, todo el diente
var HALLAZGOS_VALIDOS = ["sano", "caries", "obturacion", "endodoncia", "fractura", "sellante", "corona", "ausente", "implante"];
function clavePedida(d) { return clavePaciente(d.celular) || String(d.clave || "").replace(/\D/g, "").slice(-9); }
function datosFicha(f) { return { id: f.id, clave: f.clave, nombre: sinApostrofe(f.nombre), celular: sinApostrofe(f.celular), cedula: sinApostrofe(f.cedula), nacimiento: f.nacimiento, alergias: sinApostrofe(f.alergias), nota: sinApostrofe(f.nota), actualizado: f.actualizado, actualizado_por: f.actualizado_por }; }
function listarFichas() { return { ok: true, datos: filas("Fichas").map(datosFicha) }; }
function verFicha(d) {
  var clave = clavePedida(d); if (!clave) return { ok: false, mensaje: "Falta el celular del paciente." };
  var f = buscar("Fichas", "clave", clave);
  return { ok: true, datos: f ? datosFicha(f) : null };
}
function guardarFicha(d, u) {
  var cel = limpio(d.celular, 20), clave = clavePaciente(cel), nombre = limpio(d.nombre, 120), nac = String(d.nacimiento || "").trim();
  if (!nombre) return { ok: false, mensaje: "Escribe el nombre del paciente." };
  if (!clave) return { ok: false, mensaje: "Escribe el celular completo (al menos 9 números)." };
  if (nac && !/^\d{4}-\d{2}-\d{2}$/.test(nac)) return { ok: false, mensaje: "La fecha de nacimiento no es válida." };
  var datos = { nombre: nombre, celular: cel, cedula: limpio(d.cedula, 20), nacimiento: nac, alergias: limpio(d.alergias, 300), nota: limpio(d.nota, 500), actualizado: ahora(), actualizado_por: u.usuario };
  var f = buscar("Fichas", "clave", clave);
  if (f) { cambiar("Fichas", f._fila, datos); bitacora(u.usuario, "ficha", "Actualizada · " + clave); }
  else { datos.id = codigo("FIC"); datos.clave = clave; datos.creado = ahora(); agregar("Fichas", datos); bitacora(u.usuario, "ficha", "Creada · " + clave); }
  return { ok: true, datos: { clave: clave } };
}
function eliminarFicha(d, u) {
  var clave = clavePedida(d), f = clave ? buscar("Fichas", "clave", clave) : null;
  if (!f) return { ok: false, mensaje: "Esa ficha ya no existe. Toca Actualizar." };
  return aPapelera("Fichas", f.id, u);
}
function filasOdo(clave) { return filas("Odontograma").filter(function (r) { return r.clave === clave; }); }
function verOdontograma(d) {
  var clave = clavePedida(d); if (!clave) return { ok: false, mensaje: "Falta el celular del paciente." };
  var l = filasOdo(clave).map(function (r) { return { f: r.fecha, d: r.diente, c: r.cara, h: r.hallazgo, n: sinApostrofe(r.nota), u: r.usuario }; });
  return { ok: true, datos: { filas: l, hoy: hoy() } };
}
function guardarDiente(d, u) {
  var clave = clavePedida(d), diente = String(Number(d.diente) || "");
  if (!clave || !buscar("Fichas", "clave", clave)) return { ok: false, mensaje: "Primero crea la ficha del paciente." };
  if (DIENTES_VALIDOS.indexOf("," + diente + ",") < 0) return { ok: false, mensaje: "Diente no válido." };
  var caras = d.caras || {}, nota = limpio(d.nota, 200), fecha = hoy(), cambios = 0; // siempre hoy: no se reescribe el pasado
  var previas = filasOdo(clave).filter(function (r) { return r.diente === diente; });
  CARAS_VALIDAS.forEach(function (c) {
    if (!(c in caras)) return;
    var h = String(caras[c] || "sano"); if (HALLAZGOS_VALIDOS.indexOf(h) < 0) return;
    var ult = null; previas.forEach(function (r) { if (r.cara === c) ult = r; }); // el último guardado de esa cara
    if (ult && ult.fecha === fecha) { if (ult.hallazgo !== h) { cambiar("Odontograma", ult._fila, { hallazgo: h, nota: nota, usuario: u.usuario }); ult.hallazgo = h; cambios++; } }
    else if ((ult ? ult.hallazgo : "sano") !== h) {
      var fila = { id: codigo("ODO"), clave: clave, fecha: fecha, diente: diente, cara: c, hallazgo: h, nota: nota, usuario: u.usuario, creado: ahora() };
      agregar("Odontograma", fila); previas.push(fila); cambios++;
    }
  });
  if (cambios) bitacora(u.usuario, "odontograma", clave + " · diente " + diente);
  return { ok: true, datos: { cambios: cambios } };
}
function pacientes(d) {
  var h = hoy(), mapa = {}, lista = [], buscado = clavePaciente(d.celular);
  filas("Citas").forEach(function (x) {
    var k = clavePaciente(x.celular); if (!k) return;
    if (buscado && k !== buscado) return;
    var p = mapa[k];
    if (!p) { p = mapa[k] = { clave: k, nombre: "", celular: "", correo: "", total: 0, atendidas: 0, no_asistio: 0, canceladas: 0, ultima: "", proxima: "", _ref: "", historial: [] }; lista.push(p); }
    var ref = x.fecha + " " + x.hora;
    if (ref >= p._ref) { p._ref = ref; p.nombre = sinApostrofe(x.nombre); p.celular = sinApostrofe(x.celular); }
    if (x.correo && !p.correo) p.correo = sinApostrofe(x.correo);
    p.total++;
    if (x.estado === "Atendida") { p.atendidas++; if (x.fecha > p.ultima) p.ultima = x.fecha; }
    if (x.estado === "No asistió") p.no_asistio++;
    if (x.estado === "Cancelada") p.canceladas++;
    if (x.fecha >= h && (x.estado === "Pendiente" || x.estado === "Confirmada") && (!p.proxima || ref < p.proxima)) p.proxima = ref;
    if (buscado) { var o = limpiarObj(x); Object.keys(o).forEach(function (kk) { o[kk] = sinApostrofe(o[kk]); }); p.historial.push(o); }
  });
  lista.forEach(function (p) { delete p._ref; if (!buscado) delete p.historial; else p.historial.sort(function (a, b) { return (b.fecha + b.hora).localeCompare(a.fecha + a.hora); }); });
  lista.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, "es"); });
  return { ok: true, datos: lista };
}
function listar(p) {
  if (!EDITABLES[p]) return { ok: false, mensaje: "Lista no válida." };
  return { ok: true, datos: filas(p).sort(function (a, b) { return num(a.orden, 999) - num(b.orden, 999); }).map(function (r) { var o = limpiarObj(r); Object.keys(o).forEach(function (k) { o[k] = sinApostrofe(o[k]); }); return o; }) };
}
function guardarItem(d, u) {
  var p = d.pestana, x = d.datos || {};
  if (!EDITABLES[p]) return { ok: false, mensaje: "Lista no válida." };
  var principal = p === "Promociones" ? "titulo" : "nombre";
  if (!String(x[principal] || "").trim()) return { ok: false, mensaje: "Escribe el " + (principal === "titulo" ? "título" : "nombre") + "." };
  if (p === "Resenas" && (!x.id || "texto" in x) && !String(x.texto || "").trim()) return { ok: false, mensaje: "Escribe el texto de la reseña." };
  var o = {};
  HOJAS[p].forEach(function (c) {
    if (c === "id" || c === "creado" || !(c in x)) return;
    var v = x[c];
    if (c === "foto" || c === "foto_movil") v = urlSegura(v);
    else if (c === "precio") v = String(v).trim() === "" ? "" : String(num(v, ""));
    else if (c === "duracion_min") v = String(Math.min(480, Math.max(5, Math.round(num(v, 30)))));
    else if (c === "estrellas") v = String(Math.min(5, Math.max(1, Math.round(num(v, 5)))));
    else if (c === "orden") v = String(Math.round(num(v, 99)));
    else if (c === "activo") v = sn(v) ? "sí" : "no";
    else if (c === "vence" || c === "fecha") v = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
    else v = limpio(v, c === "descripcion" || c === "texto" ? 600 : 120);
    o[c] = v;
  });
  if (x.id) {
    var r = buscar(p, "id", x.id); if (!r) return { ok: false, mensaje: "Ya no existe. Toca Actualizar." };
    cambiar(p, r._fila, o);
    bitacora(u.usuario, "editar " + p.toLowerCase(), x.id + " · " + (x[principal] || ""));
  } else {
    o.id = codigo(EDITABLES[p]); o.creado = ahora();
    if (!("activo" in o)) o.activo = "sí";
    agregar(p, o);
    bitacora(u.usuario, "nuevo en " + p.toLowerCase(), o.id + " · " + (x[principal] || ""));
  }
  borrarCache();
  return { ok: true, id: x.id || o.id };
}
function aPapelera(p, id, u) {
  var r = buscar(p, "id", id); if (!r) return { ok: false, mensaje: "Ya no existe. Toca Actualizar." };
  var datos = limpiarObj(r), res = sinApostrofe(r.nombre || r.titulo || "") + (p === "Citas" ? " · " + r.fecha + " " + r.hora : "");
  agregar("Papelera", { id: codigo("PAP"), fecha: ahora(), usuario: u.usuario, pestana: p, registro_id: id, resumen: limpio(res, 200), datos: JSON.stringify(datos) });
  tabla(p).h.deleteRow(r._fila);
  bitacora(u.usuario, "a la papelera", p + " · " + id + " · " + res);
  borrarCache();
  return { ok: true };
}
function eliminarItem(d, u) { if (!EDITABLES[d.pestana]) return { ok: false, mensaje: "Lista no válida." }; return aPapelera(d.pestana, d.id, u); }
function restaurar(d, u) {
  var r = buscar("Papelera", "id", d.id); if (!r) return { ok: false, mensaje: "Ya no está en la papelera." };
  if (!HOJAS[r.pestana] || !(EDITABLES[r.pestana] || r.pestana === "Citas" || r.pestana === "Fichas")) return { ok: false, mensaje: "No se puede restaurar." };
  var datos; try { datos = JSON.parse(r.datos); } catch (x) { return { ok: false, mensaje: "El registro guardado está dañado." }; }
  if (!buscar(r.pestana, "id", datos.id)) {
    var o = {}; HOJAS[r.pestana].forEach(function (c) { if (datos[c] != null) o[c] = limpio(datos[c], 2000); });
    agregar(r.pestana, o);
  }
  tabla("Papelera").h.deleteRow(r._fila);
  bitacora(u.usuario, "restaurar", r.pestana + " · " + datos.id);
  borrarCache();
  return { ok: true };
}
function guardarConfig(d, u) {
  var datos = d.datos || {}, conocidas = {}, cambios = [];
  CONFIG_INICIAL.forEach(function (r) { conocidas[r[0]] = r[2]; });
  var actuales = {}; filas("Configuracion").forEach(function (r) { actuales[r.clave] = r; });
  Object.keys(datos).forEach(function (k) {
    if (!(k in conocidas)) return;
    var v = datos[k];
    if (CONFIG_URL.indexOf(k) >= 0) v = urlSegura(v);
    else if (k === "mapa_embed") v = mapaEmbed(v);
    else if (/^color_/.test(k)) v = /^#[0-9a-f]{6}$/i.test(String(v)) ? String(v).toLowerCase() : null;
    else if (k === "whatsapp") v = String(v || "").replace(/\D/g, "").replace(/^0(\d{9})$/, "593$1").slice(0, 15);
    else if (/^horario_\d$/.test(k)) v = rangos(v).map(function (x) { return aHora(x[0]) + "-" + aHora(x[1]); }).join(", ");
    else if (k === "dias_cerrados") v = (String(v || "").match(/\d{4}-\d{2}-\d{2}/g) || []).join(", ");
    else if (/^(cita_|intentos_)/.test(k) && k !== "cita_texto_confirmada") v = String(Math.max(0, Math.round(num(v, 0))));
    else if (k === "citas_activas") v = sn(v) ? "sí" : "no";
    else if (k === "mostrar_precios") v = /^s[ií]$/i.test(String(v || "").trim()) ? "sí" : "no"; // 1.6.1: apagado salvo «sí»
    else if (k === "citas_confirmar_solas") v = /^s[ií]$/i.test(String(v || "").trim()) ? "sí" : "no"; // 1.4.0: apagado salvo «sí»
    else v = limpio(v, 2000);
    if (v === null) return;
    if (actuales[k]) { if (String(actuales[k].valor) !== String(v)) { cambiar("Configuracion", actuales[k]._fila, { valor: v }); cambios.push(k); } }
    else { agregar("Configuracion", { clave: k, valor: v, descripcion: conocidas[k] }); cambios.push(k); }
  });
  cfg._c = null; borrarCache();
  if (cambios.length) bitacora(u.usuario, "configuración", cambios.join(", ").slice(0, 380));
  return { ok: true, cambios: cambios.length };
}
/* Fotos: llegan ya comprimidas desde el navegador (WebP) y se guardan en la carpeta del consultorio */
function subirFoto(d, u) {
  var guardar = function (dataUrl, nombre, ancho) {
    var m = /^data:(image\/(webp|jpeg|png));base64,([A-Za-z0-9+\/=]+)$/.exec(String(dataUrl || ""));
    if (!m) throw fallo("La foto no es válida. Usa JPG, PNG o WebP.");
    if (m[3].length > 2400000) throw fallo("La foto es muy grande. Usa una más liviana.");
    var blob = Utilities.newBlob(Utilities.base64Decode(m[3]), m[1], nombre + "." + (m[2] === "jpeg" ? "jpg" : m[2]));
    var f;
    try { f = carpetaFotos(true).createFile(blob); }
    catch (e) { bitacora("sistema", "aviso", "Drive no guardó la foto: " + String(e && e.message || e).slice(0, 200)); throw fallo("No se pudo guardar la foto en Drive. Inténtalo más tarde."); }
    var aviso = "";
    try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { aviso = "La foto quedó guardada, pero Google no permitió compartirla: puede no verse en la página."; bitacora(u.usuario, "aviso", aviso); }
    return { url: "https://drive.google.com/thumbnail?id=" + f.getId() + "&sz=w" + ancho, aviso: aviso };
  };
  var base = String(d.nombre || "foto").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) + "-" + Utilities.formatDate(new Date(), zona(), "yyyyMMdd-HHmmss");
  var a = guardar(d.foto, base, 1600), b = d.foto_movil ? guardar(d.foto_movil, base + "-640", 640) : { url: "", aviso: "" };
  bitacora(u.usuario, "foto", base);
  return { ok: true, url: a.url, url_movil: b.url, aviso: a.aviso || b.aviso };
}
