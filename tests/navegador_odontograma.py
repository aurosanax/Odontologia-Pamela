# ODONTOLOGIA 1.5.0 · prueba en navegador del odontograma (celular y computadora) con el script REAL simulado.
# Uso: python3 tests/navegador_odontograma.py   (capturas en /tmp/odonto-capturas)
import json, re, os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, preparar, vigilar, sin_desborde, sim, ir_sec, CAP, RAIZ, URL_FALSA

WEB, SIM = 8782, 8791
N.SIM = SIM  # sim() y preparar() usan este puerto

def post(d):
    req = urllib.request.Request("http://127.0.0.1:%d/?" % SIM, data=json.dumps(d).encode(), method="POST")
    return json.loads(urllib.request.urlopen(req).read())

MEDIR = r"""(raiz) => {
  const r = document.querySelector(raiz); const out = {chica: [], toque: [], emoji: [], mayus: [], desborde: 0};
  if (!r) return out;
  const vis = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const emo = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}]/u;
  r.querySelectorAll('*').forEach((e) => {
    if (!vis(e) || e.closest('svg')) return;
    const t = Array.from(e.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join('');
    const cs = getComputedStyle(e);
    if (t && parseFloat(cs.fontSize) < 12.95) out.chica.push(e.className + ':' + t.slice(0, 20) + ':' + cs.fontSize);
    if (t && emo.test(t) && !/^[\u2713\u2715]$/.test(t)) out.emoji.push(t.slice(0, 20));
    if (t && cs.textTransform === 'uppercase') out.mayus.push(t.slice(0, 20));
    if (e.matches('button, select, a, .dte, input:not([type=hidden]):not([type=checkbox])') && !e.closest('.ventana .v-cab')) { const b = e.getBoundingClientRect(); const cal = e.classList.contains('dia-d'); /* calendario de 7 columnas: alto 44, ancho menor */ if (b.height < 43.5 || (!cal && b.width < 43.5)) out.toque.push((e.className || e.tagName) + ':' + (e.textContent || '').trim().slice(0, 14) + ':' + Math.round(b.width) + 'x' + Math.round(b.height)); }
  });
  return out;
}"""

def premium(pg, raiz, etiqueta):
    m = pg.evaluate(MEDIR, raiz)
    ok(not m["chica"], etiqueta + ": letra de 13 px o más " + str(m["chica"][:4]))
    ok(not m["toque"], etiqueta + ": toques de 44 px o más " + str(m["toque"][:6]))
    ok(not m["emoji"], etiqueta + ": sin emoji ni flechas " + str(m["emoji"][:3]))
    ok(not m["mayus"], etiqueta + ": sin mayúsculas sostenidas " + str(m["mayus"][:3]))

