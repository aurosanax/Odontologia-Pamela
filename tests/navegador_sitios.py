# ODONTOLOGIA 1.6.5 · un solo sitio, cada consultorio aparte (datos inventados).
# Uso: python3 tests/navegador_sitios.py
import os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, sin_desborde, RAIZ
WEB = 8794
IDS = {"a": "AKfycbCLIENTE_A_consultorio_1234567890", "b": "AKfycbCLIENTE_B_consultorio_1234567890", "c": "AKfycbCLIENTE_C_consultorio_1234567890"}
def config(clinicas):
    s = open(os.path.join(RAIZ, "js/config.js"), encoding="utf8").read()
    lin = "\n".join('"%s.iasyndigital.fyi": "https://script.google.com/macros/s/%s/exec",' % (k, v) for k, v in clinicas.items())
    return re.sub(r"(/\* INICIO CLINICAS \*/).*?(\} /\* FIN CLINICAS \*/)", lambda m: m.group(1) + "\n" + lin + "\n" + m.group(2), s, flags=re.S)
def contexto(nav, w, h, llamadas, mov):
    c = nav.new_context(viewport={"width": w, "height": h}, service_workers="block", is_mobile=mov, has_touch=mov)
    def script(route):
        llamadas.append(route.request.url.split("?")[0]); route.fulfill(status=200, content_type="application/json", body='{"ok":true,"instalado":false}')
    c.route("https://script.google.com/**", script)
    c.route("**/js/config.js*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=config(IDS)))
    c.route("https://www.google.com/**", lambda r: r.fulfill(status=200, content_type="text/html", body="<html></html>"))
    c.route("https://drive.google.com/**", lambda r: r.fulfill(status=200, content_type="image/webp", body=open(os.path.join(RAIZ, "img/general-640.webp"), "rb").read()))
    return c
def main():
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch(args=["--host-resolver-rules=MAP *.iasyndigital.fyi 127.0.0.1, MAP desconocido.com 127.0.0.1, MAP otro.github.io 127.0.0.1"])
            for nombre, w, h, mov in (("320", 320, 640, True), ("390", 390, 844, True), ("1280", 1280, 900, False)):
                print(nombre)
                # 1) cada cliente usa solo su script, aunque el enlace diga otra cosa
                for k, id_ in IDS.items():
                    for pagina, q in (("index.html", ""), ("panel.html", ""), ("cita.html", ""), ("index.html", "?x=" + IDS["a" if k != "a" else "b"]), ("panel.html", "?c=pamela")):
                        ll = []; c = contexto(nav, w, h, ll, mov); pg = c.new_page()
                        pg.goto("http://%s.iasyndigital.fyi:%d/%s%s" % (k, WEB, pagina, q)); pg.wait_for_timeout(900)
                        TIENDA = "AKfycbyUnx0LfnjCrKE5ZJH"  # la tienda (licencia) no es un consultorio
                        otros = [x for x in ll if id_ not in x and TIENDA not in x]
                        ok(len(ll) > 0 and not otros, "%s: %s.iasyndigital.fyi/%s%s usa solo su script (%d llamadas, %d ajenas)" % (nombre, k, pagina, q, len(ll), len(otros)))
                        c.close()
                # 2) sitio desconocido: aviso y ninguna llamada a ningún script
                for host, pagina, q in (("desconocido.com", "index.html", ""), ("desconocido.com", "panel.html", "?x=" + IDS["a"]), ("otro.github.io", "cita.html", "?c=pamela"), ("zeta.iasyndigital.fyi", "panel.html", "")):
                    ll = []; c = contexto(nav, w, h, ll, mov); pg = c.new_page()
                    pg.goto("http://%s:%d/%s%s" % (host, WEB, pagina, q), wait_until="commit"); pg.wait_for_timeout(1500)
                    txt = pg.inner_text("body")
                    ok("todavía no está activada" in txt and len(ll) == 0, "%s: %s/%s%s bloqueado, sin llamadas (%d)" % (nombre, host, pagina, q, len(ll)))
                    ok("Panel del consultorio" not in txt and "Sonrisas" not in txt, "%s: %s no muestra ningún consultorio" % (nombre, host))
                    sin_desborde(pg, "%s %s" % (nombre, host))
                    tam = pg.evaluate("Math.min.apply(null,[].slice.call(document.querySelectorAll('p')).map(function(e){return parseFloat(getComputedStyle(e).fontSize)}))")
                    ok(tam >= 13, "%s: letra del aviso %s ≥ 13" % (nombre, tam))
                    if host == "desconocido.com" and pagina == "index.html": pg.screenshot(path="/tmp/odonto-capturas/Sitio-bloqueado-1.6.5-%s.png" % nombre)
                    c.close()
            nav.close()
    finally:
        web.terminate()
    print("\nNAVEGADOR SITIOS: %d correctas, %d fallas" % (len(N.PASOS), len(N.FALLOS)))
    for f in N.FALLOS: print("  FALLA: " + f)
    sys.exit(1 if N.FALLOS else 0)
if __name__ == "__main__": main()
