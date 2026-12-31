/* ODONTOLOGIA · buscador de pacientes (1.7.0) · funciones puras, sin pantalla.
   Busca por nombre (sin tildes, palabras en cualquier orden), por celular (con o sin 0 / 593) y por cédula. */
(function () {
  function norm(t) { return String(t == null ? "" : t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim(); }
  function nums(t) { return String(t == null ? "" : t).replace(/\D/g, ""); }
  /* los celulares se comparan por sus últimos 9 números: 0991234567, 593991234567 y 99 123 4567 son el mismo */
  function cola(t) { return nums(t).slice(-9); }
  function coincide(p, consulta) {
    var q = norm(consulta); if (!q) return true;
    var n = nums(q), nombre = norm(p.nombre), solo = /^[\d\s+()-]+$/.test(q);
    if (solo) {
      if (n.length < 3) return false;
      var n9 = n.replace(/^(593|0)(?=\d{9})/, "").replace(/^0/, "");
      return nums(p.celular).indexOf(n) >= 0 || nums(p.celular).indexOf(n9) >= 0 || nums(p.cedula).indexOf(n) >= 0;
    }
    return q.split(" ").every(function (w) { return nombre.indexOf(w) >= 0 || (w.length >= 3 && norm(p.correo).indexOf(w) >= 0); });
  }
  /* primero los que empiezan por lo escrito, luego los recientes (próxima cita o última atendida), luego por nombre */
  function filtrar(lista, consulta) {
    var q = norm(consulta), v = (lista || []).filter(function (p) { return coincide(p, q); });
    var rec = function (p) { return String(p.proxima || "").slice(0, 10) || String(p.ultima || ""); };
    return v.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) {
      var sa = q && norm(a.p.nombre).indexOf(q) === 0 ? 0 : 1, sb = q && norm(b.p.nombre).indexOf(q) === 0 ? 0 : 1;
      if (sa !== sb) return sa - sb;
      var ra = rec(a.p), rb = rec(b.p); if (ra !== rb) return ra < rb ? 1 : -1;
      return norm(a.p.nombre) < norm(b.p.nombre) ? -1 : norm(a.p.nombre) > norm(b.p.nombre) ? 1 : a.i - b.i;
    }).map(function (x) { return x.p; });
  }
  var API = { norm: norm, cola: cola, coincide: coincide, filtrar: filtrar };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else window.ODONTO_BUSCAR = API;
})();
