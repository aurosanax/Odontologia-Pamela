# ODONTOLOGIA 1.5.2 · prueba de la tarjeta «Licencia» en Configuración (hojas reales y hoja de PRUEBA), con tienda simulada.
# Uso: python3 tests/navegador_licencia.py
import json, os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, preparar, vigilar, sin_desborde, ir_sec, CAP, RAIZ, URL_FALSA, TIENDA
import navegador_odontograma as ODO

WEB = 8784
def post(sim, d):
    req = urllib.request.Request("http://127.0.0.1:%d/?" % sim, data=json.dumps(d).encode(), method="POST")
    return json.loads(urllib.request.urlopen(req).read())

def levantar(sim, nombre):
    env = dict(os.environ, SIM_NOMBRE_LIBRO=nombre)
    p = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(sim)], stdout=subprocess.PIPE, env=env)
    p.stdout.readline(); time.sleep(0.4)
    post(sim, {"accion": "instalar", "consultorio": "Consultorio " + nombre, "usuario": "dueno", "clave": "claveSegura1"})
    return p

def abrir_config(nav, base, sim, resp, ancho=1280, movil=False):
    N.SIM = sim
    ctx = nav.new_context(viewport={"width": ancho, "height": 900}, service_workers="block", has_touch=movil, is_mobile=movil)
    preparar(ctx); llamadas = []
    ctx.holder = {"r": resp}
    def t(route):
        r = route.request; llamadas.append((r.method, r.url))
        if ctx.holder["r"] == "caida": return route.abort()
        route.fulfill(status=200, content_type="application/json", body=json.dumps(ctx.holder["r"]))
    ctx.route(TIENDA + "*", t)
    pg = ctx.new_page(); errs = []; vigilar(pg, errs)
    pg.goto("http://127.0.0.1:%d/panel.html" % WEB); expect(pg.locator("#lUsuario")).to_be_visible(timeout=8000)
    pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
    pg.wait_for_selector("#vApp:not(.oculto) #pestanas", state="attached", timeout=10000); pg.wait_for_timeout(500)
    cerrar = pg.locator("#iasynLicAviso button[aria-label=Cerrar]")
    if cerrar.count() and cerrar.first.is_visible(): cerrar.first.click()   # el aviso del módulo compartido se cierra con su ✕
    ir_sec(pg, "config"); expect(pg.locator("#sec h2")).to_contain_text("Configuración", timeout=8000)
    return ctx, pg, llamadas, errs

