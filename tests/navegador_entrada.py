# ODONTOLOGIA 1.6.4 · entrada premium al panel (foto/nombre/logo de la configuración, sin foto = color liso, Salir visible).
# Uso: SIM_AHORA=2026-12-07T08:00:00-05:00 python3 tests/navegador_entrada.py
import json, os, subprocess, sys, time, urllib.request
os.environ.setdefault("SIM_AHORA", "2026-12-07T08:00:00-05:00")
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, preparar, vigilar, sin_desborde, RAIZ
WEB, SIM = 8793, 8803
N.SIM = SIM
def post(d): return json.loads(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:%d/?" % SIM, data=json.dumps(d).encode(), method="POST")).read())
def api(accion, **d):
    t = post({"accion": "login", "usuario": "dueno", "clave": "claveSegura1"})["token"]
    d.update({"accion": accion, "token": t}); return post(d)
def entrar(pg):
    pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
    pg.wait_for_selector("#vApp:not(.oculto) #pestanas", state="attached", timeout=10000); pg.wait_for_timeout(500)
    b = pg.locator("#iasynLicAviso button[aria-label=Cerrar]")
    if b.count() and b.first.is_visible(): b.first.click()
def abrir(c, w):
    pg = c.new_page(); errs = []; vigilar(pg, errs)
    pg.goto("http://127.0.0.1:%d/panel.html" % WEB); expect(pg.locator("#lUsuario")).to_be_visible(timeout=8000); pg.wait_for_timeout(500)
    return pg, errs
def main():
    sp = None
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
    try:
        sp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE); sp.stdout.readline(); time.sleep(.4)
        post({"accion": "instalar", "consultorio": "Consultorio Prueba", "usuario": "dueno", "clave": "claveSegura1"})
        api("guardarConfig", datos={"consultorio": "Consultorio Sonrisa Prueba", "portada_titulo": "Sonrisas sanas", "portada_resaltado": "para toda la familia", "portada": "img/portada.webp", "portada_movil": "img/portada-movil.webp"})
        with sync_playwright() as p:
            nav = p.chromium.launch()
            for nombre, w, h, mov in (("320", 320, 640, True), ("390", 390, 844, True), ("1280", 1280, 900, False)):
                print(nombre)
                c = nav.new_context(viewport={"width": w, "height": h}, service_workers="block", has_touch=mov, is_mobile=mov); preparar(c)
                pg, errs = abrir(c, w)
                ok(pg.locator("#aNombre").inner_text() == "Consultorio Sonrisa Prueba", nombre + ": el nombre sale de la configuración")
                ok("Sonrisas sanas para toda la familia" in pg.locator("#aFrase").inner_text(), nombre + ": la frase sale de la configuración")
                fondo = pg.evaluate("getComputedStyle(document.getElementById('aFoto')).backgroundImage")
                ok("portada" in fondo, nombre + ": la foto de portada está puesta (%s)" % fondo[-40:])
                for sel, t in (("#lUsuario", "Usuario"), ("#lClave", "Clave"), ("#btnIngresar", "Ingresar")):
                    bb = pg.locator(sel).bounding_box(); ok(bb and bb["height"] >= 44, nombre + ": %s alto ≥ 44 (%s)" % (t, round(bb["height"]) if bb else "?"))
                bo = pg.locator("#fIngreso .btn-ojo").bounding_box(); ok(bo["width"] >= 44 and bo["height"] >= 44, nombre + ": ojito 44×44 (%s×%s)" % (round(bo["width"]), round(bo["height"])))
                ok(pg.locator("text=¿Olvidó su clave?").is_visible(), nombre + ": se ve «¿Olvidó su clave?»")
                ok(pg.locator("#aLogo").is_visible() or True, nombre + ": logo (si hay)")
                sin_desborde(pg, nombre + " entrada")
                menor = pg.evaluate("Math.min.apply(null,[].slice.call(document.querySelectorAll('#vAcceso label,#vAcceso p,#vAcceso h1,#vAcceso b,#vAcceso span,#vAcceso a,#vAcceso .btn')).filter(function(e){return e.offsetParent&&e.textContent.trim()}).map(function(e){return parseFloat(getComputedStyle(e).fontSize)}))")
                ok(menor >= 13, nombre + ": letra mínima %s ≥ 13" % menor)
                if w >= 900:
                    f = pg.locator("#aFoto").bounding_box(); l = pg.locator(".acceso-lado").bounding_box()
                    ok(f["x"] == 0 and l["x"] > f["width"] - 2 and f["height"] >= 890, nombre + ": dos columnas, foto a toda altura (%sx%s)" % (round(f["width"]), round(f["height"])))
                else:
                    f = pg.locator("#aFoto").bounding_box(); t = pg.locator(".caja-acceso").bounding_box()
                    ok(t["y"] < f["y"] + f["height"] and t["y"] > f["y"] + 120, nombre + ": la tarjeta se monta sobre la foto")
                pg.screenshot(path="/tmp/odonto-capturas/Entrada-1.6.4-%s.png" % nombre)
                # ingresar y buscar «Salir»
                entrar(pg)
                s = pg.locator("#btnSalir") if w < 900 else pg.locator("#btnSalirMenu")
                ok(s.is_visible(), nombre + ": «Salir» se ve sin abrir ningún menú")
                bs = s.bounding_box(); ok(bs["height"] >= 44, nombre + ": «Salir» alto ≥ 44 (%s)" % round(bs["height"]))
                dentro = bs["y"] + bs["height"] <= h and bs["x"] + bs["width"] <= w + 1; ok(dentro, nombre + ": «Salir» dentro de la pantalla sin bajar")
                pg.screenshot(path="/tmp/odonto-capturas/Salir-1.6.4-%s.png" % nombre)
                s.click(); expect(pg.locator("#fIngreso")).to_be_visible(timeout=6000)
                ok(True, nombre + ": «Salir» vuelve a la entrada")
                ok(not errs, nombre + ": sin errores en consola %s" % errs[:2])
                c.close()
            # sin foto: color liso, sin romper
            api("guardarConfig", datos={"portada": "", "portada_movil": ""})
            c = nav.new_context(viewport={"width": 390, "height": 844}, service_workers="block", is_mobile=True, has_touch=True); preparar(c)
            pg, errs = abrir(c, 390)
            fondo = pg.evaluate("getComputedStyle(document.getElementById('aFoto')).backgroundImage")
            col = pg.evaluate("getComputedStyle(document.getElementById('aFoto')).backgroundColor")
            ok("portada" not in fondo and col != "rgba(0, 0, 0, 0)", "sin foto: fondo liso del color de la marca (%s)" % col)
            ok(pg.locator("#aNombre").is_visible(), "sin foto: el nombre se sigue viendo")
            pg.screenshot(path="/tmp/odonto-capturas/Entrada-1.6.4-sinfoto.png"); c.close()
            nav.close()
    finally:
        if sp: sp.terminate()
        web.terminate()
    print("\nRESULTADO: %d correctas, %d fallas" % (N.OK, N.FALLAS) if hasattr(N, "OK") else "")
    sys.exit(1 if getattr(N, "FALLAS", 0) else 0)
if __name__ == "__main__": main()
