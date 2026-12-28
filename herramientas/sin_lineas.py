"""Quita de una captura de Your Floor, Sir? las líneas de barrido que grabó el filtro de televisor del juego, sin desenfocarla.
El filtro oscurece siempre las mismas filas: se mide cuánto pierde cada una (según la luz que hay ahí) y se le devuelve.
Uso:  python herramientas/sin_lineas.py entrada.webp salida.webp [periodo]        periodo en píxeles: 5 a 900 de alto, 4 a 720
      python herramientas/sin_lineas.py entrada.mp4 salida.mp4 4                  (necesita ffmpeg)"""
import subprocess, sys
import numpy as np
from PIL import Image

TRAMOS = 12


def medir(cuadros, n):
    """tabla[fila % n, canal, tramo de luz] = por cuánto multiplicar."""
    suma, peso = np.zeros((n, 3, TRAMOS)), np.zeros((n, 3, TRAMOS))
    for a in cuadros:
        a = a[:len(a) // n * n].astype(float)
        nucleo = np.ones(n) / n if n % 2 else np.r_[.5, np.ones(n - 1), .5] / n   # el promedio de una vuelta completa no tiene líneas
        m = len(nucleo) // 2
        medio = sum(k * a[i:len(a) - 2 * m + i] for i, k in enumerate(nucleo)); fila = a[m:len(a) - m]
        plano = np.abs(a[2 * m:] - a[:len(a) - 2 * m]) < 10   # solo zonas parejas: un borde del dibujo no es una línea
        for f in range(n):
            s = slice((f - m) % n, None, n)
            for c in range(3):
                v, w, ok = fila[s, :, c], medio[s, :, c], plano[s, :, c]
                t = np.clip(w[ok] * TRAMOS / 256, 0, TRAMOS - 1).astype(int)
                suma[f, c] += np.bincount(t, v[ok] - w[ok], TRAMOS); peso[f, c] += np.bincount(t, minlength=TRAMOS)
    dif = suma / np.maximum(peso, 1); dif[peso < 400] = np.nan
    centros = (np.arange(TRAMOS) + .5) * 256 / TRAMOS
    for f in range(n):
        for c in range(3):
            ok = ~np.isnan(dif[f, c]); dif[f, c] = np.interp(centros, np.r_[0, centros[ok]], np.r_[0, dif[f, c][ok]])
    return centros, dif


def limpiar(a, centros, dif):
    n, s = len(dif), a.astype(float)
    for f in range(n):
        for c in range(3):
            x = np.r_[0, centros]; y = np.r_[0, dif[f, c]]
            v = s[f::n, :, c]; s[f::n, :, c] = np.interp(v, np.maximum.accumulate(x + y), x)   # de lo que se ve a lo que había
    return np.clip(s.round(), 0, 255).astype('uint8')


def cuadros(ruta, w, h):
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', ruta, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    while len(d := p.stdout.read(w * h * 3)) == w * h * 3:
        yield np.frombuffer(d, 'uint8').reshape(h, w, 3)


if __name__ == '__main__':
    de, a, n = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 5
    if de.endswith('.mp4'):
        w, h, fps = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', de], capture_output=True, text=True).stdout.strip().split(',')
        w, h = int(w), int(h)
        tabla = medir((q for i, q in enumerate(cuadros(de, w, h)) if i % 20 == 0), n)
        s = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', fps, '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', a], stdin=subprocess.PIPE)
        for q in cuadros(de, w, h):
            s.stdin.write(limpiar(q, *tabla).tobytes())
        s.stdin.close(); s.wait()
    else:
        im = np.asarray(Image.open(de).convert('RGB'))
        Image.fromarray(limpiar(im, *medir([im], n))).save(a, quality=84, **({'method': 6} if a.endswith('webp') else {}))