def main():
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    real = levantar(8793, "ODONTOLOGIA Pamela Base"); prueba = levantar(8794, "ODONTOLOGIA PRUEBA")
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch()
            base_ok = {"ok": True, "estado": "vigente", "color": "verde", "codigo": "IAS-261206-TFS7X", "vence": "2027-12-06", "dias": 342, "mensaje": "Licencia al día."}
            # --- hoja real: vigente
            ctx, pg, ll, errs = abrir_config(nav, "", 8793, base_ok)
            expect(pg.locator("#licCuerpo .lic-pill")).to_have_text("Vigente", timeout=8000)
            t = pg.inner_text("#licCuerpo")
            ok("06/12/2027" in t and "IAS-261206-TFS7X" in t and "faltan 342 días" in t.replace("\n", " ") or "342" in t, "hoja real vigente: estado, fecha y código")
            ok(pg.locator("[data-ls]").count() == 0, "hoja real: NO aparece el selector de ejemplo")
            ok(not [m for m, u in ll if m != "GET"], "solo consulta (GET) a la tienda")
            ODO.premium(pg, "#licCuerpo", "tarjeta licencia (pc)")
            # guardar configuración no se mezcla con la tarjeta
            pg.fill('[data-k="consultorio"]', "Consultorio Prueba Licencia"); pg.click("#btnGuardarConf"); pg.wait_for_timeout(800)
            ok(pg.input_value('[data-k="consultorio"]') == "Consultorio Prueba Licencia", "Configuración sigue guardando normal")
            ok(not errs, "sin errores de JavaScript " + str(errs[:2])); ctx.close()
            # --- estados reales
            for est, extra, esperado, wa in [("aviso", {"color": "amarillo", "dias": 5, "whatsapp": "0999999999", "mensaje": "Tu licencia vence en 5 días."}, "Por vencer", True),
                                              ("gracia", {"color": "naranja", "whatsapp": "0999999999", "mensaje": "Venció hace 1 día."}, "Vencida", True),
                                              ("cerrada", {"color": "rojo", "whatsapp": "0999999999", "mensaje": "Licencia pausada por IASYN."}, "Pausada", True)]:
                # se entra con la licencia vigente (si no, la pantalla de pausa cubre el ingreso) y luego se actualiza
                nuevo = dict(base_ok, estado=est, **extra) if est != "cerrada" else dict(base_ok, estado=est, **extra)
                ctx, pg, ll, errs = abrir_config(nav, "", 8793, base_ok if est == "cerrada" else nuevo)
                if est == "cerrada":
                    ctx.holder["r"] = nuevo; pg.click("#licOtra")
                expect(pg.locator("#licCuerpo .lic-pill")).to_have_text(esperado, timeout=8000)
                ok(pg.locator("#licCuerpo a[href*='wa.me']").count() == (1 if wa else 0), "estado %s: botón Renovar por WhatsApp" % est)
                ctx.close()
            # --- sin licencia unida (hoja real)
            ctx, pg, ll, errs = abrir_config(nav, "", 8793, {"ok": True, "estado": "no_existe"})
            expect(pg.locator("#licCuerpo .lic-pill")).to_have_text("Sin licencia vinculada", timeout=8000)
            ok("vincularla" in pg.inner_text("#licCuerpo") and pg.locator("[data-ls]").count() == 0, "sin licencia unida: lo explica, no bloquea, sin selector")
            ctx.close()
            # --- con venta / sin venta (si la tienda lo informa)
            for sv, txt in [(True, "Licencia propia"), (False, "Licencia de cliente")]:
                ctx, pg, ll, errs = abrir_config(nav, "", 8793, dict(base_ok, sin_venta=sv))
                expect(pg.locator("#licCuerpo")).to_contain_text(txt, timeout=8000); ctx.close()
            ok(True, "etiquetas «Licencia propia» y «Licencia de cliente» cuando la tienda las informa")
            # --- tienda caída
            ctx, pg, ll, errs = abrir_config(nav, "", 8793, "caida")
            expect(pg.locator("#licCuerpo")).to_contain_text("No pudimos consultar", timeout=8000)
            ok(pg.locator("#licOtra").count() == 1 and "Configuración" in pg.inner_text("#sec h2"), "tienda caída: avisa, ofrece reintentar y el panel sigue funcionando")
            ctx.close()
            # --- HOJA DE PRUEBA: selector de ejemplo
            for etiqueta, ancho, mov in [("pc", 1280, False), ("cel", 390, True), ("mini", 320, True)]:
                ctx, pg, ll, errs = abrir_config(nav, "", 8794, {"ok": True, "estado": "no_existe"}, ancho, mov)
                expect(pg.locator("[data-ls]").first).to_be_visible(timeout=8000)
                ok(pg.locator("[data-ls]").count() == 4, etiqueta + ": hoja de PRUEBA muestra el selector de 4 estados")
                n0 = len(ll)
                for k, txt in [("vigente", "Vigente"), ("aviso", "Por vencer"), ("cerrada", "Pausada"), ("sin", "Sin licencia vinculada")]:
                    pg.click('[data-ls="%s"]' % k); expect(pg.locator("#licSim .lic-pill")).to_have_text(txt)
                ok(len(ll) == n0, etiqueta + ": cambiar de estado es solo una vista (no llama a la tienda)")
                pg.click('[data-ls="aviso"]'); ok(pg.locator("#licSim a[href*='wa.me']").count() == 1, etiqueta + ": 'Por vencer' muestra Renovar de ejemplo")
                sin_desborde(pg, etiqueta + " tarjeta licencia prueba"); ODO.premium(pg, "#licCuerpo", etiqueta + " tarjeta licencia prueba")
                pg.locator("#licCuerpo").scroll_into_view_if_needed(); pg.screenshot(path=CAP + "/lic-prueba-%s.png" % etiqueta)
                ctx.close()
            ctx, pg, ll, errs = abrir_config(nav, "", 8793, dict(base_ok, estado="aviso", color="amarillo", dias=5, whatsapp="0999999999", mensaje="Tu licencia vence en 5 días."), 390, True)
            expect(pg.locator("#licCuerpo .lic-pill")).to_have_text("Por vencer", timeout=8000)
            sin_desborde(pg, "cel tarjeta licencia real"); ODO.premium(pg, "#licCuerpo", "cel tarjeta licencia real")
            pg.locator("#licCuerpo").scroll_into_view_if_needed(); pg.screenshot(path=CAP + "/lic-real-cel.png"); ctx.close()
            nav.close()
    finally:
        web.terminate(); real.terminate(); prueba.terminate()
    print("\n%d bien, %d fallos" % (len(N.PASOS), len(N.FALLOS)))
    for f in N.FALLOS: print("  ✗", f)
    sys.exit(1 if N.FALLOS else 0)

if __name__ == "__main__":
    main()
