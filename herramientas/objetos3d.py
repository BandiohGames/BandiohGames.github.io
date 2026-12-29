"""Los objetos de Your Floor, Sir? que giran en el sitio: modelos del juego en archivos chicos que sitio.js dibuja en 3D.
Lee ../Ascensorista/models/props/*.glb y escribe, por cada objeto, en img/3d/
  <nombre>.bin   4 enteros (vértices, triángulos, ancho y alto de la tela) · 10 enteros de 16 bits por vértice
                 (posición, normal, uv, luz, pieza que se mueve) · índices
  <nombre>.webp  la tela: la textura del juego, solo lo que usa el modelo, más una muestra por cada material liso
Uso: python herramientas/objetos3d.py"""
import io, json, os, struct
import numpy as np
from PIL import Image, ImageDraw

AQUI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JUEGO = os.path.join(os.path.dirname(AQUI), 'Ascensorista')
OBJETOS = {'mapache': 'mapache_peluche', 'ascensor': 'tienda_ascensor_mini', 'moai': 'tienda_moai', 'manivela': 'manivela'}
# lo que en el juego va en un modelo aparte: modelo, escala y punto desde donde crece (la perilla de madera de la manivela, como la pone scripts/cabina.gd)
SUELTAS = {'manivela': [('perilla', .97, (-.018, .15, 0))]}
PIEZAS = {'mov_cabina': 1, 'mov_peso': 2, 'mov_cable': 3, 'mov_cable_p': 4, 'mov_tijera': 5}   # las del ascensor en miniatura (sitio.js las mueve)
MEDIO = 10129   # el medio alto del mapache, en unidades del archivo: los demás se agrandan hasta verse de su porte


def leer(ruta):
    b = open(ruta, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]
    j, datos = json.loads(b[20:20 + n]), b[20 + n + 8:]

    def dato(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
        tipo, cuantos = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']], {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        x = np.frombuffer(datos, tipo, a['count'] * cuantos, v.get('byteOffset', 0) + a.get('byteOffset', 0))
        return x.reshape(-1, cuantos) if cuantos > 1 else x
    for nodo in j['nodes']:
        if 'mesh' not in nodo: continue
        for p in j['meshes'][nodo['mesh']]['primitives']:
            m = j['materials'][p['material']]; a = p['attributes']; v = dato(a['POSITION'])
            yield (m['name'], m['pbrMetallicRoughness'].get('baseColorFactor', [1, 1, 1])[:3], v + nodo.get('translation', [0, 0, 0]), dato(a['NORMAL']),
                   dato(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else np.zeros((len(v), 2)), dato(p['indices']).reshape(-1, 3), PIEZAS.get(nodo['name'], 0))


def exportar(nombre, modelo, partes=None):   # `partes`: las piezas ya leídas (la gorra, que arma animacion_ia/gorra3d.py)
    partes = partes or list(leer(os.path.join(JUEGO, 'models', 'props', modelo + '.glb')))
    for otro, porte, desde in SUELTAS.get(nombre, []):
        for mat, color, v, *resto in leer(os.path.join(JUEGO, 'models', 'props', otro + '.glb')): partes.append((mat, color, np.array(desde) + (v - desde) * porte, *resto))
    telas, lisos = {}, []
    for mat, color, v, n, uv, caras, pieza in partes:
        if mat[:3] in ('uv_', 'ax_'): telas.setdefault(mat[3:], []).append((uv, caras))
        elif mat not in [l[0] for l in lisos]: lisos.append((mat, color))
    # cada textura, recortada a lo que se usa y vacía donde ningún triángulo la toca
    hojas, y, ancho = {}, 0, 8
    for tela, usos in telas.items():
        im = Image.open(os.path.join(JUEGO, 'art', 'props', tela + '.png')).convert('RGBA'); w, h = im.size
        mascara = Image.new('L', im.size); d = ImageDraw.Draw(mascara)
        for uv, caras in usos:
            for c in caras:
                q = [(uv[k][0] * w, uv[k][1] * h) for k in c]; d.polygon(q, fill=255); d.line(q + q[:1], fill=255, width=3)
        x0, y0, x1, y1 = mascara.getbbox(); a = np.array(im); a[np.array(mascara) == 0] = 0
        a[a[..., 3] < 128] = 0; a[a[..., 3] >= 128, 3] = 255
        hojas[tela] = (Image.fromarray(a).crop((x0, y0, x1, y1)), x0, y0, y, w, h); y += y1 - y0; ancho = max(ancho, x1 - x0)
    muestra = {}
    if lisos:
        ancho = max(ancho, 8 * len(lisos))
        for i, (mat, color) in enumerate(lisos): muestra[mat] = (i * 8 + 4, y + 4, [round(255 * (c * 12.92 if c < .0031308 else 1.055 * c ** (1 / 2.4) - .055)) for c in color])
        y += 8
    hoja = Image.new('RGBA', (ancho, y))
    for im, x0, y0, en, w, h in hojas.values(): hoja.paste(im, (0, en))
    for x, en, color in muestra.values(): hoja.paste(tuple(color) + (255,), (x - 4, en - 4, x + 4, en + 4))
    todo = np.concatenate([p[2] for p in partes]); lo, hi = todo.min(0), todo.max(0); medio = (lo + hi) / 2
    # los que no son el mapache se agrandan: que el más alto o el más ancho al girar mida lo mismo que él
    escala = 60000 if nombre == 'mapache' else 1.12 * MEDIO / max((hi - lo)[1] / 2, np.hypot(todo[:, 0] - medio[0], todo[:, 2] - medio[2]).max())
    tablas, indices, van = [], [], 0
    for mat, color, v, n, uv, caras, pieza in partes:
        if mat in muestra: t = np.tile(muestra[mat][:2], (len(v), 1)).astype(float)
        else:
            im, x0, y0, en, w, h = hojas[mat[3:]]; t = uv * [w, h] - [x0, y0]; t = np.clip(t, 0, np.array(im.size) - .01) + [0, en]
        for lado in ((1, -1) if mat.startswith('ax_') else (1,)):   # lo recortado (la reja) se ve por los dos lados
            tablas.append(np.concatenate([(v - medio) * escala, n * 30000 * lado, t * 30, np.full((len(v), 1), 1500 if mat == 'linea' else 1000), np.full((len(v), 1), pieza)], 1))
            indices.append(caras[:, ::lado] + van); van += len(v)
    tabla = np.concatenate(tablas).round().astype('<i2'); unica, indice = np.unique(tabla, axis=0, return_inverse=True)
    caras = indice.reshape(-1)[np.concatenate(indices)].astype('<u2')
    ruta = os.path.join(AQUI, 'img', '3d', nombre)
    open(ruta + '.bin', 'wb').write(struct.pack('<4H', len(unica), len(caras), *hoja.size) + unica.tobytes() + caras.tobytes())
    hoja.save(ruta + '.webp', lossless=True, method=6)
    print('%-9s %5d vértices %5d triángulos, tela %s, %.1f + %.1f KB, 1 m = %d, centro %s' % (nombre, len(unica), len(caras), hoja.size, os.path.getsize(ruta + '.bin') / 1024, os.path.getsize(ruta + '.webp') / 1024, escala, medio.round(4)))


if __name__ == '__main__':
    os.makedirs(os.path.join(AQUI, 'img', '3d'), exist_ok=True)
    for nombre, modelo in OBJETOS.items(): exportar(nombre, modelo)
