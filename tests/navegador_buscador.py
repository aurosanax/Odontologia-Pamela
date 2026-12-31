# ODONTOLOGIA 1.6.3 · buscador único de pacientes, sugerencias al agendar y cambio de paciente sin cruces.
# Uso: SIM_AHORA=2026-12-07T08:00:00-05:00 python3 tests/navegador_buscador.py
import json, os, subprocess, sys, time, urllib.request
os.environ.setdefault("SIM_AHORA", "2026-12-07T08:00:00-05:00")
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navegador as N
from navegador import ok, preparar, vigilar, ir_sec, sin_desborde, RAIZ
WEB, SIM = 8792, 8802
N.SIM = SIM
def post(d): return json.loads(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:%d/?" % SIM, data=json.dumps(d).encode(), method="POST")).read())
def api(accion, **d):
    t = post({"accion": "login", "usuario": "dueno", "clave": "claveSegura1"})["token"]
    d.update({"accion": accion, "token": t}); return post(d)
def entrar(pg):
    pg.goto("http://127.0.0.1:%d/panel.html" % WEB); expect(pg.locator("#lUsuario")).to_be_visible(timeout=8000)
    pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
    pg.wait_for_selector("#vApp:not(.oculto) #pestanas", state="attached", timeout=10000); pg.wait_for_timeout(500)
    b = pg.locator("#iasynLicAviso button[aria-label=Cerrar]")
    if b.count() and b.first.is_visible(): b.first.click()

def sembrar():
    post({"accion": "instalar", "consultorio": "Consultorio Prueba", "usuario": "dueno", "clave": "claveSegura1"})
    api("guardarFicha", nombre="María José Pérez", celular="0991234567", cedula="0912345678", nacimiento="1990-05-02")
    api("guardarFicha", nombre="José Andrade", celular="0987654321", cedula="0923456789", nacimiento="2018-03-04")
    api("guardarFicha", nombre="Ana Lucía Mora", celular="0961112233", cedula="", nacimiento="1985-01-01")
    for i in range(30): api("guardarFicha", nombre="Prueba Número %02d" % i, celular="09700000%02d" % i, cedula="", nacimiento="")
    api("guardarCita", fecha="2026-12-09", hora="10:00", nombre="Ana Lucía Mora", celular="0961112233", correo="ana@prueba.com", estado="Confirmada")

def main():
    sp = None
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1.2)
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch()
            for nombre, w, mov in (("cel", 390, True), ("pc", 1280, False)):
                print(nombre.upper())
                if sp: sp.terminate(); time.sleep(.6)
                sp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE); sp.stdout.readline(); time.sleep(.4)
                sembrar()
                c = nav.new_context(viewport={"width": w, "height": 860 if mov else 900}, service_workers="block", has_touch=mov, is_mobile=mov); preparar(c)
                pg = c.new_page(); errs = []; vigilar(pg, errs)
                entrar(pg)
                # 1. Inicio: campo «Buscar paciente»
                ok(pg.locator("#btnBuscarP").is_visible(), nombre + ": Inicio tiene «Buscar paciente»")
                pg.click("#btnBuscarP"); pg.wait_for_selector("#bpQ", timeout=5000); pg.wait_for_selector(".pac-fila", timeout=5000)
                ok(pg.locator(".pac-fila").count() == 20, nombre + ": sin escribir muestra recientes, de 20 en 20 (%d)" % pg.locator(".pac-fila").count())
                ok(pg.locator("#bpMas").count() == 1, nombre + ": hay «Ver 20 más»")
                pg.click("#bpMas"); ok(pg.locator(".pac-fila").count() == 33, nombre + ": «Ver 20 más» agrega el resto (%d)" % pg.locator(".pac-fila").count())
                def buscar(t, esperado, texto):
                    pg.fill("#bpQ", t); pg.wait_for_timeout(120)
                    n = pg.locator(".pac-fila").count(); primero = pg.locator(".pac-fila b").first.inner_text() if n else ""
                    ok(n == len(esperado) and (not esperado or primero == esperado[0]), nombre + ": " + texto + " → %s" % [x for x in pg.locator(".pac-fila b").all_inner_texts()][:3])
                buscar("maria jose", ["María José Pérez"], "«maria jose» sin tildes")
                buscar("PEREZ maría", ["María José Pérez"], "palabras en otro orden y mayúsculas")
                buscar("991234567", ["María José Pérez"], "celular sin el 0")
                buscar("593987654321", ["José Andrade"], "celular con 593")
                buscar("0912345678", ["María José Pérez"], "cédula")
                buscar("jose", ["José Andrade", "María José Pérez"], "los que empiezan por lo escrito salen primero")
                buscar("zzzz", [], "nadie coincide")
                ok("Nadie coincide" in pg.inner_text("#bpLista"), nombre + ": mensaje claro cuando nadie coincide")
                buscar("ana lucia", ["Ana Lucía Mora"], "paciente con cita")
                sin_desborde(pg, nombre + " buscador")
                # elegir → acciones
                pg.click(".pac-fila")
                pg.wait_for_selector(".pac-acc", timeout=5000)
                ok(pg.locator(".pac-acc [data-a=odo]").count() == 1 and pg.locator(".pac-acc [data-a=cita]").count() == 1 and pg.locator(".pac-acc [data-a=ver]").count() == 1, nombre + ": al elegir salen Historial, Odontograma y Nueva cita")
                pg.click(".pac-acc [data-a=ver]"); pg.wait_for_selector("text=Historial de Ana Lucía Mora", timeout=5000)
                pg.wait_for_selector(".velo table", timeout=5000); ok("2026-12-09" in pg.inner_text(".velo"), nombre + ": el historial es el de ese paciente")
                pg.click(".velo .v-pie >> text=Cerrar")
                # 2. Pacientes: misma búsqueda mejorada
                ir_sec(pg, "pacientes"); pg.wait_for_selector("#pBuscar", timeout=8000); pg.wait_for_selector("#pLista .paciente", timeout=8000)
                pg.fill("#pBuscar", "andrade"); pg.wait_for_timeout(150)
                ok(pg.locator("#pLista .paciente").count() == 1, nombre + ": Pacientes busca sin tildes")
                pg.fill("#pBuscar", "0923456789"); pg.wait_for_timeout(150)
                ok(pg.locator("#pLista .paciente").count() == 1 and "Andrade" in pg.inner_text("#pLista"), nombre + ": Pacientes busca por cédula")
                pg.fill("#pBuscar", "")
                n_antes = len(api("pacientes")["datos"])
                # 3. Nueva cita con sugerencias: elegir completa nombre y celular, sin duplicar
                pg.click("#btnNueva"); pg.wait_for_selector("#mNombre", timeout=5000)
                pg.fill("#mNombre", "ana lu"); pg.wait_for_selector("#mSug:not(.oculto) .pac-fila", timeout=5000)
                ok("Ana Lucía Mora" in pg.inner_text("#mSug"), nombre + ": al escribir el nombre sugiere pacientes que ya existen")
                pg.click("#mSug .pac-fila")
                ok(pg.input_value("#mNombre") == "Ana Lucía Mora" and pg.input_value("#mCel") == "0961112233", nombre + ": elegir completa nombre y celular")
                ok(pg.locator("#mSug.oculto").count() == 1, nombre + ": la lista de sugerencias se esconde")
                # el correo viaja con SU celular: si cambian el número no se arrastra el correo de Ana
                pg.fill("#mCel", "0955555555"); pg.fill("#mNombre", "Persona Nueva")
                pg.wait_for_selector("#mHoras button", timeout=8000); pg.click("#mHoras button >> nth=0")
                sin_desborde(pg, nombre + " nueva cita con sugerencias")
                pg.click(".velo .v-pie >> text=Guardar cita"); pg.wait_for_timeout(1500)
                cs = [x for x in api("citas", desde="2026-12-01", hasta="2027-01-31")["datos"] if x["celular"].endswith("955555555")]
                ok(len(cs) == 1 and cs[0]["correo"] == "", nombre + ": la cita de otro número NO lleva el correo de Ana (%s)" % [x["correo"] for x in cs])
                pg.evaluate("document.querySelectorAll('.velo').forEach(function (v) { v.remove(); })")
                # cita para Ana elegida de la lista: lleva su correo y no crea un paciente duplicado
                pg.click("#btnNueva"); pg.wait_for_selector("#mNombre", timeout=5000)
                pg.fill("#mCel", "96111"); pg.wait_for_selector("#mSug:not(.oculto) .pac-fila", timeout=5000); pg.click("#mSug .pac-fila")
                pg.wait_for_selector("#mHoras button", timeout=8000); pg.click("#mHoras button >> nth=1")
                pg.click(".velo .v-pie >> text=Guardar cita"); pg.wait_for_timeout(1500)
                pg.evaluate("document.querySelectorAll('.velo').forEach(function (v) { v.remove(); })")
                ana = [x for x in api("citas", desde="2026-12-01", hasta="2027-01-31")["datos"] if x["celular"].endswith("961112233")]
                ok(len(ana) == 2 and all(x["correo"] == "ana@prueba.com" for x in ana), nombre + ": la cita de Ana elegida de la lista conserva su correo (%d citas)" % len(ana))
                n_des = len(api("pacientes")["datos"])
                ok(n_des == n_antes + 1, nombre + ": Ana no se duplicó (solo se sumó la persona nueva): %d → %d" % (n_antes, n_des))
                # 4. Cambio de paciente sin cruces: la respuesta tarde de A no se pinta encima de B
                if not mov:
                    pg.evaluate("window.__p = 1")
                    retenidas = []
                    def tarde(route):
                        b = route.request.post_data or ""
                        if '"odontograma"' in b and "0987654321" in b: retenidas.append(route)
                        else: route.fallback()
                    pg.route("https://script.google.com/**", tarde)
                    ir_sec(pg, "pacientes"); pg.wait_for_selector("#pBuscar", timeout=8000); pg.wait_for_selector("#pLista .paciente", timeout=8000)
                    pg.fill("#pBuscar", "andrade"); pg.wait_for_timeout(150); pg.click("#pLista .paciente [data-a=odo]")
                    pg.wait_for_timeout(600); ok(len(retenidas) == 1, nombre + ": la respuesta de José quedó en espera")
                    ir_sec(pg, "pacientes"); pg.wait_for_selector("#pBuscar", timeout=8000); pg.wait_for_selector("#pLista .paciente", timeout=8000)
                    pg.fill("#pBuscar", "maria"); pg.wait_for_timeout(150); pg.click("#pLista .paciente [data-a=odo]")
                    pg.wait_for_selector("text=Volver a pacientes", timeout=8000); pg.wait_for_timeout(500)
                    antes = pg.inner_text("#sec")
                    ok("María José" in antes and "Andrade" not in antes, nombre + ": se ve el odontograma de María José")
                    retenidas[0].fallback(); pg.wait_for_timeout(900)
                    despues = pg.inner_text("#sec")
                    ok("María José" in despues and "Andrade" not in despues, nombre + ": cuando llega tarde la respuesta de José, NO se pinta sobre María José")
                    pg.unroute("https://script.google.com/**")
                ok(not errs, nombre + ": sin errores de JavaScript %s" % errs[:2])
                c.close()
            nav.close()
    finally:
        web.terminate(); sp and sp.terminate()
    print("\n%d bien, %d fallos" % (len(N.PASOS), len(N.FALLOS)))
    if N.FALLOS: print("FALLOS:", N.FALLOS); sys.exit(1)

main()