def main():
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    simp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE)
    simp.stdout.readline(); time.sleep(0.5)
    base = "http://127.0.0.1:%d/" % WEB
    try:
        ok(post({"accion": "instalar", "consultorio": "Consultorio Prueba", "usuario": "dueno", "clave": "claveSegura1"}).get("ok"), "se instaló la hoja de prueba")
        with sync_playwright() as p:
            nav = p.chromium.launch()
            for nombre, ancho, alto, movil in [("cel", 390, 844, True), ("mini", 320, 640, True), ("pc", 1280, 800, False)]:
                print(nombre.upper())
                ctx = nav.new_context(viewport={"width": ancho, "height": alto}, service_workers="block", has_touch=movil, is_mobile=movil, device_scale_factor=2)
                preparar(ctx); errores = []
                pg = ctx.new_page(); vigilar(pg, errores)
                pg.goto(base + "panel.html"); expect(pg.locator("#lUsuario")).to_be_visible(timeout=8000)
                pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
                expect(pg.locator("#pestanas")).to_be_attached(timeout=8000)
                pg.wait_for_selector("#vApp:not(.oculto) #pestanas [data-s=pacientes]", state="visible", timeout=10000); pg.wait_for_timeout(400)
                ir_sec(pg, "pacientes")
                expect(pg.locator("#btnNuevoP")).to_be_visible(timeout=8000)
                ok(True, nombre + ": con script 1.5.0 sale «+ Paciente»")
                # nuevo paciente
                pg.click("#btnNuevoP"); expect(pg.locator(".ventana")).to_contain_text("Nuevo paciente")
                pg.fill("#f_nombre", "Ana Torres Prueba"); cel = {"cel": "0991234567", "mini": "0998887766", "pc": "0997654321"}[nombre]; pg.fill("#f_celular", cel); pg.fill("#f_cedula", "0912345678")
                pg.fill("#f_nacimiento", "1992-03-14"); pg.fill("#f_alergias", "penicilina")
                pg.locator(".ventana >> text=Guardar ficha").click()
                expect(pg.locator("#sec h2")).to_contain_text("Ana Torres Prueba", timeout=8000)
                ok(pg.locator(".odo-alerta").inner_text().find("penicilina") >= 0, nombre + ": la alergia se ve arriba")
                ok(pg.locator(".dte").count() in (16, 32), nombre + ": dientes dibujados (%d)" % pg.locator(".dte").count())
                vis = pg.locator(".dte:visible").count()
                ok(vis == (32 if not movil else 16), nombre + ": dientes visibles (%d)" % vis)
                sin_desborde(pg, nombre + " odontograma")
                premium(pg, "#sec", nombre + " odontograma")
                # marcar el 16: caries oclusal, luego corona en el 46
                pg.locator('.dte[data-d="16"]').click(); expect(pg.locator(".ventana h3")).to_contain_text("Diente 16")
                pg.locator('.ventana [data-cara="O"]').click()
                pg.locator('.ventana [data-h="caries"]').click()
                pg.locator('.ventana [data-cara="M"]').click(); pg.locator('.ventana [data-h="obturacion"]').click()
                pg.screenshot(path=CAP + "/odo-%s-diente.png" % nombre)
                premium(pg, ".ventana", nombre + " ventana del diente"); sin_desborde(pg, nombre + " ventana del diente")
                pg.locator(".ventana >> text=Guardar diente").click()
                expect(pg.locator(".ventana")).to_have_count(0, timeout=8000)
                filas = [f for f in sim("/_tabla?n=Odontograma") if f["clave"] == cel[-9:]]
                ok(len(filas) == 2 and {(f["cara"], f["hallazgo"]) for f in filas} == {("O", "caries"), ("M", "obturacion")}, nombre + ": el cambio quedó en la hoja Odontograma")
                if movil:
                    pg.locator('.odo-lado [data-l="i"]').click(); ok(pg.locator(".dte:visible").count() == 16, nombre + ": lado izquierdo")
                    pg.locator('.odo-lado [data-l="d"]').click()
                pg.locator('.dte[data-d="46"]').click(); pg.locator('.ventana [data-t="corona"]').click(); pg.locator(".ventana >> text=Guardar diente").click()
                expect(pg.locator(".ventana")).to_have_count(0, timeout=8000)
                if movil: pg.locator('.odo-lado [data-l="i"]').click()
                pg.locator('.dte[data-d="36"]').click(); pg.locator('.ventana [data-t="ausente"]').click(); pg.locator(".ventana >> text=Guardar diente").click()
                expect(pg.locator(".ventana")).to_have_count(0, timeout=8000)
                pg.screenshot(path=CAP + "/odo-%s-arco.png" % nombre, full_page=True)
                if movil: pg.locator('.odo-lado [data-l="d"]').click()
                # niño
                pg.locator('[data-t="nino"]').first.click(); ok(pg.locator(".dte:visible").count() == (20 if not movil else 10), nombre + ": dentadura de leche (%d)" % pg.locator(".dte:visible").count())
                pg.locator('.seg [data-t="adulto"]').click()
                # volver y ver que la lista muestra al paciente sin citas
                pg.click("#oFicha"); expect(pg.locator(".ventana")).to_contain_text("Ficha del paciente")
                premium(pg, ".ventana", nombre + " ventana de la ficha"); pg.screenshot(path=CAP + "/odo-%s-ficha.png" % nombre)
                pg.locator(".ventana >> text=Volver").click(); expect(pg.locator(".ventana")).to_have_count(0)
                pg.click("#oVolver"); expect(pg.locator("#pLista")).to_contain_text("Ana Torres Prueba", timeout=8000)
                ok(pg.locator('#pLista [data-a="odo"]').count() >= 1, nombre + ": botón Odontograma en la lista")
                sin_desborde(pg, nombre + " lista de pacientes")
                ok(not [e for e in errores if "api.qrserver" not in e], nombre + ": sin errores de consola (%s)" % [e for e in errores][:3])
                ctx.close()
            nav.close()
    finally:
        web.terminate(); simp.terminate()
    print("\n%d bien, %d fallos" % (len(N.PASOS), len(N.FALLOS)))
    for f in N.FALLOS: print("  ✗", f)
    sys.exit(1 if N.FALLOS else 0)

if __name__ == "__main__":
    main()
