# ODONTOLOGIA 1.6.0 · prueba del botón «Disponibilidad» de la Agenda (días puntuales), con el script REAL simulado y fecha fija.
# Uso: SIM_AHORA=2026-12-07T08:00:00-05:00 python3 tests/navegador_disponibilidad.py
import json, os, subprocess, sys, time, urllib.request
os.environ.setdefault("SIM_AHORA", "2026-12-07T08:00:00-05:00")
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, preparar, vigilar, ir_sec, sin_desborde, CAP, RAIZ
from navegador_odontograma import MEDIR
WEB, SIM = 8790, 8800
N.SIM = SIM
def post(d): return json.loads(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:%d/?" % SIM, data=json.dumps(d).encode(), method="POST")).read())
def horas(f): return N.sim("/?accion=horas&fecha=" + f)["datos"]

def main():
    sp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE); sp.stdout.readline(); time.sleep(.4)
    post({"accion": "instalar", "consultorio": "Consultorio Prueba", "usuario": "dueno", "clave": "claveSegura1"})
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch()
            for nombre, w, mov in (("cel", 390, True), ("mini", 320, True), ("pc", 1280, False)):
                print(nombre.upper())
                c = nav.new_context(viewport={"width": w, "height": 860 if mov else 900}, service_workers="block", has_touch=mov, is_mobile=mov); preparar(c)
                pg = c.new_page(); errs = []; vigilar(pg, errs)
                pg.goto("http://127.0.0.1:%d/panel.html" % WEB); expect(pg.locator("#lUsuario")).to_be_visible(timeout=8000)
                pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
                pg.wait_for_selector("#vApp:not(.oculto) #pestanas", state="attached", timeout=10000); pg.wait_for_timeout(500)
                b = pg.locator("#iasynLicAviso button[aria-label=Cerrar]")
                if b.count() and b.first.is_visible(): b.first.click()
                ir_sec(pg, "agenda"); expect(pg.locator("#btnDisp")).to_be_visible(timeout=8000)
                sin_desborde(pg, nombre + " agenda con 4 botones")
                # domingo 13/12 cerrado: se abre solo ese día
                pg.fill("#agFecha", "2026-12-13"); pg.dispatch_event("#agFecha", "change"); pg.wait_for_timeout(600)
                ok(pg.locator(".ag-libre").count() == 0, nombre + ": domingo normal sin horas libres")
                pg.click("#btnDisp"); expect(pg.locator(".ventana h3")).to_contain_text("Disponibilidad")
                ok(pg.locator('.dia-d.sel').count() == 1 and pg.locator('.dia-d.sel').get_attribute("data-f") == "2026-12-13", nombre + ": viene marcado el día que se está viendo")
                ok(pg.locator('.dia-d[data-f="2026-12-06"]').is_disabled(), nombre + ": un día que ya pasó no se puede elegir")
                m = pg.evaluate(MEDIR, ".ventana")
                ok(not m["chica"] and not m["toque"] and not m["emoji"] and not m["mayus"], nombre + ": ventana premium (letra, toques, emoji, mayúsculas) " + str(m["chica"][:2] + m["toque"][:3]))
                sin_desborde(pg, nombre + " ventana disponibilidad"); pg.screenshot(path=CAP + "/disp-modal-%s.png" % nombre)
                # cambiar de idea: tocar otro día y salir pregunta
                pg.locator('.dia-d[data-f="2026-12-14"]').click(); pg.locator(".ventana >> text=Volver").click()
                expect(pg.locator(".velo.aviso-cambios")).to_be_visible(timeout=2000); ok(True, nombre + ": si cambió algo y sale, pregunta")
                pg.locator(".velo.aviso-cambios >> text=Seguir editando").click()
                pg.locator('.dia-d[data-f="2026-12-14"]').click()   # lo quita otra vez
                pg.locator('#dOp [data-op=otro]').click(); pg.fill("#dMd", "09:00"); pg.fill("#dMh", "11:00"); pg.fill("#dMotivo", "Atiendo en otra clínica")
                pg.locator(".ventana >> text=Guardar disponibilidad").click(); pg.wait_for_timeout(900)
                ok(horas("2026-12-13") == ["09:00", "09:30", "10:00", "10:30"], nombre + ": el script abre el domingo 09:00-11:00 → " + str(horas("2026-12-13")))
                ok(pg.locator(".horario-especial").count() == 1 and "09:00-11:00" in pg.inner_text(".horario-especial"), nombre + ": la agenda avisa «Horario especial de este día»")
                ok(pg.locator(".ag-libre").count() == 4, nombre + ": 4 horas libres ese día")
                pg.screenshot(path=CAP + "/disp-agenda-esp-%s.png" % nombre)
                # volver al horario normal
                pg.click("#agNormal"); pg.locator(".ventana >> text=Sí, volver").click(); pg.wait_for_timeout(800)
                ok(horas("2026-12-13") == [] and pg.locator(".horario-especial").count() == 0, nombre + ": «Volver al horario normal» lo deja cerrado otra vez")
                # No atiendo: martes 15 y miércoles 16
                pg.click("#btnDisp"); pg.locator('.dia-d[data-f="2026-12-13"]').click()   # quita el día que se está viendo
                for f in ("2026-12-15", "2026-12-16"): pg.locator('.dia-d[data-f="%s"]' % f).click()
                pg.locator('#dOp [data-op=no]').click(); ok(pg.locator("#dHoras").is_hidden(), nombre + ": «No atiendo» esconde las horas")
                pg.locator(".ventana >> text=Guardar disponibilidad").click(); pg.wait_for_timeout(900)
                ok(horas("2026-12-15") == [] and horas("2026-12-16") == [] and horas("2026-12-17") != [], nombre + ": dos días sin atención y el resto igual")
                # el punto en el calendario y quitar desde la lista
                pg.click("#btnDisp"); pg.wait_for_timeout(700)
                ok(pg.locator(".dia-d.esp").count() >= 2 and pg.locator(".exc-fila").count() >= 2, nombre + ": el calendario marca los días con horario especial y los lista")
                pg.locator(".exc-fila [data-quitar]").first.click(); pg.wait_for_timeout(1000)
                ok(horas("2026-12-15") != [] or horas("2026-12-16") != [], nombre + ": «Quitar» de la lista devuelve ese día a la normalidad")
                ok(not errs, nombre + ": sin errores de JavaScript " + str(errs[:2])); c.close()
    finally:
        sp.kill(); web.kill()
    print("\n%d bien, %d fallos" % (len(N.PASOS), len(N.FALLOS)))
    sys.exit(1 if N.FALLOS else 0)
main()
