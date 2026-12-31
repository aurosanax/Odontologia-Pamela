# ODONTOLOGIA · prueba completa en navegador (computadora y celular) con el script REAL simulado.
# Uso: python3 tests/navegador.py   (levanta el sitio y el simulador solos; capturas en /tmp/odonto-capturas)
import json, re, os, subprocess, sys, time, urllib.request, urllib.parse, zipfile, io
from playwright.sync_api import sync_playwright, expect

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB, SIM = 8781, 8790
URL_FALSA = "https://script.google.com/macros/s/AKfycbPRUEBA_odontologia_1234567890/exec"
TIENDA = "https://script.google.com/macros/s/AKfycbyUnx0LfnjCrKE5ZJH-EY4_0lsUz__mHtYXLu8nA_-n249VPKFT8SEH6HFQ3inPbtSfHg/exec"
CAP = "/tmp/odonto-capturas"; os.makedirs(CAP, exist_ok=True)
FALLOS, PASOS = [], []

def ok(cond, texto):
    (PASOS if cond else FALLOS).append(texto)
    print(("  ✓ " if cond else "  ✗ ") + texto)

def N_post(d):
    return json.loads(urllib.request.urlopen(urllib.request.Request("http://127.0.0.1:%d/?" % SIM, data=json.dumps(d).encode(), method="POST")).read())

def sim(ruta):
    return json.loads(urllib.request.urlopen("http://127.0.0.1:%d%s" % (SIM, ruta)).read())

def preparar(ctx):
    # 1.6.0 · si SIM_AHORA está puesto (misma fecha en el simulador y en el navegador) las pruebas de calendario no dependen del día del mes
    if os.environ.get("SIM_AHORA"): ctx.clock.set_system_time(os.environ["SIM_AHORA"])
    def script(route):
        r = route.request
        q = r.url.split("?", 1)[1] if "?" in r.url else ""
        req = urllib.request.Request("http://127.0.0.1:%d/?%s" % (SIM, q), data=(r.post_data or "").encode() if r.method == "POST" else None, method=r.method)
        route.fulfill(status=200, content_type="application/json", body=urllib.request.urlopen(req).read())
    ctx.route("https://script.google.com/**", script)
    ctx.route("**/js/config.js*", lambda route: route.fulfill(status=200, content_type="application/javascript",
        body=re.sub(r'URL_SCRIPT: "[^"]*"', 'URL_SCRIPT: "%s"' % URL_FALSA, open(os.path.join(RAIZ, "js/config.js"), encoding="utf8").read())))
    ctx.route("https://www.google.com/**", lambda route: route.fulfill(status=200, content_type="text/html", body="<html><body>mapa</body></html>"))
    ctx.route("https://drive.google.com/**", lambda route: route.fulfill(status=200, content_type="image/webp", body=open(os.path.join(RAIZ, "img/general-640.webp"), "rb").read()))

def ir_sec(page, sec):
    """1.4.7 · va a una sección del panel: en el celular las secundarias están en «Más»."""
    b = page.locator("#pestanas [data-s=%s]" % sec)
    if b.is_visible(): b.click()
    else:
        page.click("#btnMas"); page.click("#hojaMas [data-ir=%s]" % sec)

def vigilar(page, errores):
    page.on("response", lambda r: errores.append("404: " + r.url) if r.status == 404 else None)
    page.on("pageerror", lambda e: errores.append("pageerror: " + str(e)))
    page.on("console", lambda m: errores.append("console: " + m.text) if m.type == "error" else None)

def sin_desborde(page, nombre):
    w = page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
    ok(w[0] <= w[1] + 1, "%s sin desborde horizontal (%s ≤ %s)" % (nombre, w[0], w[1]))

def foto_prueba():
    from PIL import Image
    p = "/tmp/odonto-foto-prueba.jpg"
    Image.new("RGB", (2400, 1600), (40, 140, 200)).save(p, quality=95)
    return p

