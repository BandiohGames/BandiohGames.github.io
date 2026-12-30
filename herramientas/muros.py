"""Los muros del sitio (img/muro/), hechos con el arte de Your Floor, Sir?

  papel de cada sala   los empapelados del catálogo del juego (art/cuarto/tapiz_*.png), teñidos con la paleta del proyecto
                       igual que en scripts/tapiz.gd: cada parte del dibujo con su color
  *_tubo               el mismo papel visto en un televisor de tubo con una cinta VHS (la receta está en tubo())
  trama                el paso de un color a otro entre dos secciones, tramado como en la PlayStation 1 (matriz de Bayer 4×4)

Para cambiar un color: editar SALAS y correr   python herramientas/muros.py
Necesita la carpeta del juego al lado de esta (../Ascensorista), Pillow y numpy."""
import json, os
import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JUEGO = os.path.join(os.path.dirname(AQUI), 'Ascensorista')
SALIDA = os.path.join(AQUI, 'img', 'muro')

# sala: (empapelado, colores de sus partes, cuánto se nota el dibujo a oscuras: 0 nada, 1 todo).
# El primer color es el fondo y tiene que ser el mismo --fondo de sitio.css.
SALAS = {
    'base':    ('gotico',    ['#191012', '#1d1216', '#3a2422', '#4a302a'], .34),
    'floor':   ('gotico',    ['#290e13', '#30121a', '#6b3a22', '#8a5a2a'], .24),
    'rezago':  ('rayas',     ['#262014', '#1b170f', '#4d3a1f'], .70),
    'envivo':  ('lotos',     ['#112c36', '#0d242d', '#26606d', '#3f7f88'], .30),
    'fit':     ('rayas',     ['#17161a', '#111014', '#33313a'], .70),
    'quila':   ('abanicos',  ['#082445', '#1b4f86', '#0e335f'], .40),
    'hublab':  ('follaje',   ['#0a281e', '#0f3528', '#1a4d3c'], .42),
    'pixel':   ('estrellas', ['#23253d', '#7a7fb4'], .24),
    'encargo': ('lotos',     ['#321712', '#29120e', '#5a2f22', '#7a4630'], .34),
    'bosque':  ('follaje',   ['#0f2a2c', '#15383a', '#1f5052'], .50),   # la cabecera de Chillotüm, en Pixel art
    'noche':   ('estrellas', ['#25103d', '#9a7ccb'], .24),
    'sobre':   ('lotos',     ['#12261f', '#0f2019', '#2f5546', '#6e5a34'], .28),
}
# alfombras del hotel, con su propio color bajado: (archivo de art/pasillo, el --fondo, cuánto se nota). Miden más que un papel: sitio.css lleva su --lado
ALFOMBRAS = {
    'suites':  ('alfombra_suites', '#250a0f', .30),   # la del fondo de la página de itch.io
}
GRECA = ['#2b1526', '#8a5570', '#8a5570']
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .5


def rgb(h):
    return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def guardar(im, nombre, **mas):
    ruta = os.path.join(SALIDA, nombre)
    im.save(ruta, **(mas or {'lossless': True, 'method': 6}))
    print('%-18s %4d×%-4d %5.1f KB' % (nombre, im.width, im.height, os.path.getsize(ruta) / 1024))


