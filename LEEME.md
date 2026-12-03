# ODONTOLOGIA · Plantilla instalable de consultorio odontológico · v1.0.0

Página del consultorio con citas en línea, panel para el consultorio e instalador. Todo se configura desde el panel: no hace falta tocar el código.

## Qué trae
| Archivo | Para qué |
|---|---|
| `index.html` | Inicio del consultorio (portada, nosotros, servicios, promociones, reseñas, contacto, mapa). Lo vacío no se muestra. |
| `servicios.html` | Todos los servicios con precio desde y duración, y promociones vigentes. |
| `cita.html` | El paciente elige servicio, día y hora libre; recibe código y botón para avisar por WhatsApp. |
| `panel.html` | Panel: citas (confirmar, cambiar, cancelar, aviso por WhatsApp), servicios, especialidades, promociones, reseñas, configuración completa, imágenes, usuarios, papelera y bitácora. Instalable como app. |
| `instalar.html` | Comprueba la conexión, crea pestañas, columnas y el usuario dueño. |
| `herramientas/generador-paquete.html` | (Solo vendedor) Arma el ZIP para otro dentista con la dirección de SU script. |
| `servidor/Codigo.gs` | Script de Google (pegar completo en el Apps Script). |
| `js/config.js` | ÚNICO lugar que se edita: la dirección /exec. |

## Instalar (en Google Drive)
1. Carpeta **ODONTOLOGIA** y dentro la hoja **ODONTOLOGIA · Pamela · Base** (otro dentista: `ODONTOLOGIA · Nombre · Base`).
2. En la hoja: **Extensiones > Apps Script**. El proyecto se llama **ODONTOLOGIA PAMELA** (ese nombre no se cambia nunca).
3. Borra todo lo que trae (`myFunction`), pega completo `servidor/Codigo.gs` y **Guarda**.
4. **Implementar > Nueva implementación > Aplicación web** · Ejecutar como: **Yo** · Quién tiene acceso: **Cualquier usuario** · **Implementar** y autoriza los permisos.
5. Copia la dirección que termina en **/exec** y ponla en `js/config.js` (URL_SCRIPT).
6. Abre `tusitio/instalar.html`, revisa el diagnóstico y crea el usuario dueño (clave con ojito).
7. Entra a `tusitio/panel.html` > **Configuración**: WhatsApp, dirección, horario, fotos, colores y textos.

**Al actualizar el script:** pega el nuevo, Guarda e **Implementar > Gestionar implementaciones > Editar (lápiz) > Versión: Nueva versión**. Así la dirección /exec no cambia.

## Reglas de la hoja
- Pestañas: Configuracion, Servicios, Especialidades, Promociones, Resenas, Citas, Usuarios, Papelera, Bitacora.
- Las columnas se leen **por nombre** (fila 1): puedes moverlas de lugar y mover las pestañas. **No cambies los títulos** ni los nombres de las pestañas.
- Si falta una columna, el script la agrega sola al final. Si hay un título repetido, el panel avisa.

## Seguridad
- Claves con SHA-256 + sal (nunca se guardan en texto). Sesión con token que vence tras 6 horas sin uso. Cada acción del panel revisa sesión y rol (Dueño / Secretaria).
- Ojito en todas las claves. Sin ventanas `prompt()`.
- Textos protegidos contra fórmulas (`=`, `+`, `-`, `@`). Enlaces solo `https://` o imágenes propias.
- Avisos y bitácora en vez de bloqueos: tras muchos intentos fallidos seguidos se pide una pausa corta (configurable; 0 = sin pausa).

## Fotos
Se suben desde el panel. El navegador las comprime (WebP) y crea la versión de celular (-640) con vista previa antes de guardar. Se guardan en la carpeta **ODONTOLOGIA · Fotos** junto a la hoja.

## Pruebas (antes de subir cambios)
```
node --test tests/
python3 tests/navegador.py
```
Simulan el script real con hojas en memoria (columnas movidas, sesión, roles, fotos, papelera) y las páginas en celular y computadora.
