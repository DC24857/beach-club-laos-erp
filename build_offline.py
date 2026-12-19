#!/usr/bin/env python3
"""
Genera una versión COMPLETAMENTE OFFLINE de Beach Club Laos ERP.
Todo se inlinea en un solo HTML: Tailwind, Chart.js, jsPDF, fuentes, CSS, JS.
Se puede abrir con doble clic desde file:// en cualquier dispositivo.
"""
import io
import os
import re
import base64

ROOT = os.path.dirname(os.path.abspath(__file__))
OFFLINE_DIR = os.path.join(ROOT, 'offline-build')
OUT_DIR = os.path.join(ROOT, 'offline')
OUT_HTML = os.path.join(OUT_DIR, 'index.html')

def leer(ruta):
    return io.open(os.path.join(ROOT, ruta), encoding='utf-8').read()

def leer_offline(ruta):
    return io.open(os.path.join(OFFLINE_DIR, ruta), encoding='utf-8').read()

def leer_binario(ruta):
    with open(os.path.join(OFFLINE_DIR, ruta), 'rb') as f:
        return f.read()

def main():
    # 1. Leer HTML original
    src = leer('index.html')
    head = re.search(r'<head>(.*?)</head>', src, re.S).group(1)
    body = re.search(r'<body[^>]*>(.*?)</body>', src, re.S).group(1)

    # 2. CSS local en línea
    css = leer('assets/css/app.css')
    head = head.replace('<link rel="stylesheet" href="assets/css/app.css">',
                        '<style>\n' + css + '\n</style>')

    # 3. Quitar manifest (no aplica en file://)
    head = re.sub(r'<link rel="manifest"[^>]*>', '', head)

    # Eliminar preconnect y fonts de Google
    head = head.replace('<link rel="preconnect" href="https://fonts.googleapis.com">', '')
    head = head.replace('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="">', '')
    head = head.replace('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>', '')
    head = re.sub(r'<link href="https://fonts\.googleapis\.com/css2[^>]*rel="stylesheet">', '', head)

    # 4. Reemplazar CDNs por versiones inlineadas

    # Tailwind
    tailwind_js = leer_offline('tailwind.js')
    head = head.replace('<script src="https://cdn.tailwindcss.com"></script>',
                        '<script>\n' + tailwind_js + '\n</script>')

    # Chart.js
    chart_js = leer_offline('chart.js')
    head = head.replace('<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>',
                        '<script>\n' + chart_js + '\n</script>')

    # jsPDF
    jspdf_js = leer_offline('jspdf.js')
    head = head.replace('<script src="https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js"></script>',
                        '<script>\n' + jspdf_js + '\n</script>')

    # 5. Fuentes: añadir estilo para forzar fuentes del sistema (más ligero que descargar fuentes)
    system_fonts_css = '''
    <style>
      /* Fallbacks de sistema para uso offline - sin descargas externas */
      :root {
        --font-sans: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        --font-display: Georgia, "Times New Roman", serif;
      }
      .font-sans { font-family: var(--font-sans) !important; }
      .font-display { font-family: var(--font-display) !important; }
      body { font-family: var(--font-sans); }
      .font-display { font-family: var(--font-display); }
    </style>'''
    head = head.replace('</head>', system_fonts_css + '\n</head>')

    # 6. Favicon e iconos: ya son data:uris o relativos, funcionan en file://
    # Los iconos PWA en ../assets/ no existirán en file://, pero el data:uri del favicon sí

    # 7. JS local en línea (mismo orden que el original)
    def inline_script(m):
        path = m.group(1)
        code = leer(path)
        assert '</script' not in code.lower(), path
        return '<script>\n/* ' + path + ' */\n' + code + '\n</script>'

    body = re.sub(r'<script src="(assets/js/[^"]+)"></script>', inline_script, body)

    # 8. Service worker: versión vacía para file://
    sw_content = '/* Versión offline: no hay service worker en file:// */\n' \
                 "self.addEventListener('install', function () { self.skipWaiting(); });\n"

    # 9. Ensamblar página completa
    page = '<!DOCTYPE html>\n<html lang="es" class="dark scroll-smooth">\n<head>\n' + \
           head.strip() + '\n</head>\n<body class="min-h-screen text-slate-800 dark:text-slate-200 antialiased">\n' + \
           body.strip() + '\n</body>\n</html>'

    # 10. Escribir salida
    if not os.path.isdir(OUT_DIR):
        os.makedirs(OUT_DIR)
    io.open(OUT_HTML, 'w', encoding='utf-8').write(page)

    print(f'✅ Escrito: {OUT_HTML} ({len(page):,} bytes / {len(page)/1024:.1f} KB)')
    print(f'   Ábrelo con doble clic desde cualquier dispositivo (file://)')

if __name__ == '__main__':
    main()