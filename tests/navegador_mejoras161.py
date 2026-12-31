# ODONTOLOGIA 1.6.1 · precios opcionales, versión del script en el panel, actualización automática y selector de fecha en celular.
# Uso: SIM_AHORA=2026-12-07T08:00:00-05:00 python3 tests/navegador_mejoras161.py
import json, os, re, subprocess, sys, time, urllib.request
os.environ.setdefault("SIM_AHORA", "2026-12-07T08:00:00-05:00")
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, preparar, vigilar, ir_sec, sin_desborde, CAP, RAIZ
WEB, SIM = 8791, 8801
N.SIM = SIM
def post(d): return json.loads(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:%d/?" % SIM, data=json.dumps(d).encode(), method="POST")).read())

def entrar(pg):
    pg.goto("http://127.0.0.1:%d/panel.html" % WEB); expect(pg.locator("#lUsuario")).to_be_visible(timeout=8000)
    pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
    pg.wait_for_selector("#vApp:not(.oculto) #pestanas", state="attached", timeout=10000); pg.wait_for_timeout(500)
    b = pg.locator("#iasynLicAviso button[aria-label=Cerrar]")
    if b.count() and b.first.is_visible(): b.first.click()

def api(accion, **d):
    t = post({"accion": "login", "usuario": "dueno", "clave": "claveSegura1"})["token"]
    d.update({"accion": accion, "token": t}); return post(d)

def main():
    sp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE); sp.stdout.readline(); time.sleep(.4)
    post({"accion": "instalar", "consultorio": "Consultorio Prueba", "usuario": "dueno", "clave": "claveSegura1"})
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch()
            for nombre, w, mov in (("cel", 390, True), ("pc", 1280, False)):
                print(nombre.upper())
                c = nav.new_context(viewport={"width": w, "height": 860 if mov else 900}, service_workers="block", has_touch=mov, is_mobile=mov); preparar(c)
                pg = c.new_page(); errs = []; vigilar(pg, errs)
                entrar(pg)
                # versión: pantalla y script
                pg.evaluate("document.querySelector('#btnMas') && document.querySelector('#btnMas').click()"); pg.wait_for_timeout(300)
                txt = pg.evaluate("(document.getElementById('verPie')||{}).innerText || ''")
                ok("Pantalla 1.6.7" in txt and "Script 1.6.1" in txt and "al día" in txt, nombre + ": el menú muestra «Pantalla 1.6.1 · Script 1.6.1 · al día» → " + txt.replace("\n", " "))
                pg.keyboard.press("Escape")
                # selector de fecha en la Agenda
                ir_sec(pg, "agenda"); pg.wait_for_timeout(700)
                caja = pg.locator(".ag-nav input[type=date]").bounding_box()
                if mov:
                    ok(caja["width"] <= 46 and caja["width"] >= 43 and caja["height"] >= 43, nombre + ": el selector de fecha es solo el calendario de 44 px, sin texto cortado → %dx%d" % (caja["width"], caja["height"]))
                    sin_desborde(pg, nombre + " agenda"); pg.screenshot(path=CAP + "/m161-agenda-%s.png" % nombre)
                else:
                    ok(caja["width"] >= 120, nombre + ": en computadora el selector muestra la fecha completa → %d px" % caja["width"])
                # precios: apagado por defecto, se enciende en Configuración
                pg.goto("http://127.0.0.1:%d/servicios.html" % WEB); pg.wait_for_timeout(1400)
                ok(api("guardarItem", pestana="Servicios", datos={"nombre": "Limpieza dental", "descripcion": "x", "precio": "35", "duracion_min": "30", "activo": "sí"}).get("ok"), nombre + ": se creó el servicio de prueba con precio 35")
                pg.reload(); pg.wait_for_timeout(1400)
                ok("$" not in pg.inner_text("#servicios"), nombre + ": con «mostrar precios» apagado, la página de servicios no muestra ningún precio")
                api("guardarConfig", datos={"mostrar_precios": "sí"})
                pg.evaluate("localStorage.clear(); sessionStorage.clear()"); pg.reload(); pg.wait_for_timeout(1600)
                ok("35" in pg.inner_text("#servicios"), nombre + ": al encender «mostrar precios» aparece el precio de Limpieza dental")
                api("guardarConfig", datos={"mostrar_precios": "no"})
                # Configuración: interruptor
                entrar(pg); ir_sec(pg, "config"); pg.wait_for_timeout(900)
                ok(pg.locator('input[data-k="mostrar_precios"]').count() == 1 and not pg.locator('input[data-k="mostrar_precios"]').is_checked(), nombre + ": Configuración tiene el interruptor «Mostrar los precios al público» apagado")
                pg.screenshot(path=CAP + "/m161-config-%s.png" % nombre)
                # actualización automática: aviso con ventana abierta, recarga sola sin ventana
                ir_sec(pg, "agenda"); pg.wait_for_timeout(500)
                pg.route(re.compile(r".*/js/config\.js\?nc=.*"), lambda r: r.fulfill(status=200, content_type="application/javascript", body='window.X={VERSION: "9.9.9"};'))
                pg.evaluate("window.__marca = 1"); pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(2200)
                ok(pg.evaluate("window.__marca") is None, nombre + ": sin ventana abierta y con versión nueva, la pantalla se recarga sola")
                c.close()
                # caso con ventana abierta: avisa y NO recarga
                c = nav.new_context(viewport={"width": w, "height": 860 if mov else 900}, service_workers="block", has_touch=mov, is_mobile=mov); preparar(c)
                pg = c.new_page(); errs = []; vigilar(pg, errs); entrar(pg); ir_sec(pg, "agenda"); pg.wait_for_timeout(500)
                pg.route(re.compile(r".*/js/config\.js\?nc=.*"), lambda r: r.fulfill(status=200, content_type="application/javascript", body='window.X={VERSION: "9.9.9"};'))
                pg.click("#btnDisp"); pg.wait_for_timeout(400)
                pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(900)
                ok(pg.locator("#avisoVersion").count() == 1 and "Actualizar ahora" in pg.inner_text("#avisoVersion"), nombre + ": con una ventana abierta avisa «Actualizar ahora» y no recarga")
                ok(pg.locator(".ventana").count() == 1, nombre + ": la ventana que estaba escribiendo sigue abierta")
                pg.screenshot(path=CAP + "/m161-aviso-%s.png" % nombre)
                ok(not errs, nombre + ": sin errores de JavaScript " + str(errs[:2])); c.close()
    finally:
        sp.kill(); web.kill()
    print("\n%d bien, %d fallos" % (len(N.PASOS), len(N.FALLOS)))
    sys.exit(1 if N.FALLOS else 0)
main()
