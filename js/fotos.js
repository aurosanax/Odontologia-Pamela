/* ODONTOLOGIA · fotos: se comprimen en el navegador (WebP + versión -640 para celular) antes de subir · v1.0.0 */
(function (g) {
  "use strict";
  var MAX_ARCHIVO = 20 * 1024 * 1024; // 20 MB del archivo original
  var MAX_FINAL = 1700000;            // tamaño máximo de cada foto ya comprimida (en caracteres base64)

  function soportaWebp() { try { return document.createElement("canvas").toDataURL("image/webp").indexOf("data:image/webp") === 0; } catch (e) { return false; } }
  function leer(file) {
    return new Promise(function (ok, mal) {
      if (!file || !/^image\//.test(file.type)) return mal(new Error("Elige una imagen (JPG, PNG o WebP)."));
      if (file.size > MAX_ARCHIVO) return mal(new Error("La imagen pesa más de 20 MB. Elige una más liviana."));
      var r = new FileReader();
      r.onload = function () { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { mal(new Error("No se pudo abrir la imagen.")); }; i.src = r.result; };
      r.onerror = function () { mal(new Error("No se pudo leer la imagen.")); };
      r.readAsDataURL(file);
    });
  }
  function dibujar(img, ancho, op) {
    var w = img.naturalWidth, h = img.naturalHeight, sx = 0, sy = 0, sw = w, sh = h;
    if (op.cuadrado) { var l = Math.min(w, h); sx = (w - l) / 2; sy = (h - l) / 2; sw = sh = l; }
    var esc = Math.min(1, ancho / sw), cw = Math.round(sw * esc), ch = Math.round(sh * esc);
    var c = document.createElement("canvas"); c.width = cw; c.height = ch;
    var x = c.getContext("2d"); x.imageSmoothingQuality = "high";
    x.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    var tipo = op.png ? "image/png" : soportaWebp() ? "image/webp" : "image/jpeg", q = op.calidad || 0.82, d = c.toDataURL(tipo, q);
    while (!op.png && d.length > MAX_FINAL && q > 0.4) { q -= 0.1; d = c.toDataURL(tipo, q); }
    if (d.length > MAX_FINAL) throw new Error("La imagen sigue muy pesada. Elige una más pequeña.");
    return { url: d, ancho: cw, alto: ch, kb: Math.round(d.length * 0.75 / 1024) };
  }
  /* op: { max: 1600, movil: 640 (0 = sin versión celular), cuadrado: false, png: false } */
  function preparar(file, op) {
    op = Object.assign({ max: 1600, movil: 640, calidad: 0.82 }, op || {});
    return leer(file).then(function (img) {
      var a = dibujar(img, op.max, op), b = op.movil ? dibujar(img, op.movil, op) : null;
      return { foto: a.url, foto_movil: b ? b.url : "", info: a.ancho + "×" + a.alto + " · " + a.kb + " KB" + (b ? " (celular " + b.kb + " KB)" : "") };
    });
  }
  g.ODONTO_FOTOS = { preparar: preparar, soportaWebp: soportaWebp };
})(window);
