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

def main():
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    simp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE)
    simp.stdout.readline(); time.sleep(0.5)
    base = "http://127.0.0.1:%d/" % WEB
    try:
        ok(post({"accion": "instalar", "consultorio": "Consultorio Prueba", "usuario": "dueno", "clave": "claveSegura1"}).get("ok"), "se instaló la hoja de prueba")
        with sync_playwright() as p:
            nav = p.chromium.launch()
            for nombre, ancho, alto, movil in [("cel", 390, 844, True), ("pc", 1366, 800, False)]:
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
                pg.fill("#f_nombre", "Ana Torres Prueba"); cel = "0991234567" if movil else "0997654321"; pg.fill("#f_celular", cel); pg.fill("#f_cedula", "0912345678")
                pg.fill("#f_nacimiento", "1992-03-14"); pg.fill("#f_alergias", "penicilina")
                pg.locator(".ventana >> text=Guardar ficha").click()
                expect(pg.locator("#sec h2")).to_contain_text("Ana Torres Prueba", timeout=8000)
                ok(pg.locator(".odo-alerta").inner_text().find("penicilina") >= 0, nombre + ": la alergia se ve arriba")
                ok(pg.locator(".dte").count() in (16, 32), nombre + ": dientes dibujados (%d)" % pg.locator(".dte").count())
                vis = pg.locator(".dte:visible").count()
                ok(vis == (32 if not movil else 16), nombre + ": dientes visibles (%d)" % vis)
                sin_desborde(pg, nombre + " odontograma")
                # marcar el 16: caries oclusal, luego corona en el 46
                pg.locator('.dte[data-d="16"]').click(); expect(pg.locator(".ventana h3")).to_contain_text("Diente 16")
                pg.locator('.ventana [data-cara="O"]').click()
                pg.locator('.ventana [data-h="caries"]').click()
                pg.locator('.ventana [data-cara="M"]').click(); pg.locator('.ventana [data-h="obturacion"]').click()
                pg.screenshot(path=CAP + "/odo-%s-diente.png" % nombre)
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
