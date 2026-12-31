/* ODONTOLOGIA (tomado de IASYN) · generador de paquete por cliente · v1.1.0 */
(function (g) {
  "use strict";
  var TABLA = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function u16(v) { return [v & 255, (v >>> 8) & 255]; }
  function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
  /* ZIP sin compresión: compatible con Windows, Mac y celular */
  function zip(archivos) {
    var enc = new TextEncoder(), partes = [], central = [], pos = 0;
    archivos.forEach(function (a) {
      var nombre = enc.encode(a.ruta), datos = a.datos, crc = crc32(datos);
      var cab = [].concat([0x50, 0x4b, 3, 4], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(datos.length), u32(datos.length), u16(nombre.length), u16(0));
      partes.push(new Uint8Array(cab), nombre, datos);
      central.push(new Uint8Array([].concat([0x50, 0x4b, 1, 2], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(datos.length), u32(datos.length), u16(nombre.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(pos))), nombre);
      pos += cab.length + nombre.length + datos.length;
    });
    var tam = central.reduce(function (s, x) { return s + x.length; }, 0);
    var fin = new Uint8Array([].concat([0x50, 0x4b, 5, 6], u16(0), u16(0), u16(archivos.length), u16(archivos.length), u32(tam), u32(pos), u16(0)));
    return new Blob(partes.concat(central, [fin]), { type: "application/zip" });
  }
  var RE_EXEC = /^https:\/\/script\.google(usercontent)?\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/;
  function cambiarConfig(texto, url) {
    var n = 0, t = texto.replace(/URL_SCRIPT:\s*"[^"]*"/, function () { n++; return 'URL_SCRIPT: "' + url + '"'; });
    if (n !== 1) throw new Error("No se encontró la línea URL_SCRIPT en js/config.js.");
    /* 1.6.5 · la copia de un solo consultorio sirve en su propio sitio y no lleva las direcciones de otros consultorios. */
    t = t.replace(/SITIOS_PRINCIPALES:\s*\[[^\]]*\]/, "SITIOS_PRINCIPALES: []")
      .replace(/(\/\* INICIO CLINICAS \*\/)[\s\S]*?(\} \/\* FIN CLINICAS \*\/)/, "$1\n  $2");
    return t;
  }
  function slug(t) { return String(t || "cliente").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "cliente"; }
  /* Dominio propio (como en IASYN 2): limpia lo que pegue el vendedor y devuelve "dominio.com" o "" si no es válido */
  function dominio(t) {
    t = String(t || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    return /^(?=.{4,100}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(t) && !/(^|\.)github\.io$/.test(t) ? t : "";
  }
  g.PAQUETE = { zip: zip, crc32: crc32, cambiarConfig: cambiarConfig, RE_EXEC: RE_EXEC, slug: slug, dominio: dominio };
})(window);
