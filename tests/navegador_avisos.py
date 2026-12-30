# ODONTOLOGIA 1.5.6 · prueba de los dos avisos: «Cargando sus datos…» (lectura lenta) y «Cambios sin guardar» (ventanas).
# Uso: python3 tests/navegador_avisos.py
import json, os, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, preparar, vigilar, ir_sec, CAP, RAIZ, URL_FALSA

WEB, SIM = 8785, 8795
N.SIM = SIM

def post(d):
    req = urllib.request.Request("http://127.0.0.1:%d/?" % SIM, data=json.dumps(d).encode(), method="POST")
    return json.loads(urllib.request.urlopen(req).read())

def entrar(nav, ancho=1280, movil=False, lento=None):
    ctx = nav.new_context(viewport={"width": ancho, "height": 900}, service_workers="block", has_touch=movil, is_mobile=movil)
    preparar(ctx)
    if lento is not None:  # la lectura de «citas» tarda 2,4 s dentro del navegador (como un Google lento)
        ctx.add_init_script("""(function(){var o=window.fetch;window.fetch=function(u,op){var l=window.__lento&&String((op&&op.body)||'').indexOf('"accion":"citas"')>-1;var p=o.apply(this,arguments);return l?new Promise(function(r){setTimeout(function(){r(p)},2400)}):p}})()""")
    pg = ctx.new_page(); errs = []; vigilar(pg, errs)
    pg.goto("http://127.0.0.1:%d/panel.html" % WEB); expect(pg.locator("#lUsuario")).to_be_visible(timeout=8000)
    pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
    pg.wait_for_selector("#vApp:not(.oculto) #pestanas", state="attached", timeout=10000); pg.wait_for_timeout(500)
    c = pg.locator("#iasynLicAviso button[aria-label=Cerrar]")
    if c.count() and c.first.is_visible(): c.first.click()
    return ctx, pg, errs

