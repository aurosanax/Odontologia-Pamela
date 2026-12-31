# ODONTOLOGIA 1.6.6 · instalador: cada cliente recibe SU dirección (nunca ?x ni ?c). Datos inventados.
# Uso: SIM_AHORA=2026-12-07T08:00:00-05:00 python3 tests/navegador_instalador.py
import json, os, re, subprocess, sys, time, urllib.request
os.environ.setdefault("SIM_AHORA", "2026-12-07T08:00:00-05:00")
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, preparar, vigilar, sin_desborde, RAIZ, URL_FALSA
WEB, SIM = 8795, 8805
N.SIM = SIM
TIENDA = "https://script.google.com/macros/s/AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg/exec"
def tienda(route):
    d = json.loads(route.request.post_data or "{}")
    body = {"ok": True, "producto_tipo": "odontologia", "producto": "Odontología (consultorio)", "cliente": "Cliente Prueba", "vence": "2027-12-06", "color": "verde", "estado": "vigente"} if d.get("accion") == "validarLicencia" else {"ok": True}
    route.fulfill(status=200, content_type="application/json", body=json.dumps(body))
def abrir(c, copia=False, activado=False):
    pg = c.new_page(); errs = []; vigilar(pg, errs)
    c.route(TIENDA + "*", tienda)
    if not copia:  # 1.6.7: ya hay clientes activados
        def cfg2(r):
            s = open(os.path.join(RAIZ, "js/config.js"), encoding="utf8").read()
            lin = '"ocupado.iasyndigital.fyi": "https://script.google.com/macros/s/AKfycbOTRO_cliente_1234567890abc/exec", "ocupado2.iasyndigital.fyi": "https://script.google.com/macros/s/AKfycbOTRO_cliente2_1234567890abc/exec", "ocupado.com": "ocupado.iasyndigital.fyi",' + (('"midental.iasyndigital.fyi": "%s",' % URL_FALSA) if activado else "")
            r.fulfill(status=200, content_type="application/javascript", body=s.replace("/* INICIO CLINICAS */", "/* INICIO CLINICAS */" + lin, 1))
        c.route("**/js/config.js*", cfg2)
    if copia:  # copia de un solo consultorio: listas vacías
        def cfg(r):
            s = open(os.path.join(RAIZ, "js/config.js"), encoding="utf8").read()
            s = re.sub(r'URL_SCRIPT: "[^"]*"', 'URL_SCRIPT: "%s"' % URL_FALSA, s)
            s = re.sub(r"SITIOS_PRINCIPALES:\s*\[[^\]]*\]", "SITIOS_PRINCIPALES: []", s)
            r.fulfill(status=200, content_type="application/javascript", body=s)
        c.route("**/js/config.js*", cfg)
    pg.goto("http://127.0.0.1:%d/instalar.html?lic=IAS-261206-ODONT" % WEB)
    expect(pg.locator("#mLic")).to_contain_text("Licencia válida", timeout=8000)
    pg.fill("#iUrl", URL_FALSA); expect(pg.locator("#mUrl")).to_contain_text("Conectada", timeout=8000)
    return pg, errs
def llenar(pg, nombre, codigo, dominio=""):
    pg.fill("#iConsultorio", nombre); pg.fill("#iCodigo", codigo); pg.locator("#iCodigo").blur()
    pg.fill("#iDominio", dominio); pg.locator("#iDominio").blur()
    pg.fill("#iProfesional", "Dra. Ficticia"); pg.fill("#iUsuario", "dueno"); pg.fill("#iNombre", "Dueño Prueba")
    pg.fill("#iClave", "claveSegura1"); pg.fill("#iClave2", "claveSegura1"); pg.locator("#iClave2").blur()
