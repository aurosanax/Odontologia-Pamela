# 1.6.7 · instalador con hoja usada (script nuevo) y con script anterior que no sabe avisar. Datos inventados.
import json, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright, expect
import navegador as N
from navegador import ok, preparar, sin_desborde, RAIZ, URL_FALSA
from navegador_instalador import tienda, TIENDA, llenar
def main():
    web = subprocess.Popen([sys.executable, "-m", "http.server", "8796", "--bind", "127.0.0.1"], cwd=RAIZ, stdout=-3, stderr=-3); time.sleep(1.2)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            for w, h in ((320, 640), (390, 844), (1280, 900)):
                for caso in ("usada", "vieja", "limpia"):
                    env = []
                    def script(r, _q=None, caso=caso, env=env):
                        if r.request.method == "POST": env.append(r.request.post_data); return r.fulfill(status=200, content_type="application/json", body='{"ok":false,"mensaje":"x"}')
                        e = {"ok": True, "sistema": "ODONTOLOGIA", "version": "1.6.1" if caso == "vieja" else "1.6.2", "instalado": False, "hoja": "Copia", "hojas": [{"nombre": "Citas", "existe": caso != "limpia"}]}
                        if caso != "vieja": e["usada"] = caso == "usada"
                        r.fulfill(status=200, content_type="application/json", body=json.dumps(e))
                    c = b.new_context(viewport={"width": w, "height": h}, service_workers="block"); preparar(c); c.route("https://script.google.com/**", script); c.route(TIENDA + "*", tienda)
                    pg = c.new_page(); pg.goto("http://127.0.0.1:8796/instalar.html?lic=IAS-261206-ODONT"); expect(pg.locator("#mLic")).to_contain_text("Licencia válida", timeout=8000)
                    pg.fill("#iUrl", URL_FALSA); expect(pg.locator("#mUrl")).to_contain_text("otro consultorio" if caso == "usada" else "Conectada", timeout=8000)
                    llenar(pg, "Odontología Pedro", "pedroprueba"); t = "%d %s" % (w, caso)
                    if caso == "usada": ok(pg.is_disabled("#btnInstalar") and "MAESTRA" in pg.inner_text("#mUrl"), t + ": avisa y no deja instalar")
                    else:
                        pg.click("#btnInstalar"); v = pg.locator(".velo"); expect(v).to_contain_text("¿Instalar"); tx = v.inner_text()
                        ok(("ya tiene pestañas" in tx) == (caso == "vieja"), t + ": " + ("pregunta antes" if caso == "vieja" else "no molesta"))
                        sin_desborde(pg, t); v.locator(".btn-g").click(); pg.wait_for_timeout(200)
                        ok(not [x for x in env if '"instalar"' in x], t + ": con «No» no se instala nada")
                    sin_desborde(pg, t + " formulario"); c.close()
            b.close()
    finally: web.terminate()
    print("\nHOJA USADA: %d correctas, %d fallas" % (len(N.PASOS), len(N.FALLOS))); sys.exit(1 if N.FALLOS else 0)
if __name__ == "__main__": main()
