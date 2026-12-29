# La gorra de Juegos

La gorra que gira en Juegos es un modelo, no un video: `gorra3d.py` lo arma y `sitio.js` lo dibuja. Usa la misma carpeta de trabajo que `gorra.py`:

    blender --background --factory-startup --python herramientas/animacion_ia/gorra3d.py -- <trabajo> <piezas.json>
    python herramientas/animacion_ia/gorra3d.py <piezas.json>

## El video anterior

`gorra.py` se ejecuta con Blender 5.2 sobre una carpeta de trabajo que tiene copias de tres archivos de Your Floor, Sir?: `glb/gorra.glb`, `tex/props/uniforme.png` y `HotelHUD.ttf`.
Guarda 216 cuadros a 20 por segundo. Las letras están dentro del video, así que hay uno por idioma (`en`) y otro cuadrado para el celular (`chico`).

    blender --background --factory-startup --python gorra.py -- <trabajo> <salida> 0 216 [en] [chico]
    ffmpeg -framerate 20 -i <salida>/f_%04d.jpg -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -movflags +faststart -an img/ia/gorra_es.mp4

Los nombres son `gorra_es`, `gorra_en`, `gorra_chico_es` y `gorra_chico_en`. La imagen fija de cada uno es el cuadro 190.
Los anillos son una reconstrucción de la primera versión, que no quedó guardada. La gorra es la del juego.

## La anterior: el macetero

`toma.gd` se ejecuta con Godot 4.6 dentro del proyecto de Your Floor, Sir? (hereda de `tools/capturas/itch.gd`; no escribe nada ahí) y guarda 408 cuadros.
`DESDE` y `HASTA` parten la toma en trozos que se pueden generar a la vez.

    cd Ascensorista
    SAL=<carpeta> NOM=viaje CADA=1 DESDE=0 HASTA=407 godot --path . --fixed-fps 30 --audio-driver Dummy -s <ruta>/toma.gd
    ffmpeg -framerate 30 -i <carpeta>/f_%04d.jpg -vf scale=1280:720:flags=area -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p -movflags +faststart -an img/ia/macetero.mp4

La imagen fija, `img/ia/macetero.webp`, es el cuadro 195. Los rótulos no están en el video: son HTML, y `sitio.js` los muestra según el segundo.
