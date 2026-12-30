# ODONTOLOGIA 1.5.1 · prueba del instalador: consultorio YA instalado + licencia válida → une la licencia SIN instalar ni tocar la hoja.
# Uso: python3 tests/navegador_unir_licencia.py   (usa el script REAL simulado y una tienda falsa)
import json, os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, preparar, RAIZ, URL_FALSA, TIENDA, sim

WEB, SIM = 8783, 8792
N.SIM = SIM
TABLAS = ["Configuracion", "Servicios", "Especialidades", "Promociones", "Resenas", "Citas", "Usuarios", "Papelera", "Bloqueos", "Excepciones", "Fichas", "Odontograma", "Bitacora"]

def post(d):
    req = urllib.request.Request("http://127.0.0.1:%d/?" % SIM, data=json.dumps(d).encode(), method="POST")
    return json.loads(urllib.request.urlopen(req).read())

def foto():  # estado completo de la hoja simulada
    return json.dumps({t: sim("/_tabla?n=" + t) for t in TABLAS}, sort_keys=True)

def escenario(nav, base, nombre, valid, amarrar_resp, abrir, esperado, mov=False):
    ctx = nav.new_context(viewport={"width": 390 if mov else 1280, "height": 800}, service_workers="block")
    preparar(ctx); tienda = []
    def t(route):
        d = json.loads(route.request.post_data or "{}"); tienda.append(d)
        body = valid if d.get("accion") == "validarLicencia" else amarrar_resp
        if body == "caida": return route.abort()
        route.fulfill(status=200, content_type="application/json", body=json.dumps(body))
    ctx.route(TIENDA + "*", t)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    antes = foto()
    abrir(pg, base)
    pg.wait_for_timeout(1500)
    return ctx, pg, tienda, antes, errs

LIC_OK = {"ok": True, "producto_tipo": "odontologia", "producto": "Odontología (consultorio)", "cliente": "Pamela Prueba", "vence": "2027-12-06", "color": "verde", "estado": "vigente"}

def main():
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    simp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE)
    simp.stdout.readline(); time.sleep(0.5)
    base = "http://127.0.0.1:%d/" % WEB
    try:
        ok(post({"accion": "instalar", "consultorio": "Consultorio Original Prueba", "usuario": "dueno", "clave": "claveSegura1"}).get("ok"), "hoja simulada ya instalada (como el original)")
        with sync_playwright() as p:
            nav = p.chromium.launch()
            for etiqueta, mov in [("pc", False), ("cel", True)]:
                # 1) licencia primero, luego la dirección
                def a1(pg, b): pg.goto(b + "instalar.html?lic=IAS-261206-ORIG1"); expect(pg.locator("#mLic")).to_contain_text("Licencia válida", timeout=8000); pg.fill("#iUrl", URL_FALSA)
                ctx, pg, tienda, antes, errs = escenario(nav, base, "1", LIC_OK, {"ok": True}, a1, None, mov)
                expect(pg.locator("#mUnir")).to_contain_text("vinculada", timeout=8000)
                am = [d for d in tienda if d.get("accion") == "amarrarLicencia"]
                ok(len(am) == 1 and am[0]["codigo"] == "IAS-261206-ORIG1" and am[0]["url_exec"] == URL_FALSA and am[0]["version"], etiqueta + ": une la licencia a la /exec con su versión (1 sola vez)")
                ok(foto() == antes, etiqueta + ": la hoja NO cambió (ni usuarios, ni pestañas, ni bitácora, ni datos)")
                ok(pg.is_hidden("#formInstalar") and pg.is_visible("#yaInstalado"), etiqueta + ": no muestra el formulario de instalar")
                ok("No se cambió nada de la hoja" in pg.inner_text("#mUnir"), etiqueta + ": mensaje claro")
                pg.screenshot(path=N.CAP + "/unir-%s.png" % etiqueta, full_page=True)
                pg.fill("#iLic", "IAS-261206-ORIG1"); pg.wait_for_timeout(1200)
                ok(len([d for d in tienda if d.get("accion") == "amarrarLicencia"]) == 1, etiqueta + ": no la une dos veces")
                ok(not errs, etiqueta + ": sin errores de JavaScript " + str(errs[:2])); ctx.close()
            # 2) dirección primero, licencia después
            def a2(pg, b): pg.goto(b + "instalar.html"); pg.fill("#iUrl", URL_FALSA); expect(pg.locator("#mUnir")).to_contain_text("escribe un código", timeout=8000); pg.fill("#iLic", "IAS-261206-ORIG2")
            ctx, pg, tienda, antes, errs = escenario(nav, base, "2", LIC_OK, {"ok": True}, a2, None)
            expect(pg.locator("#mUnir")).to_contain_text("vinculada", timeout=8000)
            ok(len([d for d in tienda if d.get("accion") == "amarrarLicencia"]) == 1 and foto() == antes, "dirección primero y licencia después: también une, hoja intacta")
            ctx.close()
            # 3) licencia ya unida a otro consultorio → no la une
            def a3(pg, b): pg.goto(b + "instalar.html?lic=IAS-261206-OTRA1"); pg.wait_for_timeout(800); pg.fill("#iUrl", URL_FALSA)
            ctx, pg, tienda, antes, errs = escenario(nav, base, "3", dict(LIC_OK, instalada=True), {"ok": True}, a3, None)
            ok(not [d for d in tienda if d.get("accion") == "amarrarLicencia"] and "otro consultorio" in pg.inner_text("#mLic"), "licencia ya instalada en otro consultorio: no se une y se avisa")
            ctx.close()
            # 4) licencia de otro producto
            def a4(pg, b): pg.goto(b + "instalar.html?lic=IAS-261206-PEDID"); pg.wait_for_timeout(800); pg.fill("#iUrl", URL_FALSA)
            ctx, pg, tienda, antes, errs = escenario(nav, base, "4", dict(LIC_OK, producto_tipo="pedidos", producto="MiPedido"), {"ok": True}, a4, None)
            ok(not [d for d in tienda if d.get("accion") == "amarrarLicencia"], "licencia de otro producto: no se une")
            ctx.close()
            # 5) la tienda rechaza al unir (ya amarrada a otra /exec)
            def a5(pg, b): pg.goto(b + "instalar.html?lic=IAS-261206-ORIG5"); expect(pg.locator("#mLic")).to_contain_text("Licencia válida", timeout=8000); pg.fill("#iUrl", URL_FALSA)
            ctx, pg, tienda, antes, errs = escenario(nav, base, "5", LIC_OK, {"ok": False, "mensaje": "Esta licencia ya está instalada"}, a5, None)
            ok("Liberar instalación" in pg.inner_text("#mUnir") and foto() == antes, "la tienda rechaza: mensaje claro y hoja intacta")
            ctx.close()
            # 6) la tienda no responde al unir
            def a6(pg, b): pg.goto(b + "instalar.html?lic=IAS-261206-ORIG6"); expect(pg.locator("#mLic")).to_contain_text("Licencia válida", timeout=8000); pg.fill("#iUrl", URL_FALSA)
            ctx, pg, tienda, antes, errs = escenario(nav, base, "6", LIC_OK, "caida", a6, None)
            ok("no respondió" in pg.inner_text("#mUnir") and foto() == antes, "la tienda no responde al unir: avisa y la hoja queda intacta")
            ctx.close()
            nav.close()
    finally:
        web.terminate(); simp.terminate()
    print("\n%d bien, %d fallos" % (len(N.PASOS), len(N.FALLOS)))
    for f in N.FALLOS: print("  ✗", f)
    sys.exit(1 if N.FALLOS else 0)

if __name__ == "__main__":
    main()