def main():
    sp = None
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch()
            for nombre, w, h, mov, copia in (("320", 320, 700, True, False), ("390", 390, 844, True, False), ("1280", 1280, 900, False, False), ("390-copia", 390, 844, True, True)):
                print(nombre)
                if sp: sp.terminate(); time.sleep(.6)
                sp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE); sp.stdout.readline(); time.sleep(.4)
                c = nav.new_context(viewport={"width": w, "height": h}, service_workers="block", is_mobile=mov, has_touch=mov, permissions=["clipboard-read", "clipboard-write"]); preparar(c)
                pg, errs = abrir(c, copia)
                if not copia:
                    # nombres no permitidos
                    llenar(pg, "Odontología Perez", "odontologia"); ok(pg.is_disabled("#btnInstalar") and "reservado" in pg.inner_text("#mCodigo"), nombre + ": nombre reservado bloquea el botón")
                    llenar(pg, "Odontología Perez", "perezprueba", "perez.github.io"); ok(pg.is_disabled("#btnInstalar") and "dominio válido" in pg.inner_text("#mDominio"), nombre + ": dominio github.io rechazado")
                    llenar(pg, "Odontología Perez", "perezprueba", "otro.iasyndigital.fyi"); ok(pg.is_disabled("#btnInstalar"), nombre + ": dominio de IASYN escrito como propio rechazado")
                    llenar(pg, "Odontología Perez", "ocupado"); ok(pg.is_disabled("#btnInstalar") and "otro consultorio" in pg.inner_text("#mCodigo") and "ocupado3" in pg.inner_text("#mCodigo"), nombre + ": dirección de otro cliente rechazada y propone una libre (%s)" % pg.inner_text("#mCodigo"))
                    sin_desborde(pg, nombre + " aviso de ocupada")
                    v = pg.evaluate("(function(){var m=document.getElementById('mCodigo'),s=getComputedStyle(m),r=m.getBoundingClientRect(),i=document.getElementById('iCodigo').getBoundingClientRect();return [s.opacity,s.position,r.top>=i.bottom-1&&r.top-i.bottom<20,parseFloat(s.fontSize)]})()")
                    ok(v[0] == "1" and v[1] == "static" and v[2] and v[3] >= 13, nombre + ": el aviso se VE debajo de su casilla, letra 13 o más %s" % v)
                    pg.screenshot(path="/tmp/odonto-capturas/Ocupado-1.6.7-%s.png" % nombre, full_page=True)
                    llenar(pg, "Odontología Perez", "perezprueba", "www.ocupado.com"); ok(pg.is_disabled("#btnInstalar") and "otro consultorio" in pg.inner_text("#mDominio"), nombre + ": dominio propio de otro cliente rechazado")
                    llenar(pg, "Odontología Perez", "Dr-Pérez", ""); ok(pg.input_value("#iCodigo") == "dr-perez" and "dr-perez.iasyndigital.fyi" in pg.inner_text("#mCodigo"), nombre + ": acepta guion y quita tildes")
                    llenar(pg, "Odontología Perez", "perezprueba", ""); ok(not pg.is_disabled("#btnInstalar") and "perezprueba.iasyndigital.fyi" in pg.inner_text("#mCodigo"), nombre + ": nombre válido muestra su sitio")
                    llenar(pg, "Odontología Perez", "perezprueba", "https://www.OdontologiaPerez.com/"); ok("odontologiaperez.com" in pg.inner_text("#mDominio"), nombre + ": dominio propio limpio (sin https, www ni barras)")
                else:
                    llenar(pg, "Odontología Copia", "copiaprueba")
                sin_desborde(pg, nombre + " formulario")
                pg.click("#btnInstalar"); expect(pg.locator(".velo")).to_contain_text("¿Instalar", timeout=4000); pg.click(".velo >> text=Sí, instalar")
                expect(pg.locator("#listo")).to_be_visible(timeout=25000)
                enl = [a.get_attribute("href") for a in pg.locator("#qrs .ins-qr a").all()]
                if not copia:
                    ok(len(enl) == 4 and all(e.startswith("https://odontologiaperez.com/") and "?" not in e for e in enl), nombre + ": 4 enlaces limpios del dominio propio (%s)" % (enl[0] if enl else ""))
                    ok(pg.is_visible("#activar") and "odontologiaperez.com" in pg.inner_text("#aSitio") and "CNAME" in pg.inner_text("#mListo"), nombre + ": pide activar la dirección y apuntar el DNS")
                    pg.click("#btnActivar"); pg.wait_for_timeout(300)
                    cp = pg.evaluate("navigator.clipboard.readText()")
                    ok("Sitio: odontologiaperez.com" in cp and "Script: " in cp and "IAS-" not in cp and "claveSegura1" not in cp, nombre + ": datos copiados con el sitio y el script, sin licencia ni clave")
                    wa = pg.get_attribute("#btnWa", "href"); ok("odontologiaperez.com" in wa and "x%3D" not in wa and "IAS-" not in wa, nombre + ": WhatsApp con enlaces limpios")
                else:
                    ok(len(enl) == 4 and all(e.startswith("http://127.0.0.1:%d/" % WEB) and "?" not in e for e in enl), nombre + ": en una copia de un consultorio los enlaces son de su propio sitio, limpios")
                    ok(pg.is_hidden("#activar"), nombre + ": la copia no pide activar nada")
                sin_desborde(pg, nombre + " listo")
                pg.screenshot(path="/tmp/odonto-capturas/Instalador-1.6.6-%s.png" % nombre, full_page=True)
                if not copia:  # ya instalado: sin activar = datos y NINGÚN enlace; activado = los suyos
                    for act in (False, True):
                        c2 = nav.new_context(viewport={"width": w, "height": h}, service_workers="block"); preparar(c2); pz = None
                        def cfgz(r, _q=None, act=act):
                            s = open(os.path.join(RAIZ, "js/config.js"), encoding="utf8").read()
                            lin = '"odontologiaperez.iasyndigital.fyi": "https://script.google.com/macros/s/AKfycbOTRO_cliente_1234567890abc/exec",' + (('"midental.iasyndigital.fyi": "%s",' % URL_FALSA) if act else "")
                            r.fulfill(status=200, content_type="application/javascript", body=s.replace("/* INICIO CLINICAS */", "/* INICIO CLINICAS */" + lin, 1))
                        c2.route("**/js/config.js*", cfgz); c2.route(TIENDA + "*", tienda); pz = c2.new_page()
                        pz.goto("http://127.0.0.1:%d/instalar.html" % WEB); pz.fill("#iUrl", URL_FALSA); expect(pz.locator("#yaInstalado")).to_be_visible(timeout=8000)
                        hs = [a.get_attribute("href") for a in pz.locator("#yaInstalado a").all()]; tx = pz.inner_text("#yaInstalado")
                        if act: ok(len(hs) == 4 and all(x.startswith("https://midental.iasyndigital.fyi/") for x in hs), nombre + ": ya instalado y activado → solo sus enlaces")
                        else: ok(not hs and "no está activada" in tx and "odontologiaperez2.iasyndigital.fyi" in tx, nombre + ": ya instalado sin activar → ningún enlace ajeno, dirección libre propuesta")
                        sin_desborde(pz, nombre + " ya instalado"); c2.close()
                ok(not [e for e in errs if "qrserver" not in e and "ERR_TUNNEL" not in e], nombre + ": sin errores de consola %s" % [e for e in errs if "qrserver" not in e and "ERR_TUNNEL" not in e][:2])
                c.close()
            nav.close()
    finally:
        if sp: sp.terminate()
        web.terminate()
    print("\nNAVEGADOR INSTALADOR: %d correctas, %d fallas" % (len(N.PASOS), len(N.FALLOS)))
    for f in N.FALLOS: print("  FALLA: " + f)
    sys.exit(1 if N.FALLOS else 0)
if __name__ == "__main__": main()
