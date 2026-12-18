#!/usr/bin/env python3
"""
Genera la versión de UN SOLO ARCHIVO de la app y la publica en
`standalone/index.html`, que GitHub Pages sirve en:

    https://dc24857.github.io/beach-club-laos-erp/standalone/

Sirve para tres cosas:
  1. Abrir la app sin internet (copiando el archivo a una USB o enviándolo
     por correo) y abrirlo con doble clic (file://).
  2. Mandarle ese mismo archivo a un celular por WhatsApp o correo.
  3. Tener una copia de respaldo de la app completa en un solo archivo.

Para uso diario conviene la versión normal (la raíz del sitio), que además
se puede instalar como app (PWA) y funciona sin conexión.

Uso:  python3 build.py
"""
import io
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(ROOT, 'standalone')
OUT_HTML = os.path.join(OUT_DIR, 'index.html')
OUT_SW = os.path.join(OUT_DIR, 'sw.js')


def leer(ruta):
    return io.open(os.path.join(ROOT, ruta), encoding='utf-8').read()


def main():
    src = leer('index.html')
    head = re.search(r'<head>(.*?)</head>', src, re.S).group(1)
    body = re.search(r'<body[^>]*>(.*?)</body>', src, re.S).group(1)

    # --- CSS en línea --------------------------------------------------------
    css = leer('assets/css/app.css')
    head = head.replace('<link rel="stylesheet" href="assets/css/app.css">',
                        '<style>\n' + css + '\n</style>')

    # El manifiesto y los iconos viven en la raíz del sitio; en la copia de un
    # solo archivo no existen, así que se quitan para no dejar errores 404.
    head = re.sub(r'<link rel="manifest"[^>]*>', '', head)

    # Los pocos recursos que sí quedan (favicon, icono de iOS) se piden desde
    # la carpeta de al lado: ../assets/... funciona en GitHub Pages y también
    # cuando el archivo se abre directo desde el disco (file://).
    head = re.sub(r'(href|src)="assets/', r'\1="../assets/', head)

    # --- JS en línea (en el mismo orden que el HTML original) ----------------
    def inline_script(m):
        path = m.group(1)
        code = leer(path)
        assert '</script' not in code.lower(), path
        return '<script>\n/* ' + path + ' */\n' + code + '\n</script>'

    body = re.sub(r'<script src="(assets/js/[^"]+)"></script>', inline_script, body)

    page = head.strip() + '\n' + body.strip() + '\n'

    if not os.path.isdir(OUT_DIR):
        os.makedirs(OUT_DIR)
    io.open(OUT_HTML, 'w', encoding='utf-8').write(page)

    # Service worker vacío: la copia de un solo archivo no tiene archivos que
    # cachear. Existe sólo para que la app no intente registrar el sw.js de
    # la raíz y no deje un 404 en la consola.
    io.open(OUT_SW, 'w', encoding='utf-8').write(
        '/* Versión de un solo archivo: no hay nada que cachear. */\n'
        "self.addEventListener('install', function () { self.skipWaiting(); });\n"
    )

    print('escrito:', OUT_HTML, len(page), 'bytes')
    print('escrito:', OUT_SW)


if __name__ == '__main__':
    main()
