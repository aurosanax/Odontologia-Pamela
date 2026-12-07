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

def sim(ruta):
    return json.loads(urllib.request.urlopen("http://127.0.0.1:%d%s" % (SIM, ruta)).read())

def preparar(ctx):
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
            ok(all("x=AKfycbPRUEBA_odontologia" in e and "n=consultoriopruebasonrisa" in e for e in enl) and not any("IAS-" in e for e in enl), "instalador: enlaces ?x=&n= sin la licencia")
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
            expect(pg.locator(".avisos-lista")).to_contain_text("WhatsApp")
            ok(pg.locator("#pestanas button").count() == 12, "panel dueño: 12 secciones (con Pacientes)")
            pg.screenshot(path=CAP + "/pc-panel-inicio.png", full_page=True)

            pg.click("[data-s=config]"); expect(pg.locator("#btnGuardarConf")).to_be_visible(timeout=8000)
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

            pg.click("[data-s=Resenas]"); pg.click("#btnNuevo")
            pg.fill("[data-c=nombre]", "Paciente Prueba R."); pg.fill("[data-c=texto]", "Atención muy amable y clara (reseña de prueba).")
            pg.click(".ventana >> text=Guardar"); expect(pg.locator("#aviso")).to_contain_text("Guardado", timeout=8000)
            pg.click("[data-s=Promociones]"); pg.click("#btnNuevo")
            pg.fill("[data-c=titulo]", "Limpieza + revisión"); pg.fill("[data-c=precio]", "25"); pg.fill("[data-c=descripcion]", "Promoción de prueba.")
            pg.set_input_files(".ventana input[type=file]", foto_prueba()); pg.click(".ventana >> text=Guardar foto")
            pg.wait_for_function("(document.querySelector('.ventana [data-c=foto]')||{}).value", timeout=8000)
            ok(pg.input_value(".ventana [data-c=foto]").startswith("https://drive.google.com/thumbnail"), "promoción: foto subida desde el formulario")
            pg.click(".ventana >> text=Guardar"); expect(pg.locator("#aviso")).to_contain_text("Guardado", timeout=8000)
            pg.click("[data-s=Servicios]"); pg.locator("#items [data-a=editar]").first.click()
            pg.fill("[data-c=precio]", "20"); pg.click(".ventana >> text=Guardar"); expect(pg.locator("#aviso")).to_contain_text("Guardado", timeout=8000)
            pg.locator("#items [data-a=borrar]").nth(5).click(); pg.click(".ventana >> text=Sí, a la papelera"); expect(pg.locator("#aviso")).to_contain_text("papelera", timeout=8000)
            pg.click("[data-s=papelera]"); pg.click("tbody [data-i='0']"); expect(pg.locator("#aviso")).to_contain_text("Restaurado", timeout=8000)
            ok(len(sim("/_tabla?n=Servicios")) == 6, "papelera: servicio eliminado y restaurado")
            pg.click("[data-s=usuarios]"); pg.click("#btnNuevoU")
            ok(pg.locator(".ventana .btn-ojo").count() == 1, "usuarios: ojito en la clave nueva")
            pg.fill("#uU", "secre"); pg.fill("#uN", "Secretaria Prueba"); pg.fill("#uC", "claveSecre1"); pg.click(".ventana >> text=Guardar")
            expect(pg.locator("#aviso")).to_contain_text("Usuario guardado", timeout=8000)
            pg.click("[data-s=bitacora]"); expect(pg.locator("#bFilas tr").first).to_be_visible(timeout=8000)
            ok(pg.locator("#bFilas tr").count() >= 8, "bitácora con registros (%d)" % pg.locator("#bFilas tr").count())
            pg.screenshot(path=CAP + "/pc-panel-bitacora.png", full_page=True)

            pg.goto(base + "index.html"); pg.wait_for_timeout(1500)
            ok(pg.is_visible("#fWa") and pg.is_visible("#secResenas") and pg.is_visible("#secPromos") and pg.is_visible("#redes") and pg.is_visible("#mapa") and pg.is_visible("#avisoGeneral"), "inicio: aparecen WhatsApp, reseña, promoción, redes, mapa y aviso")
            ok("wa.me/593991234567" in pg.get_attribute("#fWa", "href"), "inicio: botón de WhatsApp con el número del panel")
            pg.screenshot(path=CAP + "/pc-inicio-configurado.png", full_page=True)
            pg.goto(base + "servicios.html"); pg.wait_for_timeout(1200)
            ok("Desde $20" in pg.inner_text("#servicios"), "servicios: precio desde")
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
            expect(pg.locator("#cDias .opcion").first).to_be_visible(timeout=8000)
            pg.select_option("#cServicio", index=1)
            pg.locator("#cDias .opcion").nth(1).tap()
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
            pg.goto(base + "cita.html"); expect(pg.locator("#cDias .opcion").first).to_be_visible(timeout=8000)
            pg.locator("#cDias .opcion").nth(1).tap(); expect(pg.locator("#cHoras [data-h]").first).to_be_visible(timeout=8000)
            ok(hora not in [x.inner_text() for x in pg.locator("#cHoras [data-h]").all()], "cita: la hora tomada ya no aparece libre")

            pg.goto(base + "panel.html"); expect(pg.locator("#fIngreso")).to_be_visible(timeout=8000)
            pg.fill("#lUsuario", "secre"); pg.fill("#lClave", "claveSecre1"); pg.click("#btnIngresar")
            expect(pg.locator("#vApp")).to_be_visible(timeout=8000)
            ok(pg.locator("#pestanas button").count() == 4, "secretaria: solo Inicio, Citas, Pacientes y Mi clave")
            pg.click("[data-s=citas]"); pg.click("[data-f=proximas]")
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
            pg.click("[data-s=inicio]"); pg.click("#btnNueva")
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
            pg.click("[data-s=pacientes]")
            expect(pg.locator("#pLista")).to_contain_text("Paciente Prueba Celular", timeout=8000)
            pg.fill("#pBuscar", "0013"); ok(pg.locator("#pLista .cita").count() == 1, "pacientes: buscar por celular")
            pg.locator("#pLista [data-a=ver]").first.tap()
            expect(pg.locator(".ventana")).to_contain_text("10:30", timeout=8000)
            ok("Historial" in pg.inner_text(".ventana h3"), "pacientes: historial del paciente")
            pg.screenshot(path=CAP + "/cel-panel-pacientes.png"); pg.click(".ventana >> text=Cerrar")
            sin_desborde(pg, "panel pacientes")
            pg.click("#btnSalir"); expect(pg.locator("#fIngreso")).to_be_visible(timeout=6000)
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
                ok(len(q) == 1 and ("exec=" + urllib.parse.quote(URL_FALSA, safe="")) in q[0] and "version=1.3.0" in q[0], "licencia %s: pregunta a la tienda con SU /exec" % est); c.close()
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
            nav.close()
    finally:
        web.terminate(); simp.terminate()
    print("\nNAVEGADOR: %d correctas, %d fallas" % (len(PASOS), len(FALLOS)))
    for f in FALLOS: print("  FALLA: " + f)
    sys.exit(1 if FALLOS else 0)

if __name__ == "__main__":
    main()