def main():
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    sp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE); sp.stdout.readline(); time.sleep(0.4)
    post({"accion": "instalar", "consultorio": "Consultorio Avisos", "usuario": "dueno", "clave": "claveSegura1"})
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch()
            # ---------- Cargando ----------
            lento = {"on": False}
            ctx, pg, errs = entrar(nav, lento=lento)
            pg.wait_for_timeout(300)
            ok(pg.locator("#odCgCaja").count() == 0, "cargando: sin lectura lenta no aparece nada")
            pg.evaluate("window.__lento=true"); ir_sec(pg, "citas")
            expect(pg.locator("#odCgCaja")).to_be_visible(timeout=3500)
            ok("Cargando sus datos" in pg.inner_text("#odCgCaja"), "cargando: aparece el aviso cuando la lectura tarda")
            pg.screenshot(path=CAP + "/avisos-cargando-pc.png")
            expect(pg.locator("#odCgCaja")).to_have_count(0, timeout=6000)
            ok(True, "cargando: se quita solo al llegar la respuesta")
            ok(not errs, "cargando: sin errores " + str(errs[:2])); ctx.close()
            # celular
            ctx, pg, errs = entrar(nav, 390, True, lento); pg.evaluate("window.__lento=true"); ir_sec(pg, "citas")
            expect(pg.locator("#odCgCaja")).to_be_visible(timeout=3500); pg.screenshot(path=CAP + "/avisos-cargando-cel.png")
            expect(pg.locator("#odCgCaja")).to_have_count(0, timeout=6000); ctx.close()
            # freno
            ctx = nav.new_context(viewport={"width": 1280, "height": 900}, service_workers="block"); preparar(ctx)
            ctx.add_init_script("try{localStorage.setItem('odonto_sin_aviso_cargando','1')}catch(e){}")
            pg = ctx.new_page(); pg.goto("http://127.0.0.1:%d/panel.html" % WEB); pg.wait_for_timeout(400)
            ok(pg.evaluate("window.__odontoCargando === undefined"), "cargando: con el freno no se instala"); ctx.close()

            # ---------- Cambios sin guardar ----------
            ctx, pg, errs = entrar(nav)
            ir_sec(pg, "pacientes"); expect(pg.locator("#btnNuevoP")).to_be_visible(timeout=8000)
            # 1) abrir y volver sin escribir: no pregunta
            pg.click("#btnNuevoP"); expect(pg.locator(".ventana")).to_contain_text("Nuevo paciente")
            pg.locator(".ventana >> text=Volver").click(); pg.wait_for_timeout(200)
            ok(pg.locator(".velo").count() == 0, "sin escribir: «Volver» cierra sin preguntar")
            # 2) escribir y ✕ → pregunta; seguir editando conserva
            pg.click("#btnNuevoP"); pg.fill("#f_nombre", "Paciente Aviso")
            pg.locator(".v-cab button").last.click()
            expect(pg.locator(".velo.aviso-cambios")).to_be_visible(timeout=3000)
            ok("Cambios sin guardar" in pg.inner_text(".velo.aviso-cambios"), "escribió y toca ✕: pregunta")
            pg.screenshot(path=CAP + "/avisos-cambios-pc.png")
            pg.locator(".velo.aviso-cambios >> text=Seguir editando").click(); pg.wait_for_timeout(200)
            ok(pg.input_value("#f_nombre") == "Paciente Aviso", "«Seguir editando» conserva lo escrito")
            # 3) Esc pregunta; Esc en el aviso lo cierra y vuelve a preguntar después
            pg.keyboard.press("Escape"); expect(pg.locator(".velo.aviso-cambios")).to_be_visible(timeout=2000)
            pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
            ok(pg.locator(".velo.aviso-cambios").count() == 0 and pg.locator("#f_nombre").count() == 1, "Esc en el aviso solo cierra el aviso")
            pg.locator(".v-cab button").last.click(); expect(pg.locator(".velo.aviso-cambios")).to_be_visible(timeout=2000)
            # 4) Salir sin guardar cierra todo
            pg.locator(".velo.aviso-cambios >> text=Salir sin guardar").click(); pg.wait_for_timeout(250)
            ok(pg.locator(".velo").count() == 0, "«Salir sin guardar» cierra la ventana")
            # 5) guardar no pregunta
            pg.click("#btnNuevoP"); pg.fill("#f_nombre", "Paciente Guardada"); pg.fill("#f_celular", "0991112233")
            pg.locator(".ventana >> text=Guardar ficha").click(); pg.wait_for_timeout(900)
            ok(pg.locator(".velo.aviso-cambios").count() == 0 and pg.locator(".velo").count() == 0, "«Guardar ficha» cierra sin preguntar")
            # 6) odontograma: abrir y cancelar sin marcar no pregunta; marcar y cancelar sí; guardar no
            ir_sec(pg, "pacientes"); expect(pg.locator("#btnNuevoP")).to_be_visible(timeout=8000); pg.click("#btnNuevoP"); pg.fill("#f_nombre", "Ana Aviso"); pg.fill("#f_celular", "0991234567"); pg.locator(".ventana >> text=Guardar ficha").click()
            expect(pg.locator("#sec h2")).to_contain_text("Ana Aviso", timeout=8000)
            pg.locator('.dte[data-d="16"]').click(); expect(pg.locator(".ventana h3")).to_contain_text("Diente 16")
            pg.locator(".ventana >> text=Cancelar").click(); pg.wait_for_timeout(200)
            ok(pg.locator(".velo").count() == 0, "diente sin marcar: «Cancelar» cierra sin preguntar")
            pg.locator('.dte[data-d="16"]').click(); pg.locator('.ventana [data-cara="O"]').click(); pg.locator('.ventana [data-h="caries"]').click()
            pg.locator(".ventana >> text=Cancelar").click(); expect(pg.locator(".velo.aviso-cambios")).to_be_visible(timeout=2000)
            ok(True, "diente marcado: «Cancelar» pregunta"); pg.screenshot(path=CAP + "/avisos-cambios-diente.png")
            pg.locator(".velo.aviso-cambios >> text=Seguir editando").click(); pg.wait_for_timeout(150)
            pg.locator(".ventana >> text=Guardar diente").click(); expect(pg.locator(".velo")).to_have_count(0, timeout=8000)
            ok(pg.locator(".velo.aviso-cambios").count() == 0, "diente: «Guardar diente» cierra sin preguntar")
            ok(not errs, "sin errores de JavaScript " + str(errs[:2])); ctx.close()
            # 7) freno
            ctx = nav.new_context(viewport={"width": 1280, "height": 900}, service_workers="block"); preparar(ctx)
            ctx.add_init_script("try{localStorage.setItem('odonto_sin_aviso_cambio','1')}catch(e){}")
            pg = ctx.new_page(); pg.goto("http://127.0.0.1:%d/panel.html" % WEB); expect(pg.locator("#lUsuario")).to_be_visible(timeout=8000)
            pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
            pg.wait_for_selector("#vApp:not(.oculto) #pestanas", state="attached", timeout=10000)
            c = pg.locator("#iasynLicAviso button[aria-label=Cerrar]")
            if c.count() and c.first.is_visible(): c.first.click()
            ir_sec(pg, "pacientes"); pg.click("#btnNuevoP"); pg.fill("#f_nombre", "X"); pg.locator(".v-cab button").last.click(); pg.wait_for_timeout(250)
            ok(pg.locator(".velo").count() == 0, "freno odonto_sin_aviso_cambio=1: cierra sin preguntar"); ctx.close()
    finally:
        web.kill(); sp.kill()
    print("\n%d bien, %d fallos" % (len(N.PASOS), len(N.FALLOS)))
    sys.exit(1 if N.FALLOS else 0)

main()
