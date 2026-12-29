"""Bloques que se repiten en todas las páginas (cabecera y pie; el pie lleva el contacto).
Se editan AQUÍ y se copian a cada página entre sus marcas <!--comun:x--> ... <!--/comun:x-->.
Uso: python herramientas/comun.py"""
import io, os, re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# página -> (sección activa del menú, correo de contacto)
PAGINAS = {
    'index.html': ('inicio', None),
    '404.html': ('inicio', None),
    'juegos.html': ('juegos', 'bandioh.games@gmail.com'),
    'rezago.html': ('juegos', 'bandioh.games@gmail.com'),
    'floor.html': ('juegos', 'bandioh.games@gmail.com'),
    'envivo.html': ('juegos', 'bandioh.games@gmail.com'),
    'web.html': ('web', 'esteban.flores.dio@gmail.com'),
    'fittracker.html': ('web', 'esteban.flores.dio@gmail.com'),
    'quila.html': ('web', 'esteban.flores.dio@gmail.com'),
    'hublab.html': ('web', 'esteban.flores.dio@gmail.com'),
    'portafolio.html': ('web', 'esteban.flores.dio@gmail.com'),
    'pixel.html': ('pixel', 'bandioh.pixelart@gmail.com'),
}

MENU = [('web', 'web', 'Web'),
        ('juegos', 'juegos', '<span lang="es">Juegos</span><span lang="en">Games</span>'),
        ('pixel', 'pixel', 'Pixel art'),
        ('contacto', '#contacto', '<span lang="es">Contacto</span><span lang="en">Contact</span>')]


AJUSTES = ('<button class="tubo" type="button" aria-pressed="true"><span lang="es">Filtro de tele: <span class="si">sí</span><span class="no" hidden>no</span></span><span lang="en">TV filter: <span class="si">on</span><span class="no" hidden>off</span></span></button>\n'
           '      <button class="animaciones" type="button" aria-pressed="true"><span lang="es">Animaciones: <span class="si">sí</span><span class="no" hidden>no</span></span><span lang="en">Animations: <span class="si">on</span><span class="no" hidden>off</span></span></button>')
# mi nombre en la barra, letra por letra: cada una entra un poco después que la anterior (sitio.css, .yo)
YO = ''.join('<i><b>%s</b></i>' % l for l in 'ESTEBANFLORES')


def cabecera(activa):
    enlaces = '\n'.join('    <a href="%s"%s>%s</a>' % (href, ' aria-current="page"' if clave == activa else '', txt)
                        for clave, href, txt in MENU)
    return ('<a class="saltar-a" href="#contenido"><span lang="es">Ir al contenido</span><span lang="en">Skip to content</span></a>\n'
            '<header class="cab"><div class="ancho">\n'
            '  <a class="marca" href="./"><img src="img/mapache_barra.svg" width="64" height="64" alt="Inicio" data-alt-en="Home"><img class="letras" src="img/marca_letras.svg" width="752" height="256" alt="bandioh games" data-alt-en="bandioh games"></a>\n'
            '  <a class="yo" href="./" tabindex="-1" aria-label="Esteban Flores, inicio" data-aria-label-en="Esteban Flores, home">' + YO + '</a>\n'
            '  <nav aria-label="Principal" data-aria-label-en="Main">\n' + enlaces + '\n  </nav>\n'
            '  <button class="idioma" type="button"><span lang="es"><span lang="en-US">En<span class="resto">glish</span></span></span><span lang="en"><span lang="es-CL">Es<span class="resto">pañol</span></span></span></button>\n'
            '  <details class="efectos"><summary><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 2l5 5 5-5M3 7h18v13H3zM6 10h9v7H6zM18 11h.01M18 14h.01"/></svg><span lang="es">Efectos</span><span lang="en">Effects</span></summary>\n'
            '    <div class="ajustes">' + AJUSTES + '</div></details>\n'
            '</div></header>')


RED = {
    'linkedin': ('https://linkedin.com/in/esteban-flores-pizarro', 'LinkedIn'),
    'github': ('https://github.com/BandiohGames', 'GitHub'),
    'itch': ('https://bandioh-games.itch.io', 'itch.io'),
    'youtube': ('https://www.youtube.com/@Bandiohgames', 'YouTube'),
    'tiktok': ('https://www.tiktok.com/@bandioh.games', 'TikTok'),
    'instagram': ('https://www.instagram.com/bandioh.games', 'Instagram'),
}
def icono(red):
    """El dibujo oficial de la red (img/redes), del color del texto. El nombre va siempre al lado."""
    archivo = {'itch': 'itchdotio'}.get(red, red)
    svg = io.open(os.path.join(RAIZ, 'img', 'redes', archivo + '.svg'), encoding='utf-8').read()
    return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">%s</svg>' % ''.join(re.findall(r'<path[^>]*?/>', svg))