# EMPAPELADOS ----------------------------------------------------------------------------------------------------------
def tapiz(diseno, tonos, sombra):
    tabla = json.load(open(os.path.join(JUEGO, 'data', 'tapices.json'), encoding='utf-8'))['papel_' + diseno]
    tira = Image.open(os.path.join(JUEGO, 'art', 'cuarto', 'tapiz_papel_%s.png' % diseno)).convert('RGBA')
    lado, tonos = tira.width, [rgb(t) for t in tonos]
    # el juego guarda cada capa cabeza abajo y el motor la da vuelta al dibujarla: aquí hay que hacerlo a mano
    capas = [tira.crop((0, k * lado, lado, (k + 1) * lado)).transpose(Image.Transpose.FLIP_TOP_BOTTOM) for k in range(tira.height // lado)]   # la sombra y una máscara por mezcla
    im = Image.new('RGBA', (lado, lado))
    for mezcla, capa in zip(tabla['mezclas'], capas[1:]):
        c = [sum(t[j] * m for t, m in zip(tonos, mezcla)) + (1, .957, .871)[j] * mezcla[7] for j in range(3)]
        c = tuple(min(255, round(v * tabla['luz'] * 255)) for v in c)
        im.paste(Image.new('RGBA', im.size, c + (255,)), (0, 0), capa.getchannel('A').point(lambda a: 255 * (a > 127)))
    capas[0].putalpha(capas[0].getchannel('A').point(lambda a: round(a * sombra)))
    return Image.alpha_composite(im, capas[0]).convert('RGB')


def alfombra(archivo, fondo, nota):
    """El campo de la alfombra pasa a ser el --fondo de la sección; el dibujo conserva su color, bajado."""
    a = np.asarray(Image.open(os.path.join(JUEGO, 'art', 'pasillo', archivo + '.png')).convert('RGB')).astype(float) / 255
    a = np.array(fondo) + (a - np.median(a, (0, 1))) * nota
    return Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('uint8'))


def pocos_colores(im, n=24):
    return im.quantize(n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')


# EL TUBO --------------------------------------------------------------------------------------------------------------
LINEA = 4   # cada cuántos puntos se repite la línea de barrido: 144 líneas por papel, ninguna cortada en la unión


def borroso(a, sx, sy=0):
    """Desenfoque gaussiano que da la vuelta por los bordes: el papel se repite sin costura."""
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.fftfreq(a.shape[1])[None]
    g = np.exp(-2 * np.pi ** 2 * ((sx * fx) ** 2 + (sy * fy) ** 2))
    return np.stack([np.fft.ifft2(np.fft.fft2(a[..., k]) * g).real for k in range(a.shape[2])], -1)


def tubo(im, fondo):
    """El papel como luz de un tubo, no como una malla encima. Todo se suma en luz lineal."""
    a = np.asarray(im.resize((im.width * 2, im.height * 2), Image.Resampling.NEAREST)).astype(float) / 255
    # 1. la cinta: el brillo pierde un poco de filo; el color, que en VHS trae diez veces menos detalle, se corre a la derecha
    brillo = a @ np.array([.299, .587, .114]); color = a - brillo[..., None]
    a = borroso(brillo[..., None], .85, .5) + np.roll(borroso(color, 9, 1.2), 5, 1) * 1.25
    luz = np.clip(a, 0, 1) ** 2.2
    # 2. el vidrio: lo claro del dibujo se derrama alrededor, tibio (halación), en un anillo corto y otro largo
    dibujo = np.clip(luz - np.array(fondo) ** 2.2, 0, None)
    luz = luz + dibujo * .55 + borroso(dibujo, 5, 5) * [.9, .62, .5] + borroso(dibujo, 22, 22) * [1.1, .6, .55]
    # 3. el haz: cada línea es una campana, más ancha donde hay más luz. Nunca llega a negro
    y = (np.arange(a.shape[0]) % LINEA - (LINEA - 1) / 2)[:, None, None]
    ancho = 1.25 + 1.6 * np.clip(luz.max(-1, keepdims=True) / .12, 0, 1)
    haz = np.exp(-y ** 2 / (2 * ancho ** 2))
    luz *= .74 + .36 * haz
    # el fondo vuelve a ser el --fondo de la sección (si no, se nota la unión con la de al lado): la luz queda solo en el dibujo
    luz *= np.array(fondo) ** 2.2 / np.median(luz, (0, 1))
    # un pelo de ruido para que los degradados oscuros no salgan en franjas
    ruido = np.random.default_rng(1928).random(a.shape[:2] + (1,)) - .5
    return Image.fromarray(np.clip(np.clip(luz, 0, 1) ** (1 / 2.2) * 255 + ruido, 0, 255).round().astype('uint8'))


# TRAMA ----------------------------------------------------------------------------------------------------------------
def trama(filas=8):
    """Una máscara de 4 puntos de ancho: transparente arriba, llena abajo."""
    lleno = (np.arange(filas)[:, None] + .5) / filas > np.tile(BAYER, (filas // 4, 1)) + .5
    a = np.zeros((filas, 4, 4), 'uint8'); a[..., :3] = 255; a[..., 3] = lleno * 255
    guardar(Image.fromarray(a), 'trama.webp', lossless=True, exact=True)


if __name__ == '__main__':
    os.makedirs(SALIDA, exist_ok=True)
    for sala, (diseno, tonos, nota) in SALAS.items():
        fondo = rgb(tonos[0])
        apagados = ['#%02x%02x%02x' % tuple(round((f + (v - f) * nota) * 255) for f, v in zip(fondo, rgb(t))) for t in tonos]
        papel = pocos_colores(tapiz(diseno, apagados, .6))
        guardar(papel, sala + '.webp')
        guardar(tubo(papel, fondo), sala + '_tubo.webp', quality=82, method=6)
    for sala, (archivo, tono, nota) in ALFOMBRAS.items():
        papel = pocos_colores(alfombra(archivo, rgb(tono), nota))
        guardar(papel, sala + '.webp')
        guardar(tubo(papel, rgb(tono)), sala + '_tubo.webp', quality=82, method=6)
    # el guerrero griego: fondo liso y, al pie, solo la greca del papel griego del juego
    liso = Image.new('RGB', (288, 288), GRECA[0]); guardar(liso, 'griego.webp'); guardar(tubo(liso, rgb(GRECA[0])), 'griego_tubo.webp', quality=82, method=6)
    g = tapiz('griego', GRECA, 0).crop((0, 91, 288, 109)); m = g.convert('L').point(lambda v: 255 * (v > 60)); g = Image.new('RGBA', g.size, GRECA[1]); g.putalpha(m); guardar(g, 'greca.webp')
    trama()