def main():
    web = subprocess.Popen([sys.executable, "-m", "http.server", str(WEB), "--bind", "127.0.0.1"], cwd=RAIZ, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    simp = subprocess.Popen(["node", os.path.join(RAIZ, "tests/simulador.js"), str(SIM)], stdout=subprocess.PIPE)
    simp.stdout.readline(); time.sleep(0.5)
    base = "http://127.0.0.1:%d/" % WEB
    try:
        with sync_playwright() as p:
            nav = p.chromium.launch()
            # ================= COMPUTADORA =================
            print("COMPUTADORA")
            ctx = nav.new_context(viewport={"width": 1366, "height": 900}, service_workers="block", accept_downloads=True)
            preparar(ctx); errores = []
            pg = ctx.new_page(); vigilar(pg, errores)

            # 1.2.0 · instalador de 5 minutos con licencia de la tienda (simulada)
            tienda = []
            def tienda_resp(route):
                d = json.loads(route.request.post_data or "{}"); tienda.append(d)
                if d.get("accion") == "validarLicencia":
                    otro = d.get("codigo") == "IAS-261206-PEDID"
                    body = {"ok": True, "producto_tipo": "pedidos" if otro else "odontologia", "producto": "MiPedido" if otro else "Odontología (consultorio)", "cliente": "Cliente Prueba", "vence": "2027-12-06", "color": "verde", "estado": "vigente"}
                else: body = {"ok": True}
                route.fulfill(status=200, content_type="application/json", body=json.dumps(body))
            ctx.route(TIENDA + "*", tienda_resp)
            pg.goto(base + "instalar.html?lic=IAS-261206-PEDID")
            expect(pg.locator("#mLic")).to_contain_text("otro producto", timeout=8000)
            ok(pg.is_disabled("#btnInstalar"), "instalador: licencia de otro producto rechazada y botón bloqueado")
            pg.fill("#iLic", "IAS-261206-ODONT"); expect(pg.locator("#mLic")).to_contain_text("Licencia válida", timeout=8000)
            pg.fill("#iUrl", "https://script.google.com/macros/s/OTRO/hola"); expect(pg.locator("#mUrl")).to_contain_text("/exec", timeout=4000)
            pg.fill("#iUrl", URL_FALSA); expect(pg.locator("#mUrl")).to_contain_text("Conectada", timeout=8000)
            ok(pg.locator("#formInstalar .btn-ojo").count() == 2, "instalador: ojito en las dos claves")
            pg.fill("#iConsultorio", "Consultorio Prueba Sonrisa")
            ok(pg.input_value("#iCodigo") == "consultoriopruebasonrisa", "instalador: código corto automático")
            pg.fill("#iProfesional", "Dra. Ficticia Prueba"); pg.fill("#iUsuario", "dueno"); pg.fill("#iNombre", "Dueño Prueba")
            pg.fill("#iClave", "corta"); pg.locator("#iClave").blur()
            expect(pg.locator("#mClave")).to_contain_text("8 caracteres", timeout=3000)
            pg.fill("#iClave", "claveSegura1"); pg.fill("#iClave2", "claveSegura1"); pg.locator("#iClave2").blur()
            pg.locator("#formInstalar .btn-ojo").first.click()
            ok(pg.get_attribute("#iClave", "type") == "text", "ojito muestra la clave")
            ok(not pg.is_disabled("#btnInstalar"), "instalador: botón activo con licencia, hoja y datos bien")
            pg.click("#btnInstalar"); expect(pg.locator(".velo")).to_contain_text("¿Instalar", timeout=4000)
            pg.click(".velo >> text=Sí, instalar")
            expect(pg.locator("#listo")).to_be_visible(timeout=20000)
            ok(pg.locator("#pasos li").count() == 5 and "❌" not in pg.inner_text("#pasos"), "instalador: 5 pasos ✅ (" + pg.inner_text("#pasos").replace("\n", " | ") + ")")
            ok(pg.locator("#qrs .ins-qr").count() == 4, "instalador: «¡Listo!» con 4 QR")
            enl = [a.get_attribute("href") for a in pg.locator("#qrs .ins-qr a").all()]
            ok(all(e.startswith("https://consultoriopruebasonrisa.iasyndigital.fyi/") and "?" not in e and "x=" not in e for e in enl) and not any("IAS-" in e for e in enl), "instalador: enlaces limpios de su propio sitio (sin ?x ni ?c, sin la licencia)")
            ok(pg.is_visible("#activar") and "consultoriopruebasonrisa.iasyndigital.fyi" in pg.inner_text("#aSitio"), "instalador: muestra «Copiar datos para activar» con su sitio")
            ok("wa.me" in pg.get_attribute("#btnWa", "href") and "IAS-" not in pg.get_attribute("#btnWa", "href"), "instalador: WhatsApp con los enlaces")
            am = [d for d in tienda if d.get("accion") == "amarrarLicencia"]
            ok(len(am) == 1 and am[0]["codigo"] == "IAS-261206-ODONT" and am[0]["url_exec"] == URL_FALSA, "instalador: licencia amarrada a la hoja")
            ok(len([u for u in sim("/_tabla?n=Usuarios") if u["usuario"] == "dueno"]) == 1, "instalador: dueño creado una sola vez")
            pg.screenshot(path=CAP + "/pc-instalar.png", full_page=True)
            pg.goto(base + "instalar.html"); pg.fill("#iUrl", URL_FALSA)
            expect(pg.locator("#yaInstalado")).to_be_visible(timeout=8000)
            ok(pg.is_hidden("#formInstalar") and "ya está instalado" in pg.inner_text("#mUrl"), "instalador: ya instalado → muestra sus enlaces y oculta el formulario")

            pg.goto(base + "index.html"); pg.wait_for_timeout(1200)
            ok("Consultorio Prueba Sonrisa" in pg.title(), "inicio: título con el nombre del consultorio")
            ok(not pg.is_visible("#redes") and not pg.is_visible("#fWa") and not pg.is_visible("#mapa") and not pg.is_visible("#secResenas"), "inicio: redes, WhatsApp, mapa y reseñas vacíos se ocultan")
            ok(pg.locator("#servicios .tarjeta").count() == 6, "inicio: 6 servicios")
            pg.screenshot(path=CAP + "/pc-inicio-instalado.png", full_page=True)

            pg.goto(base + "panel.html")
            expect(pg.locator("#fIngreso")).to_be_visible(timeout=8000)
            ok(pg.locator("#fIngreso .btn-ojo").count() == 1, "panel: ojito en la clave de ingreso")
            pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "mala-clave"); pg.click("#btnIngresar")
            expect(pg.locator("#aviso")).to_contain_text("incorrectos", timeout=6000)
            pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar")
            expect(pg.locator("#vApp")).to_be_visible(timeout=8000)
            expect(pg.locator(".listo-lista")).to_contain_text("WhatsApp")
            ok(pg.locator("#pestanas button").count() == 13, "panel dueño: 13 secciones (con Agenda y Pacientes)")
            pg.screenshot(path=CAP + "/pc-panel-inicio.png", full_page=True)

            ir_sec(pg, "config"); expect(pg.locator("#btnGuardarConf")).to_be_visible(timeout=8000)
            pg.screenshot(path=CAP + "/pc-panel-config.png", full_page=True)
            pg.fill("#k_whatsapp", "0991234567"); pg.fill("#k_direccion", "Av. Prueba 123 y Calle Ficticia")
            pg.fill("#k_instagram", "https://instagram.com/consultorio.prueba"); pg.fill("#k_mapa_enlace", "https://maps.google.com/?q=prueba")
            pg.fill("#k_mapa_embed", '<iframe src="https://www.google.com/maps/embed?pb=!1m18!prueba" width="600"></iframe>')
            pg.fill("#k_aviso_general", "Atención con cita previa · horario de diciembre")
            pg.locator("[data-d='6'] input[type=time]").nth(1).fill("12:00")
            pg.locator("[data-d='7'] [data-atiende]").check(); pg.locator("[data-d='7'] input[type=time]").nth(0).fill("09:00")
            pg.click("#btnGuardarConf")
            expect(pg.locator("#aviso")).to_contain_text("falta la hora", timeout=4000)
            ok(True, "configuración: avisa si un día marcado quedó sin hora de fin")
            pg.locator("[data-d='7'] [data-atiende]").uncheck()
            pg.click("#btnGuardarConf"); expect(pg.locator("#aviso")).to_contain_text("Guardado", timeout=8000)
            cfg = {r["clave"]: r["valor"] for r in sim("/_tabla?n=Configuracion")}
            ok(cfg["whatsapp"] == "593991234567" and cfg["horario_6"] == "09:00-12:00" and cfg["mapa_embed"].startswith("https://www.google.com/maps/embed"), "configuración guardada en la hoja (WhatsApp corregido, horario y mapa)")

            pg.wait_for_selector("[data-cf=foto_profesional] input[type=file]", state="attached")
            pg.set_input_files("[data-cf=foto_profesional] input[type=file]", foto_prueba())
            expect(pg.locator(".ventana .vista-foto")).to_be_visible(timeout=8000)
            info = pg.inner_text(".ventana .v-cuerpo")
            ok("KB" in info and "celular" in info, "foto: vista previa con tamaño comprimido y versión celular (" + info.strip() + ")")
            pg.click(".ventana >> text=Guardar foto"); expect(pg.locator("#aviso")).to_contain_text("Imagen guardada", timeout=8000)
            cfg = {r["clave"]: r["valor"] for r in sim("/_tabla?n=Configuracion")}
            ok(cfg["foto_profesional"].endswith("sz=w1600") and cfg["foto_profesional_movil"].endswith("sz=w640"), "foto subida a Drive (computadora + celular) y guardada en la configuración")
            pg.click("[data-cf=foto_profesional] [data-fab]"); pg.click(".ventana >> text=Sí"); expect(pg.locator("#aviso")).to_contain_text("original", timeout=8000)
            cfg = {r["clave"]: r["valor"] for r in sim("/_tabla?n=Configuracion")}
            ok(cfg["foto_profesional"] == "img/profesional.webp", "foto: volver a la original")

            ir_sec(pg, "Resenas"); pg.click("#btnNuevo")
            pg.fill("[data-c=nombre]", "Paciente Prueba R."); pg.fill("[data-c=texto]", "Atención muy amable y clara (reseña de prueba).")
            pg.click(".ventana >> text=Guardar"); expect(pg.locator("#aviso")).to_contain_text("Guardado", timeout=8000)
            ir_sec(pg, "Promociones"); pg.click("#btnNuevo")
            pg.fill("[data-c=titulo]", "Limpieza + revisión"); pg.fill("[data-c=precio]", "25"); pg.fill("[data-c=descripcion]", "Promoción de prueba.")
            pg.set_input_files(".ventana input[type=file]", foto_prueba()); pg.click(".ventana >> text=Guardar foto")
            pg.wait_for_function("(document.querySelector('.ventana [data-c=foto]')||{}).value", timeout=8000)
            ok(pg.input_value(".ventana [data-c=foto]").startswith("https://drive.google.com/thumbnail"), "promoción: foto subida desde el formulario")
            pg.click(".ventana >> text=Guardar"); expect(pg.locator("#aviso")).to_contain_text("Guardado", timeout=8000)
            ir_sec(pg, "Servicios"); pg.locator("#items [data-a=editar]").first.click()
            pg.fill("[data-c=precio]", "20"); pg.click(".ventana >> text=Guardar"); expect(pg.locator("#aviso")).to_contain_text("Guardado", timeout=8000)
            pg.locator("#items [data-a=borrar]").nth(5).click(); pg.click(".ventana >> text=Sí, a la papelera"); expect(pg.locator("#aviso")).to_contain_text("papelera", timeout=8000)
            ir_sec(pg, "papelera"); pg.click("tbody [data-i='0']"); expect(pg.locator("#aviso")).to_contain_text("Restaurado", timeout=8000)
            ok(len(sim("/_tabla?n=Servicios")) == 6, "papelera: servicio eliminado y restaurado")
            ir_sec(pg, "usuarios"); pg.click("#btnNuevoU")
            ok(pg.locator(".ventana .btn-ojo").count() == 1, "usuarios: ojito en la clave nueva")
            pg.fill("#uU", "secre"); pg.fill("#uN", "Secretaria Prueba"); pg.fill("#uC", "claveSecre1"); pg.click(".ventana >> text=Guardar")
            expect(pg.locator("#aviso")).to_contain_text("Usuario guardado", timeout=8000)
            ir_sec(pg, "bitacora"); expect(pg.locator("#bFilas tr").first).to_be_visible(timeout=8000)
            ok(pg.locator("#bFilas tr").count() >= 8, "bitácora con registros (%d)" % pg.locator("#bFilas tr").count())
            pg.screenshot(path=CAP + "/pc-panel-bitacora.png", full_page=True)

            pg.goto(base + "index.html"); pg.wait_for_timeout(1500)
            ok(pg.is_visible("#fWa") and pg.is_visible("#secResenas") and pg.is_visible("#secPromos") and pg.is_visible("#redes") and pg.is_visible("#secVisitanos iframe") and pg.is_visible("#avisoGeneral"), "inicio: aparecen WhatsApp, reseña, promoción, redes, mapa (Visítanos) y aviso")
            ok("wa.me/593991234567" in pg.get_attribute("#fWa", "href"), "inicio: botón de WhatsApp con el número del panel")
            pg.screenshot(path=CAP + "/pc-inicio-configurado.png", full_page=True)
            pg.goto(base + "servicios.html"); pg.wait_for_timeout(1200)
            ok("$" not in pg.inner_text("#servicios"), "servicios: 1.6.1 sin «mostrar precios» no se muestra ningún precio")
            tk2 = N_post({"accion": "login", "usuario": "dueno", "clave": "claveSegura1"})["token"]; N_post({"accion": "guardarConfig", "token": tk2, "datos": {"mostrar_precios": "sí"}})
            pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(1400)
            ok("Desde $20" in pg.inner_text("#servicios"), "servicios: precio desde (con «mostrar precios» encendido)")
            pg.screenshot(path=CAP + "/pc-servicios.png", full_page=True)

            pg.goto(base + "herramientas/generador-paquete.html")
            pg.fill("#gNombre", "Odontología Pérez Prueba"); pg.fill("#gUrl", "https://script.google.com/macros/s/AKfycbOTRO_cliente_prueba_123456789/exec"); pg.fill("#gDominio", "https://OdontologiaPerezPrueba.com/")
            with pg.expect_download() as d: pg.click("#btnGenerar")
            z = zipfile.ZipFile(io.BytesIO(open(d.value.path(), "rb").read()))
            nombres = z.namelist(); conf = z.read("odontologia-odontologia-perez-prueba/js/config.js").decode()
            ok("AKfycbOTRO_cliente" in conf and len(nombres) > 40 and "odontologia-odontologia-perez-prueba/LEEME-INSTALACION.txt" in nombres, "generador: ZIP con %d archivos y la dirección del cliente" % len(nombres))
            ok(not any("tests/" in n for n in nombres), "generador: sin pruebas en el paquete")
            ok(z.read("odontologia-odontologia-perez-prueba/CNAME").decode().strip() == "odontologiaperezprueba.com" and "DOMINIO PROPIO" in z.read("odontologia-odontologia-perez-prueba/LEEME-INSTALACION.txt").decode(), "generador: dominio propio (CNAME + pasos en el LEEME)")
            ctx.close()
            ok(not [e for e in errores if "Failed to load resource" not in e or not any(x.startswith("404") for x in errores)], "computadora: sin errores de JavaScript " + str(errores[:3]))

            # 1.2.0 · un solo sitio para todos: ?x= lleva el consultorio en los enlaces y el panel guarda sesión aparte
            ctx = nav.new_context(viewport={"width": 1280, "height": 900}, service_workers="block"); preparar(ctx); errores = []
            pg = ctx.new_page(); vigilar(pg, errores)
            OTRO = "AKfycbOTRO_consultorio_prueba_1234567890"
            pg.goto(base + "index.html?x=" + OTRO + "&n=otro"); pg.wait_for_timeout(1200)
            pg.locator("a[href^='servicios.html']:visible").first.click(); pg.wait_for_load_state()
            ok("x=" + OTRO in pg.url and "n=otro" in pg.url, "pantalla única: el menú lleva ?x= al ir a servicios")
            ok(pg.evaluate("ODONTO.CFG.URL_SCRIPT").endswith(OTRO + "/exec"), "pantalla única: usa la hoja del enlace")
            pg.goto(base + "panel.html"); expect(pg.locator("#fIngreso")).to_be_visible(timeout=8000)
            ok(pg.evaluate("ODONTO.CFG.ORIGEN") == "guardado", "pantalla única: la pestaña recuerda el consultorio")
            pg.fill("#lUsuario", "dueno"); pg.fill("#lClave", "claveSegura1"); pg.click("#btnIngresar"); expect(pg.locator("#vApp")).to_be_visible(timeout=8000)
            ok(pg.evaluate("Object.keys(sessionStorage).some(k => k.indexOf('odonto_sesion_') === 0) && !sessionStorage.getItem('odonto_sesion')"), "pantalla única: sesión del panel aparte por consultorio")
            pg.goto(base + "index.html"); ok(pg.evaluate("ODONTO.CFG.URL_SCRIPT").endswith(OTRO + "/exec"), "pantalla única: sin ?x en la misma pestaña sigue el mismo consultorio")
            pg2 = ctx.new_page(); pg2.goto(base + "index.html"); pg2.wait_for_timeout(600)
            ok(pg2.evaluate("ODONTO.CFG.ORIGEN") == "fijo", "pantalla única: pestaña nueva sin ?x = consultorio de siempre (Pamela)")
            ctx.close()
            ok(not errores, "pantalla única: sin errores de JavaScript " + str(errores[:3]))

            # ================= CELULAR =================
            print("CELULAR")
            ctx = nav.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block",
                                  user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")
            preparar(ctx); errores = []
            pg = ctx.new_page(); vigilar(pg, errores)
            for pag in ["index.html", "servicios.html", "cita.html", "panel.html", "instalar.html"]:
                pg.goto(base + pag); pg.wait_for_timeout(1300); sin_desborde(pg, pag)
                pg.screenshot(path=CAP + "/cel-" + pag.replace(".html", ".png"), full_page=pag != "panel.html")

            pg.goto(base + "cita.html")
            expect(pg.locator("#cDias .opcion:not([disabled])").first).to_be_visible(timeout=8000)
            pg.select_option("#cServicio", index=1)
            pg.locator("#cDias .opcion:not([disabled])").nth(1).tap()
            expect(pg.locator("#cHoras [data-h]").first).to_be_visible(timeout=8000)
            hora = pg.locator("#cHoras [data-h]").nth(1).inner_text(); pg.locator("#cHoras [data-h]").nth(1).tap()
            pg.fill("#cNombre", "Paciente Prueba Celular"); pg.fill("#cCelular", "0990000011")
            pg.click("#cEnviar"); expect(pg.locator("#aviso")).to_contain_text("casilla", timeout=4000)
            pg.check("#cAcepto"); pg.click("#cEnviar")
            expect(pg.locator("#listo")).to_be_visible(timeout=8000)
            ok("C-" in pg.inner_text("#listo") and "wa.me" in pg.inner_html("#listo"), "cita: paciente agenda en el celular y recibe código + WhatsApp")
            ok("calendar.google.com" in pg.get_attribute("#calGoogle", "href") and "BEGIN%3AVCALENDAR" in pg.get_attribute("#calIcs", "href"), "cita: botones para guardarla en el calendario (Google e iPhone)")
            pg.screenshot(path=CAP + "/cel-cita-lista.png", full_page=True)
            cita = [c for c in sim("/_tabla?n=Citas") if c["nombre"] == "Paciente Prueba Celular"][0]
            ok(cita["hora"] == hora and cita["estado"] == "Pendiente" and cita["origen"] == "Web", "cita guardada en la hoja a las " + hora)
            pg.goto(base + "cita.html"); expect(pg.locator("#cDias .opcion:not([disabled])").first).to_be_visible(timeout=8000)
            pg.locator("#cDias .opcion:not([disabled])").nth(1).tap(); expect(pg.locator("#cHoras [data-h]").first).to_be_visible(timeout=8000)
            ok(hora not in [x.inner_text() for x in pg.locator("#cHoras [data-h]").all()], "cita: la hora tomada ya no aparece libre")

            pg.goto(base + "panel.html"); expect(pg.locator("#fIngreso")).to_be_visible(timeout=8000)
            pg.fill("#lUsuario", "secre"); pg.fill("#lClave", "claveSecre1"); pg.click("#btnIngresar")
            expect(pg.locator("#vApp")).to_be_visible(timeout=8000)
            ok(pg.locator("#pestanas button").count() == 5, "secretaria: solo Inicio, Agenda, Citas, Pacientes y Mi clave")
            ir_sec(pg, "citas"); pg.click("[data-f=proximas]")
            tarjeta = pg.locator(".cita", has_text="Paciente Prueba Celular")
            expect(tarjeta).to_be_visible(timeout=8000)
            pg.screenshot(path=CAP + "/cel-panel-citas.png", full_page=True)
            tarjeta.locator("[data-a=confirmar]").tap()
            expect(pg.locator(".ventana")).to_contain_text("WhatsApp", timeout=8000)
            ok("wa.me/593990000011" in pg.get_attribute(".ventana a.btn-wa", "href"), "confirmar: ofrece avisar al paciente por WhatsApp")
            pg.click(".ventana >> text=Ahora no")
            tarjeta = pg.locator(".cita", has_text="Paciente Prueba Celular"); tarjeta.locator("[data-a=cambiar]").tap()
            expect(pg.locator("#mHoras button").first).to_be_visible(timeout=8000)
            nueva = pg.locator("#mHoras button").last.inner_text(); pg.locator("#mHoras button").last.tap()
            pg.click(".ventana >> text=Guardar cambio")
            expect(pg.locator(".ventana h3")).to_contain_text("Cita cambiada", timeout=8000); pg.click(".ventana >> text=Ahora no")
            pg.locator(".cita", has_text="Paciente Prueba Celular").locator("[data-a=cancelar]").tap()
            pg.fill("#vTexto", "paciente pidió otra fecha"); pg.click(".ventana >> text=Aceptar")
            expect(pg.locator(".ventana h3")).to_contain_text("Cita cancelada", timeout=8000); pg.click(".ventana >> text=Ahora no")
            cita = [c for c in sim("/_tabla?n=Citas") if c["nombre"] == "Paciente Prueba Celular"][0]
            ok(cita["hora"] == nueva and cita["estado"] == "Cancelada" and cita["motivo"] == "paciente pidió otra fecha" and cita["actualizado_por"] == "secre", "citas: confirmar, cambiar a %s y cancelar con motivo desde el celular" % nueva)
            ir_sec(pg, "inicio"); pg.click("#btnNueva")
            pg.fill("#mNombre", "Paciente Prueba Llamada"); pg.fill("#mCel", "0990000012")
            pg.fill("#mHora", "08:00"); pg.click(".ventana >> text=Guardar cita")
            expect(pg.locator(".ventana h3")).to_contain_text("Cita guardada", timeout=8000)
            pg.screenshot(path=CAP + "/cel-panel-aviso-wa.png"); pg.click(".ventana >> text=Ahora no")
            ok(any(c["nombre"] == "Paciente Prueba Llamada" for c in sim("/_tabla?n=Citas")), "secretaria: cita manual (llamada) guardada")
            # 1.1.0 · recordatorio de mañana
            manana = pg.evaluate("ODONTO.sumarDias(ODONTO.hoyEn('America/Guayaquil'), 1)")
            pg.click("#btnNueva"); pg.fill("#mFecha", manana); pg.fill("#mNombre", "Paciente Prueba Mañana"); pg.fill("#mCel", "0990000013")
            pg.fill("#mHora", "10:30"); pg.click(".ventana >> text=Guardar cita")
            expect(pg.locator(".ventana h3")).to_contain_text("Cita guardada", timeout=8000); pg.click(".ventana >> text=Ahora no")
            expect(pg.locator("#listaManana")).to_contain_text("Paciente Prueba Mañana", timeout=8000)
            pg.evaluate("window.__abierto = ''; window.open = function (u) { window.__abierto = u; return null; }")  # sin internet en la prueba: se anota la dirección
            pg.locator("#listaManana .cita", has_text="Paciente Prueba Mañana").locator("[data-a=recordar]").tap()
            abierto = pg.evaluate("decodeURIComponent(window.__abierto)")
            ok("wa.me/593990000013" in abierto and "te recordamos tu cita" in abierto and "mañana" in abierto, "recordar: abre WhatsApp con el mensaje listo")
            expect(pg.locator("#listaManana [data-a=recordar]")).to_contain_text("Recordada", timeout=8000)
            ok([c for c in sim("/_tabla?n=Citas") if c["nombre"] == "Paciente Prueba Mañana"][0]["recordado"] != "", "recordar: queda anotado en la hoja")
            pg.screenshot(path=CAP + "/cel-panel-recordar.png", full_page=True)
            # 1.1.0 · pacientes e historial
            ir_sec(pg, "pacientes")
            expect(pg.locator("#pLista")).to_contain_text("Paciente Prueba Celular", timeout=8000)
            pg.fill("#pBuscar", "0013"); ok(pg.locator("#pLista .cita").count() == 1, "pacientes: buscar por celular")
            pg.locator("#pLista [data-a=ver]").first.tap()
            expect(pg.locator(".ventana")).to_contain_text("10:30", timeout=8000)
            ok("Historial" in pg.inner_text(".ventana h3"), "pacientes: historial del paciente")
            pg.screenshot(path=CAP + "/cel-panel-pacientes.png"); pg.click(".ventana >> text=Cerrar")
            sin_desborde(pg, "panel pacientes")
            pg.click("#btnMas"); pg.click("#hojaMas [data-salir]"); expect(pg.locator("#fIngreso")).to_be_visible(timeout=6000)
            ok(True, "salir: vuelve al ingreso")
            ok(sim("/_formulas") == [], "ningún texto quedó como fórmula en la hoja")
            ctx.close()
            ok(not [e for e in errores if "Failed to load resource" not in e or not any(x.startswith("404") for x in errores)], "celular: sin errores de JavaScript " + str(errores[:3]))
            # ================= 1.3.0 · LICENCIA AL USAR (tienda simulada, datos ficticios) =================
            print("LICENCIA AL USAR")
            def lic_ctx(estado, ancho=390):
                c = nav.new_context(viewport={"width": ancho, "height": 800}, service_workers="block"); preparar(c); consultas = []
                R = {"vigente": {"ok": True, "estado": "vigente", "color": "verde", "mensaje": "Licencia al día.", "whatsapp": "593990000000"},
                     "aviso": {"ok": True, "estado": "aviso", "color": "amarillo", "mensaje": "Tu licencia vence en 3 días. Renuévala para seguir sin pausas.", "whatsapp": "593990000000"},
                     "cerrada": {"ok": True, "estado": "cerrada", "color": "rojo", "mensaje": "Tu licencia está en pausa. Escríbenos para activarla.", "whatsapp": "593990000000"},
                     "no_existe": {"ok": False, "estado": "no_existe"}}
                def t(route):
                    consultas.append(route.request.url)
                    route.fulfill(status=200, content_type="application/json", body=json.dumps(R[estado]))
                c.route(TIENDA + "?accion=licencia*", t)
                return c, consultas
            for est in ["vigente", "no_existe"]:
                c, q = lic_ctx(est); pl = c.new_page(); pl.goto(base + "panel.html"); pl.wait_for_timeout(900)
                ok(pl.locator("#iasynLicPausa, #iasynLicAviso").count() == 0, "licencia %s: no se ve nada" % est)
                ok(len(q) == 1 and ("exec=" + urllib.parse.quote(URL_FALSA, safe="")) in q[0] and "version=1.6.7" in q[0], "licencia %s: pregunta a la tienda con SU /exec" % est); c.close()
            c, q = lic_ctx("aviso"); pl = c.new_page(); pl.goto(base + "panel.html"); pl.wait_for_timeout(900)
            ok("vence en 3 días" in pl.inner_text("#iasynLicAviso"), "licencia por vencer: aviso en el panel"); pl.goto(base + "index.html"); pl.wait_for_timeout(900)
            ok(pl.locator("#iasynLicAviso").count() == 0, "licencia por vencer: los pacientes no ven el aviso"); c.close()
            for ancho in [320, 1280]:
                c, q = lic_ctx("cerrada", ancho); pl = c.new_page(); pl.goto(base + "panel.html"); pl.wait_for_timeout(900)
                ok("Tu licencia está pausada" in pl.inner_text("#iasynLicPausa"), "licencia pausada (%d px): panel en pausa" % ancho)
                sin_desborde(pl, "pausa %d px" % ancho)
                pl.goto(base + "cita.html"); pl.wait_for_timeout(900)
                t = pl.inner_text("#iasynLicPausa"); ok("No disponible" in t and "licencia" not in t.lower(), "licencia pausada (%d px): pacientes ven «No disponible»" % ancho)
                pl.screenshot(path=CAP + "/licencia-pausa-%d.png" % ancho); c.close()
            # ================= 1.4.0 · AGENDA FÁCIL (calendario táctil, «Mi cita», agenda del panel, enlace, confirmar solas) =================
            print("AGENDA FÁCIL 1.4.0")
            c = nav.new_context(viewport={"width": 390, "height": 860}, service_workers="block", has_touch=True, is_mobile=True); preparar(c); errores = []
            pa = c.new_page(); vigilar(pa, errores)
            llamadas = []
            pa.on("request", lambda r: llamadas.append(r.url) if "script.google.com" in r.url else None)
            pa.goto(base + "cita.html")
            expect(pa.locator("#cDias .dia").first).to_be_visible(timeout=8000)
            expect(pa.locator("#cPronto")).to_be_visible(timeout=8000)
            ok(pa.locator("#cDias .dia.libre, #cDias .dia.pocas").count() >= 1 and pa.is_visible("#cLeyenda"), "agenda: calendario con días libres marcados y leyenda")  # 1.6.0: muestra solo el mes actual; a fin de mes quedan pocos días (antes exigía 5)
            ok(pa.locator("#cDias .ds").count() == 7, "agenda: 7 columnas (lun a dom)")
            mes = pa.inner_text("#cMes"); pa.locator("#cMesSig").tap(); pa.wait_for_timeout(150)
            ok(pa.inner_text("#cMes") != mes, "agenda: pasar al mes siguiente"); pa.locator("#cMesAnt").tap(); pa.wait_for_timeout(150)
            ok(pa.inner_text("#cMes") == mes, "agenda: volver al mes de antes")
            antes = len([u for u in llamadas if "accion=horas" in u])
            pa.locator("#cDias .dia:not([disabled])").nth(1).tap()
            expect(pa.locator("#cHoras [data-h]").first).to_be_visible(timeout=3000)
            pa.locator("#cDias .dia:not([disabled])").nth(2).tap()
            ok(len([u for u in llamadas if "accion=horas" in u]) == antes and len([u for u in llamadas if "accion=disponibilidad" in u]) == 1, "agenda: tocar días no vuelve a llamar a Google (todo llegó en 1 llamada)")
            ok(pa.locator("#cHoras .horas-grupo h3").count() >= 1, "agenda: horas separadas en mañana / tarde")
            pa.locator("#cProntoBtn").tap(); pa.wait_for_timeout(200)
            ok(pa.is_visible("#cResumen") and "a las" in pa.inner_text("#cResumen"), "agenda: «Lo más pronto» elige día y hora en un toque")
            sin_desborde(pa, "agenda 390 px"); pa.screenshot(path=CAP + "/cel-agenda-facil.png", full_page=True)
            ok(not pa.is_checked("#cRecordar"), "privacidad: «Recordar mis datos» viene sin marcar")
            ok(pa.is_visible("#cMenor") and "representante legal" in pa.inner_text("#cMenor"), "privacidad: aviso para citas de menores")
            ok("motivo de mi consulta" in pa.inner_text("#cPrivacidad") and pa.get_attribute("#cPrivacidad a", "href") == "privacidad.html", "privacidad: la casilla menciona el motivo y enlaza la política completa")
            pa.fill("#cNombre", "Paciente Prueba Agenda"); pa.fill("#cCelular", "0990000021"); pa.check("#cRecordar"); pa.check("#cAcepto"); pa.click("#cEnviar")
            expect(pa.locator("#listo")).to_be_visible(timeout=8000)
            cod = re.search(r"C-\d{6}-[A-Z0-9]{5}", pa.inner_text("#listo")).group(0)
            cc = [x for x in sim("/_tabla?n=Citas") if x["id"] == cod][0]
            ok(cc["consentimiento"].startswith("Aceptó política de privacidad PR-2"), "privacidad: la cita guarda la prueba del permiso («%s»)" % cc["consentimiento"][:60])
            ok("Solicitud enviada" in pa.inner_text("#listo") and pa.locator("#irMiCita").count() == 1, "agenda: cita agendada con enlace a «Mi cita» (" + cod + ")")
            pa.goto(base + "cita.html"); expect(pa.locator("#cDias .dia").first).to_be_visible(timeout=8000)
            ok(pa.input_value("#cNombre") == "Paciente Prueba Agenda" and pa.input_value("#cCelular") == "0990000021", "agenda: el celular recuerda nombre y número")
            # «Mi cita»: cambiar
            pa.goto(base + "cita.html?mi=" + cod)
            expect(pa.locator("#mcRes .mc-cita")).to_be_visible(timeout=8000)
            ok("Por confirmar" in pa.inner_text("#mcRes") and pa.locator("#mcCambiar").count() == 1, "mi cita: se abre sola con el código y el celular recordado")
            pa.screenshot(path=CAP + "/cel-mi-cita.png", full_page=True)
            pa.locator("#mcCambiar").tap()
            expect(pa.locator("#cCambio")).to_be_visible(timeout=8000)
            ok(not pa.is_visible("#cDatos") and pa.inner_text("#cEnviar") == "Cambiar mi cita", "mi cita: modo cambio (sin volver a pedir datos)")
            expect(pa.locator("#cDias .dia:not([disabled])").first).to_be_visible(timeout=8000)
            pa.locator("#cDias .dia:not([disabled])").nth(3).tap(); expect(pa.locator("#cHoras [data-h]").first).to_be_visible(timeout=4000)
            nh = pa.locator("#cHoras [data-h]").last.inner_text(); pa.locator("#cHoras [data-h]").last.tap(); pa.click("#cEnviar")
            expect(pa.locator("#listo")).to_be_visible(timeout=8000)
            fila = [x for x in sim("/_tabla?n=Citas") if x["id"] == cod][0]
            ok("Cambio enviado" in pa.inner_text("#listo") and fila["hora"] == nh and fila["actualizado_por"] == "paciente", "mi cita: el paciente cambió su cita a las " + nh)
            # «Mi cita»: cancelar
            pa.goto(base + "cita.html?mi=" + cod); expect(pa.locator("#mcCancelar")).to_be_visible(timeout=8000)
            pa.locator("#mcCancelar").tap(); pa.fill("#mcMotivo", "viaje"); pa.locator("#mcSiCancelar").tap()
            expect(pa.locator("#mcRes")).to_contain_text("cancelada", timeout=8000)
            fila = [x for x in sim("/_tabla?n=Citas") if x["id"] == cod][0]
            ok(fila["estado"] == "Cancelada" and "viaje" in fila["motivo"], "mi cita: el paciente canceló y la hora quedó libre")
            pa.goto(base + "cita.html?mi=1"); pa.fill("#mcCodigo", cod); pa.fill("#mcCelular", "0990000099"); pa.click("#mcBuscar")
            expect(pa.locator("#mcRes")).to_contain_text("No encontramos", timeout=8000); ok(True, "mi cita: con otro celular no se ve nada")
            # Script viejo (sin «disponibilidad» ni «Mi cita»): todo sigue como 1.3.0
            pv = c.new_page(); vigilar(pv, errores)
            def viejo(route):
                r = route.request
                if "accion=disponibilidad" in r.url: return route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "version": "1.1.0", "sistema": "ODONTOLOGIA"}))
                if r.method == "POST" and '"miCita"' in (r.post_data or ""): return route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": False, "sesion": False, "mensaje": "Tu sesión terminó."}))
                route.fallback()
            pv.route("https://script.google.com/**", viejo)
            pv.goto(base + "cita.html"); expect(pv.locator("#cDias .dia:not([disabled])").first).to_be_visible(timeout=8000)
            ok(not pv.is_visible("#cPronto") and not pv.is_visible("#cLeyenda"), "script viejo: calendario sin «Lo más pronto» (no se inventa disponibilidad)")
            pv.locator("#cDias .dia:not([disabled])").nth(1).tap(); expect(pv.locator("#cHoras [data-h]").first).to_be_visible(timeout=8000)
            ok(True, "script viejo: al tocar un día pide sus horas como antes")
            pv.goto(base + "cita.html?mi=1"); pv.fill("#mcCodigo", cod); pv.fill("#mcCelular", "0990000021"); pv.click("#mcBuscar")
            expect(pv.locator("#mcRes")).to_contain_text("todavía no está disponible", timeout=8000); ok(True, "script viejo: «Mi cita» avisa amable y ofrece WhatsApp")
            pv.close()
            # Panel: agenda del día, bloquear, enlace de citas y «confirmar solas»
            pa.goto(base + "panel.html"); expect(pa.locator("#fIngreso")).to_be_visible(timeout=8000)
            pa.fill("#lUsuario", "dueno"); pa.fill("#lClave", "claveSegura1"); pa.click("#btnIngresar"); expect(pa.locator("#vApp")).to_be_visible(timeout=8000)
            pa.locator("#btnEnlace").tap(); expect(pa.locator(".velo.abajo .enlace-caja")).to_contain_text("cita.html", timeout=4000)
            ok("Agende%20su%20cita%20en" in pa.get_attribute(".velo.abajo a.btn-wa", "href"), "enlace de citas: WhatsApp con «Agende su cita en … aquí»")
            pa.click(".velo.abajo >> text=Copiar"); expect(pa.locator(".velo.abajo")).to_contain_text("Enlace copiado", timeout=3000); ok(True, "enlace de citas: copiar")
            pa.screenshot(path=CAP + "/cel-enlace-citas.png")
            pa.mouse.click(195, 40); pa.wait_for_timeout(200); ok(pa.locator(".velo").count() == 0, "enlace de citas: se cierra tocando afuera")
            ir_sec(pa, "agenda"); expect(pa.locator("#agLista")).to_be_visible(timeout=8000)
            for _ in range(5):
                if pa.locator(".ag-libre").count(): break
                pa.click("#agSig"); expect(pa.locator("#agLista")).to_be_visible(timeout=8000); pa.wait_for_timeout(200)
            dia = pa.input_value("#agFecha"); h0 = pa.locator(".ag-libre [data-ag=nueva]").first.get_attribute("data-h")
            pa.locator(".ag-libre [data-ag=nueva]").first.tap(); expect(pa.locator("#mNombre")).to_be_visible(timeout=4000)
            ok(pa.input_value("#mFecha") == dia and pa.input_value("#mHora") == h0, "agenda del panel: tocar «+ Agendar» trae el día y la hora")
            pa.fill("#mNombre", "Paciente Prueba Llamada Agenda"); pa.fill("#mCel", "0990000031"); pa.click(".ventana >> text=Guardar cita")
            expect(pa.locator(".ag-cita", has_text="Paciente Prueba Llamada Agenda")).to_be_visible(timeout=8000)
            pa.wait_for_timeout(400)
            if pa.locator(".velo").count(): pa.click(".ventana >> text=Ahora no")
            ok(True, "agenda del panel: la cita aparece en su bloque")
            hb = pa.locator(".ag-libre [data-ag=bloquear]").first.get_attribute("data-h")
            libres_antes = sim("/?accion=horas&fecha=" + dia)["datos"]  # (si es hoy, las horas muy cercanas no salen al público por la anticipación)
            pa.locator(".ag-libre [data-ag=bloquear]").first.tap(); pa.fill("#bMotivo", "Reunión de prueba"); pa.click(".ventana .v-pie >> text=Bloquear")
            expect(pa.locator(".ag-bloq")).to_be_visible(timeout=8000)
            libres = sim("/?accion=horas&fecha=" + dia)["datos"]
            ok(hb not in libres, "bloquear: la hora %s ya no sale libre para los pacientes" % hb)
            sin_desborde(pa, "agenda del panel 390 px"); pa.screenshot(path=CAP + "/cel-panel-agenda.png", full_page=True)
            pa.locator(".ag-bloq [data-ag=quitar]").tap(); pa.click(".ventana .v-pie >> text=Sí, quitar")
            expect(pa.locator(".ag-bloq")).to_have_count(0, timeout=8000)
            ok(sim("/?accion=horas&fecha=" + dia)["datos"] == libres_antes, "quitar bloqueo: las horas vuelven a quedar libres como antes")
            ir_sec(pa, "config"); expect(pa.locator("[data-k=citas_confirmar_solas]")).to_be_attached(timeout=8000)
            ok(not pa.is_checked("[data-k=citas_confirmar_solas]"), "confirmar solas: apagado por defecto")
            sin_desborde(pa, "configuración en el celular (390 px)")
            pa.check("[data-k=citas_confirmar_solas]"); pa.click("#btnGuardarConf"); expect(pa.locator("#aviso")).to_contain_text("Guardado", timeout=8000)
            conf = [x for x in sim("/_tabla?n=Configuracion") if x["clave"] == "citas_confirmar_solas"][0]
            ok(conf["valor"] == "sí", "confirmar solas: se guarda «sí» en la hoja")
            pa.goto(base + "cita.html"); expect(pa.locator("#cPronto")).to_be_visible(timeout=8000)
            pa.locator("#cProntoBtn").tap(); pa.check("#cAcepto"); pa.click("#cEnviar")
            expect(pa.locator("#listo")).to_contain_text("Cita confirmada", timeout=8000); ok(True, "confirmar solas: el paciente ve «¡Cita confirmada!»")
            for ancho in [320, 1280]:
                pa.set_viewport_size({"width": ancho, "height": 900}); pa.goto(base + "cita.html"); expect(pa.locator("#cDias .dia").first).to_be_visible(timeout=8000); pa.wait_for_timeout(300)
                sin_desborde(pa, "agenda %d px" % ancho); pa.screenshot(path=CAP + "/agenda-%d.png" % ancho, full_page=True)
            ok(not [e for e in errores if "404" not in e], "agenda fácil: sin errores de JavaScript " + str(errores[:3]))
            c.close()
            # ================= 1.4.1 · «Abierto ahora», «Mira el cambio» y «Visítanos» =================
            print("PÁGINA 1.4.1")
            def con_cambios(ctx, cambios):
                def r(route):
                    q = route.request.url.split("?", 1)[1] if "?" in route.request.url else ""
                    d = json.loads(urllib.request.urlopen("http://127.0.0.1:%d/?%s" % (SIM, q)).read())
                    if isinstance(d, dict) and isinstance(d.get("datos"), dict) and isinstance(d["datos"].get("config"), dict): d["datos"]["config"].update(cambios)
                    route.fulfill(status=200, content_type="application/json", body=json.dumps(d))
                ctx.route("https://script.google.com/**", r)
            for ancho in [320, 390, 1280]:
                c = nav.new_context(viewport={"width": ancho, "height": 900}, service_workers="block", has_touch=ancho < 800, is_mobile=ancho < 800); preparar(c); errores = []
                pa = c.new_page(); vigilar(pa, errores); pa.goto(base + "index.html")
                expect(pa.locator("#secCambio")).to_be_visible(timeout=8000)
                if ancho == 390:
                    ok(re.search(r"^(Abierto ahora · cierra a las \d\d:\d\d|Cerrado · abre (hoy|mañana|el \w+) a las \d\d:\d\d)$", pa.inner_text("#abiertoAhora").strip()) is not None, "abierto ahora: «%s»" % pa.inner_text("#abiertoAhora").strip())
                    chips = pa.locator(".cambio-chips button")
                    ok(chips.count() == 4, "mira el cambio: 4 tratamientos según los servicios del consultorio")
                    ok(pa.get_attribute("#cDespues", "src").endswith("caries-despues.webp"), "mira el cambio: empieza con caries, ya con foto")
                    pa.locator("#comparar").scroll_into_view_if_needed(); a = pa.evaluate("document.getElementById('cBarra').style.left"); pa.wait_for_timeout(900)
                    ok(pa.evaluate("document.getElementById('cBarra').style.left") != a, "1.4.3: la barra se mueve sola")
                    pa.fill("#cRango", "80"); ok(pa.evaluate("document.getElementById('cBarra').style.left") == "80%", "mira el cambio: también con el teclado (barra accesible)")
                    pos = lambda: pa.evaluate("document.getElementById('cBarra').style.left")
                    pa.wait_for_timeout(6800); ok(pos() != "80%", "1.4.3: a los 6 s vuelve a moverse sola")
                    pa.click("#cAuto"); a = pos(); pa.wait_for_timeout(700); ok(pos() == a and "Automático" in pa.inner_text("#cAuto"), "1.4.3: «Pasar a manual» la deja quieta")
                    pa.click("#cAuto"); a = pos(); pa.wait_for_timeout(700); ok(pos() != a, "1.4.3: «Automático» la vuelve a mover")
                    chips.nth(2).tap(); pa.wait_for_timeout(150)
                    ok(pa.get_attribute("#cDespues", "src").endswith("ortodoncia-despues.webp") and "Ortodoncia" in pa.inner_text(".cambio-txt h3"), "mira el cambio: cambiar a ortodoncia")
                    href = pa.get_attribute("#cambio a.b-cita", "href") or ""
                    ok(href.startswith("cita.html?s="), "mira el cambio: «Agendar este tratamiento» lleva a la cita con el servicio (%s)" % href)
                    pa.click("#cVer"); pa.wait_for_timeout(2100); ok(pa.evaluate("document.getElementById('cBarra').style.left") == "0%", "mira el cambio: «Ver la transformación» termina mostrando el después")
                    ok("no es un resultado real" in pa.inner_text("#cambio"), "mira el cambio: aviso de simulación")
                    pa.click("#cModo"); ok(pa.locator("#cLado img").count() == 2 and pa.is_visible("#cLado") and not pa.is_visible("#comparar"), "1.4.3: antes y después lado a lado")
                    sin_desborde(pa, "lado a lado %d px" % ancho); pa.locator("#secCambio").screenshot(path=CAP + "/lado-143-%d.png" % ancho)
                    pa.click("#cModo"); ok(pa.is_visible("#comparar") and not pa.is_visible("#cLado"), "1.4.3: vuelve a la barra")
                    pa.locator(".cambio-imagen").screenshot(path=CAP + "/barra-143-%d.png" % ancho)
                    pa.goto(base + href); expect(pa.locator("#cDias .dia").first).to_be_visible(timeout=8000)
                    ok("Ortodoncia" in pa.inner_text("#pServicio"), "mira el cambio: la cita llega con Ortodoncia elegida")
                    pa.goto(base + "index.html"); expect(pa.locator("#secVisitanos")).to_be_visible(timeout=8000)
                    ok("google.com/maps" in (pa.get_attribute("#visitanos iframe", "src") or "") and pa.is_visible("#visitanos a.boton"), "visítanos: mapa y «Cómo llegar»")
                    ok(not pa.is_visible("#mapa"), "visítanos: el mapa suelto de abajo ya no se repite")
                    pa.goto(base + "servicios.html"); expect(pa.locator("#secCambio")).to_be_visible(timeout=8000); ok(True, "servicios: también tiene «Mira el cambio»")
                    pa.goto(base + "index.html"); expect(pa.locator("#secCambio")).to_be_visible(timeout=8000)
                if ancho == 1280:
                    pa.locator("#comparar").scroll_into_view_if_needed(); caja = pa.locator("#comparar").bounding_box()
                    pa.mouse.move(caja["x"] + caja["width"] * .5, caja["y"] + caja["height"] * .5); pa.mouse.down()
                    pa.mouse.move(caja["x"] + caja["width"] * .2, caja["y"] + caja["height"] * .5, steps=6); pa.mouse.up()
                    ok(pa.evaluate("document.getElementById('cDespues').style.clipPath").startswith("inset(0px 0px 0px 2"), "mira el cambio: arrastrar con el dedo/ratón mueve la barra (%s)" % pa.evaluate("document.getElementById('cDespues').style.clipPath"))
                pa.wait_for_timeout(300); sin_desborde(pa, "inicio 1.4.1 %d px" % ancho); pa.screenshot(path=CAP + "/inicio-141-%d.png" % ancho, full_page=True)
                ok(not [e for e in errores if "404" not in e], "inicio 1.4.1 %d px: sin errores de JavaScript %s" % (ancho, errores[:3]))
                c.close()
            print("PRIVACIDAD 1.4.2")
            for ancho in [320, 1280]:
                c = nav.new_context(viewport={"width": ancho, "height": 900}, service_workers="block"); preparar(c); errores = []
                pa = c.new_page(); vigilar(pa, errores); pa.goto(base + "index.html"); expect(pa.locator("#legal a[href='privacidad.html']")).to_be_visible(timeout=8000)
                ok(True, "privacidad %d px: enlace «Política de privacidad completa» en el pie" % ancho)
                pa.click("#legal a[href='privacidad.html']"); expect(pa.locator("#privTexto h2").first).to_be_visible(timeout=8000)
                t = pa.inner_text("#privTexto")
                ok(pa.locator("#privTexto h2").count() == 12 and "Superintendencia de Protección de Datos Personales" in t and "dato de salud" in t and "representante legal" in t and "Versión PR-2" in t, "privacidad %d px: 12 puntos (responsable, datos de salud, menores, derechos, reclamo)" % ancho)
                ok("0991234567" in t.replace(" ", "") or "593991234567" in t, "privacidad %d px: contacto del consultorio sale solo del panel" % ancho)
                sin_desborde(pa, "privacidad %d px" % ancho); pa.screenshot(path=CAP + "/privacidad-%d.png" % ancho, full_page=True)
                ok(not [e for e in errores if "404" not in e], "privacidad %d px: sin errores de JavaScript %s" % (ancho, errores[:3]))
                c.close()
            c = nav.new_context(viewport={"width": 390, "height": 860}, service_workers="block"); preparar(c); con_cambios(c, {"mapa_embed": "", "mapa_enlace": "", "direccion": "Av. Prueba 123", "ciudad": "Quevedo"})
            pa = c.new_page(); pa.goto(base + "index.html"); expect(pa.locator("#secVisitanos")).to_be_visible(timeout=8000)
            src = pa.get_attribute("#visitanos iframe", "src") or ""
            ok(src.startswith("https://www.google.com/maps?q=") and "Quevedo" in urllib.parse.unquote(src) and "output=embed" in src, "visítanos: sin código de mapa, sale solo con la dirección")
            ok("maps/dir/?api=1&destination=" in (pa.get_attribute("#visitanos a.boton", "href") or ""), "visítanos: «Cómo llegar» arma la ruta solo")
            c.close()
            c = nav.new_context(viewport={"width": 390, "height": 860}, service_workers="block"); preparar(c); con_cambios(c, {"mapa_embed": "", "mapa_enlace": "https://www.google.com/maps/place/X/@-1.0225,-79.4632,17z"})
            pa = c.new_page(); pa.goto(base + "index.html"); expect(pa.locator("#secVisitanos")).to_be_visible(timeout=8000)
            ok("q=-1.0225%2C-79.4632" in (pa.get_attribute("#visitanos iframe", "src") or ""), "visítanos: con el vínculo de Google Maps usa el punto exacto")
            c.close()
            c = nav.new_context(viewport={"width": 390, "height": 860}, service_workers="block"); preparar(c); con_cambios(c, {"mapa_embed": "", "mapa_enlace": "", "direccion": ""})
            pa = c.new_page(); pa.goto(base + "index.html"); expect(pa.locator("#secCambio")).to_be_visible(timeout=8000); pa.wait_for_timeout(300)
            ok(not pa.is_visible("#secVisitanos") and not pa.is_visible("#mapa"), "visítanos: sin dirección no sale mapa")
            c.close()
            c = nav.new_context(viewport={"width": 390, "height": 860}, service_workers="block"); preparar(c)
            con_cambios(c, dict([("horario_%d" % d, "") for d in range(1, 8)]))
            pa = c.new_page(); pa.goto(base + "index.html"); expect(pa.locator("#secCambio")).to_be_visible(timeout=8000); pa.wait_for_timeout(300)
            ok(not pa.is_visible("#abiertoAhora"), "abierto ahora: sin horario no se muestra")
            c.close()
            nav.close()
    finally:
        web.terminate(); simp.terminate()
    print("\nNAVEGADOR: %d correctas, %d fallas" % (len(PASOS), len(FALLOS)))
    for f in FALLOS: print("  FALLA: " + f)
    sys.exit(1 if FALLOS else 0)

if __name__ == "__main__":
    main()
