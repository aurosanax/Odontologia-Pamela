# Reglas de trabajo · ODONTOLOGIA (plantilla de consultorio)

- Trabajo antirregresivo: analizar en modo lectura, simular y probar antes de entregar; informe corto (líneas antes/después).
- Subir a GitHub solo con autorización del dueño y con TODAS las pruebas en verde: `node --test tests/*.test.js` y `python3 tests/navegador.py`.
- Al agregar un cliente en SITIOS_CLINICAS: `node herramientas/revisar-clinicas.js` debe salir bien (sitios y hojas sin repetir) antes de publicar.
- `tests/navegador.py` se corre con fecha fija para que no dependa del día del mes: `SIM_AHORA=2026-12-07T08:00:00-05:00 python3 tests/navegador.py`.
- Respaldo antes de cambiar la rama principal (rama `respaldo/...`).
- La hoja se lee POR NOMBRE de columna (fila 1). Nunca por posición. Títulos y nombres de pestaña fijos. Al actualizar, solo se agregan columnas faltantes al final.
- El proyecto de Apps Script se llama «ODONTOLOGIA PAMELA»: no se cambia el nombre.
- Seguridad: hash SHA-256 + sal, token con vencimiento, roles en CADA acción, bitácora. Avisar y registrar; no bloquear el trabajo.
- Ojito en todos los campos de clave (js/ojo.js). Sin prompt().
- Textos protegidos contra fórmulas. Fotos WebP + versión -640.
- Nunca usar la palabra prohibida d-e-m-o: usar «prueba». Datos de prueba con nombres ficticios. Sin reseñas inventadas.
- Las mejoras deben funcionar solas al pegar y publicar, sin pasos manuales extra.
- Versionar pantalla (js/config.js VERSION), script (VERSION en Codigo.gs) y caché (sw.js) juntos.
