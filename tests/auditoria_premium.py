# ODONTOLOGIA 1.5.6 · auditoría premium del panel: cada pantalla × 320/390/1280. Mide desborde, letra < 13, toques < 44, emoji, mayúsculas.
# Uso: python3 tests/auditoria_premium.py      (capturas en /tmp/odonto-capturas/aud-*.png; informe al final)
import json, os, subprocess, sys, time, urllib.request, collections
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import preparar, ir_sec, CAP, RAIZ
from navegador_odontograma import MEDIR
WEB, SIM = 8788, 8798
N.SIM = SIM
def post(d):
    return json.loads(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:%d/?" % SIM, data=json.dumps(d).encode(), method="POST")).read())
PANT = ["inicio", "agenda", "citas", "pacientes", "Servicios", "Especialidades", "Promociones", "Resenas", "config", "usuarios", "papelera", "bitacora", "cuenta"]
def main():
    sp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE); sp.stdout.readline(); time.sleep(.4)
    post({"accion": "instalar", "consultorio": "Consultorio Prueba", "usuario": "dueno", "clave": "claveSegura1"})
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    fallas = collections.Counter(); ejemplos = {}
    def reg(tipo, dato, donde):
        k = (tipo, dato); fallas[k] += 1; ejemplos.setdefault(k, set()).add(donde)
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch()
            for nombre, w, mov in (("mini", 320, True), ("cel", 390, True), ("pc", 1280, False)):
                c = nav.new_context(viewport={"width": w, "height": 860 if mov else 900}, service_workers="block", has_touch=mov, is_mobile=mov); preparar(c)
                pg = c.new_page(); pg.goto("http://127.0.0.1:%d/panel.html" % WEB); expect(pg.locator("#lUsuario")).to_be_visible(timeout=8000)
                pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
                pg.wait_for_selector("#vApp:not(.oculto) #pestanas", state="attached", timeout=10000); pg.wait_for_timeout(500)
                b = pg.locator("#iasynLicAviso button[aria-label=Cerrar]")
                if b.count() and b.first.is_visible(): b.first.click()
                def medir(donde, raiz="body"):
                    m = pg.evaluate(MEDIR, raiz)
                    for e in pg.evaluate("(r)=>[...document.querySelectorAll(r+' input:not([type=hidden])')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&(b.height<43.5||b.width<43.5)}).map(e=>(e.id||e.name||e.className)+'/'+e.type+'/'+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height))", raiz): reg("input", e, "%s/%s" % (nombre, donde))
                    for t in ("chica", "toque", "emoji", "mayus"):
                        for x in m[t]: reg(t, (x if t == "toque" else x.split(":")[0] + ":" + x.split(":")[1]) if t in ("chica", "toque") else x, "%s/%s" % (nombre, donde))
                    d = pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
                    if d[0] > d[1] + 1: reg("desborde", "%d>%d" % (d[0], d[1]), "%s/%s" % (nombre, donde))
                for s in PANT:
                    try:
                        ir_sec(pg, s); pg.wait_for_timeout(700); medir(s, "#sec")
                        pg.screenshot(path=CAP + "/aud-%s-%s.png" % (s, nombre))
                    except Exception as e: print("no se pudo abrir", s, nombre, str(e)[:60])
                # ventanas
                try:
                    ir_sec(pg, "pacientes"); pg.wait_for_timeout(500); pg.click("#btnNuevoP"); pg.wait_for_timeout(400); medir("ventana-ficha", ".ventana"); pg.screenshot(path=CAP + "/aud-ficha-%s.png" % nombre); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
                    ir_sec(pg, "agenda"); pg.wait_for_timeout(500); pg.click("#btnNueva"); pg.wait_for_timeout(500); medir("ventana-cita", ".ventana"); pg.screenshot(path=CAP + "/aud-cita-%s.png" % nombre); pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
                    pg.click("#btnBloqVarias"); pg.wait_for_timeout(400); medir("ventana-bloquear", ".ventana"); pg.keyboard.press("Escape")
                except Exception as e: print("ventanas", nombre, str(e)[:80])
                c.close()
    finally:
        sp.kill(); web.kill()
    print("\n=== INFORME ===")
    for (t, d), n in fallas.most_common(60):
        print("%-8s %3d  %s   [%s]" % (t, n, d, ", ".join(sorted(ejemplos[(t, d)]))[:90]))
    print("total tipos:", len(fallas))
main()