# cada sección muestra solo las redes que le corresponden
REDES_DE = {
    'inicio': ['linkedin', 'github', 'itch', 'youtube', 'tiktok', 'instagram'],
    'juegos': ['itch', 'youtube', 'tiktok', 'instagram', 'linkedin'],
    'web': ['github', 'linkedin'],
    'pixel': ['linkedin'],
}
TRABAJO, JUEGOS, PIXEL = 'esteban.flores.dio@gmail.com', 'bandioh.games@gmail.com', 'bandioh.pixelart@gmail.com'
CVS = [('Web', 'cv/CV_Esteban_Flores_Web.pdf', 'Web', 'cv/CV_Esteban_Flores_Web_Developer.pdf'),
       ('Videojuegos', 'cv/CV_Esteban_Flores_Videojuegos.pdf', 'Games', 'cv/CV_Esteban_Flores_Game_Developer.pdf'),
       ('Datos y soporte TI', 'cv/CV_Esteban_Flores_Datos.pdf', 'Data and IT support', 'cv/CV_Esteban_Flores_Data_IT.pdf')]


def pie(correo, activa):
    """El pie es también el contacto: el correo de la sección, los currículums, las redes y quién soy."""
    principal = correo or TRABAJO
    fuera = ' target="_blank" rel="noopener"'
    cvs = ''.join('        <li><a lang="es" href="%s"%s>%s</a><a lang="en" href="%s"%s>%s</a></li>\n' % (pes, fuera, es, pen, fuera, en)
                  for es, pes, en, pen in CVS)
    redes = ''.join('        <li><a href="%s"%s>%s%s</a></li>\n' % (RED[k][0], fuera, icono(k), RED[k][1]) for k in REDES_DE[activa])
    if activa == 'inicio':
        tercera = ('      <h2><span lang="es">Otros correos</span><span lang="en">Other addresses</span></h2>\n      <ul>\n'
                   '        <li><a href="mailto:%s">%s</a> <small lang="es">juegos y prensa</small><small lang="en">games and press</small></li>\n'
                   '        <li><a href="mailto:%s">%s</a> <small>pixel art</small></li>\n      </ul>\n' % (JUEGOS, JUEGOS, PIXEL, PIXEL))
    else:
        tercera = ('      <h2>Esteban Flores</h2>\n      <ul>\n'
                   '        <li lang="es">Analista Programador titulado de INACAP, en Santiago de Chile.</li>\n'
                   '        <li lang="en">Higher-level technical degree in programming from INACAP, based in Santiago, Chile.</li>\n'
                   '        <li><a href="./#sobre"><span lang="es">Sobre mí</span><span lang="en">About me</span></a></li>\n'
                   '        <li><a href="./#ia"><span lang="es">Cómo trabajo con IA</span><span lang="en">How I work with AI</span></a></li>\n      </ul>\n')
    return ('<footer class="pie" id="contacto"><div class="ancho">\n'
            '    <div class="escribe"><h2><span lang="es">Escríbeme</span><span lang="en">Email me</span></h2>\n'
            '      <a href="mailto:%s">%s</a></div>\n' % (principal, principal) +
            '    <div class="col">\n      <h2><span lang="es">Currículum en PDF</span><span lang="en">Résumé (PDF)</span></h2>\n      <ul>\n' + cvs + '      </ul>\n    </div>\n'
            '    <div class="col">\n      <h2><span lang="es">En línea</span><span lang="en">Online</span></h2>\n      <ul class="en-dos">\n' + redes + '      </ul>\n    </div>\n'
            '    <div class="col">\n' + tercera + '    </div>\n'
            '    <div class="base"><span>© 2026 Esteban Flores Pizarro, bandioh games</span>\n'
            '      <span class="ajustes">' + AJUSTES + '</span></div>\n'
            '</div></footer>')


def poner(html, nombre, bloque):
    patron = re.compile(r'<!--comun:%s-->.*?<!--/comun:%s-->' % (nombre, nombre), re.S)
    if not patron.search(html):
        raise SystemExit('falta la marca comun:%s' % nombre)
    return patron.sub(lambda m: '<!--comun:%s-->\n%s\n<!--/comun:%s-->' % (nombre, bloque, nombre), html)


import hashlib


def huella(archivo):
    return '%s?v=%s' % (archivo, hashlib.md5(open(os.path.join(RAIZ, archivo), 'rb').read()).hexdigest()[:8])


def tiras(texto):
    """Las hojas de sprites llevan huella: si una cambia de medidas y el navegador guarda la vieja, los dibujos salen cortados."""
    return re.sub(r'(img/pixel/tiras/\w+\.png)(?:\?v=[0-9a-f]+)?', lambda m: huella(m.group(1)), texto)


def versionar(html):
    def marca(m):
        return '%s="%s"' % (m.group(1), huella(m.group(2)))
    html = tiras(html)
    return re.sub(r'(href|src)="(sitio\.css|sitio\.js)(?:\?v=[0-9a-f]+)?"', marca, html)


hoja = os.path.join(RAIZ, 'sitio.css')   # antes que las páginas, que llevan la huella de esta hoja
css = io.open(hoja, encoding='utf-8').read()
if tiras(css) != css:
    io.open(hoja, 'w', encoding='utf-8', newline='\n').write(tiras(css))

for pagina, (activa, correo) in PAGINAS.items():
    ruta = os.path.join(RAIZ, pagina)
    html = io.open(ruta, encoding='utf-8').read()
    html = poner(html, 'cabecera', cabecera(activa))
    html = poner(html, 'pie', pie(correo, activa))
    html = versionar(html)
    io.open(ruta, 'w', encoding='utf-8', newline='\n').write(html)
    print('ok', pagina)
