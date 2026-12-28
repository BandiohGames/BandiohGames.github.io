# Receta: el tubo de noche

Un efecto de televisor de tubo y cinta VHS que no pone una malla encima de la imagen. La luz es la protagonista: el fondo se comporta como
fósforo, y lo que importa (letras, fotos, objetos) queda limpio.

Dónde está: el papel en `herramientas/muros.py` (`tubo()`), el vidrio y el halo en `sitio.js` («EL TUBO»), y las capas en `sitio.css`.

Pasan por el vidrio: los papeles y la foto o el video de la portada. No pasan: el nombre, el texto, las demás fotos, los objetos ni los
botones. Las tintas planas llevan solo líneas muy tenues.

## Qué se imita y qué se deja fuera

| Rasgo real | Por qué pasaba | Qué hacemos |
|---|---|---|
| Líneas de barrido | El haz dibuja la imagen línea por línea; con más luz, el punto se ensancha y casi las cierra | Líneas en campana, que se ensanchan con la luz. Nunca llegan a negro |
| Máscara de fósforos | Una lámina con agujeros o rendijas separa el rojo, el verde y el azul | Se deja fuera: a este tamaño es la rejilla que molestaba |
| Halo | La luz rebota dentro del vidrio | Lo claro se derrama tibio, y cada foto alumbra el papel vecino |
| Persistencia | El fósforo tarda en apagarse | Se deja fuera (lo hacía la ola, sección 4) |
| Imagen curva | El vidrio era abombado | Solo la portada, agrandada lo justo: sin esquinas negras |
| Colores que no calzan | Los tres haces no llegan justo al mismo punto lejos del centro | Rojo y azul se separan hacia los lados |
| Color corrido del VHS | La cinta guarda el color con unas diez veces menos detalle que el brillo | El color se difumina hacia los lados y se corre a la derecha |
| Pérdida de pulso (tracking) | La cinta no pasa del todo pareja | Se deja fuera (lo hacía la ola, sección 4) |
| Parpadeo, nieve, imagen que rueda | Fallas del aparato | Se dejan fuera: son lo que cansa y marea |

## 1. El papel (se calcula una vez, no cuesta nada al navegar)

Sobre el dibujo agrandado ×2, en este orden:

1. Separar brillo y color. Brillo: difuminar 0,85 px de lado y 0,5 px de alto. Color: 9 px de lado, 1,2 px de alto, correr 5 px a la derecha, ×1,25.
2. Pasar a luz lineal (elevar a 2,2). Todo lo que sigue se suma ahí.
3. Dibujo = lo que supera al fondo. Sumar: dibujo × 0,55; un anillo de 5 px × (0,90 0,62 0,50); un anillo de 22 px × (1,10 0,60 0,55).
4. Líneas cada 4 px. Ancho de la campana: 1,25 px a oscuras, hasta 2,85 px con luz lineal 0,12 o más. Luz × (0,74 + 0,36 × campana).
5. Multiplicar para que el fondo vuelva a su color exacto. Medio nivel de ruido, para que el degradado no salga en franjas.
6. (Sin JavaScript) los costados se oscurecen 36 % en el 24 % de cada lado.
7. Las tintas planas (barra, fajas, botones y pie) llevan las mismas líneas cada 4 px, muy tenues: negro al 7 %.

## 2. El halo de las fotos (una vez por foto)

1. Achicar la foto a un punto cada 8 px, con 56 px de margen vacío.
2. Tres promedios seguidos de radio 2 (casi una campana de Gauss).
3. Color a todo brillo, con el verde × 0,92 y el azul × 0,88. Transparencia: brillo^0,8 × 84, con tope de 66 (de 255). Más que eso se ve exagerado.
4. Va detrás de la foto, estirado y suave.

## 3. El vidrio (la imagen entera, punto por punto)

Un lienzo a media resolución (puntos de 2 px; 1 px en celular).

**La regla: todo va pegado a la página, nada a la pantalla.** Con la curva y la ola fijas a la pantalla, al bajar el contenido se doblaba en
movimiento y mareaba. Ahora la imagen pasa entera, sin cambiar de forma.

- **Colores separados:** el rojo se lee a la izquierda y el azul a la derecha, `0,15 + 1,7·u²` puntos (`u`: de −1 a 1 desde el centro).
- **Líneas:** una fila sí y una no al 70 % de luz. Solo horizontales: con franjas verticales vuelve la rejilla.
- **Viñeta:** luz × `(1 − 0,28·u⁴)`, solo a los costados.
- **Curva, solo en la portada:** leer en `u · (1 + 0,07·v²) / 1,07` y `v · (1 + 0,1·u²) / 1,1`. La división la agranda lo justo para que las esquinas
  caigan en las esquinas: no se achican ni asoma negro.
- **Brillo (portada):** la imagen a 1/6, multiplicada por sí misma y por `#ffb482`, sumada en modo pantalla al 60 %.
- **Bajo la portada, un fundido:** en sus últimas 40 filas aparece el papel que sigue, con la fuerza `t²·(3 − 2t)`. Los demás papeles van separados por
  una franja lisa de 20 px, que dibuja el CSS encima del vidrio.

Para que corra sin tarjeta gráfica, la curva de la portada es una tabla que se calcula una vez por tamaño. La portada se procesa a 30 cuadros,
como su video. Si dibujar toma más de 13 ms de promedio, se apaga solo y queda el papel del CSS.

## 4. La ola de VHS (ya no está en el sitio: queda anotada para el juego)

Se quitó del portafolio porque un movimiento que vuelve solo distrae de la lectura.

`d` = cuántos puntos hace que pasó.

- Parte arriba de la página y la recorre a 300 px por segundo. Detrás viene otra cada 3600 px, o sea que por un mismo lugar pasa cada 12 segundos.
- **Dobla la imagen:** `c = exp(-d²/420)`. De lado: `7·c·cos(d/15)`. De alto: `6·c·sin(d/9)`.
- **Pierde el pulso:** ±2,5 puntos al azar por fila × `exp(-d²/60)`, 20 veces por segundo.
- **Deja el fósforo encendido:** luz × `1 + 0,2·exp(-d/14) + 0,3·exp(-d/62)`, y un velo de 9 (de 255) en la línea.

## 5. El temblor de PlayStation 1 (objetos 3D)

- **Por qué pasaba:** la consola calculaba con enteros y dibujaba cada vértice en un píxel entero, sin decimales. Al moverse el modelo, cada punta
  salta de píxel en píxel a su propio ritmo. Las texturas se estiraban sin contar la profundidad, y no había memoria de profundidad.
- **Cómo se simula:** proyectar el vértice, dividir por la profundidad, redondear X e Y a la cuadrícula de baja resolución y recién ahí dibujar.
  En un shader: `v.xy = round(v.xy / v.w * rejilla) / rejilla * v.w`, con la rejilla en la mitad de la resolución (320×240 → 160×120).
- **Para que no maree:** el temblor sale solo del movimiento. Un objeto quieto queda quieto, y la cámara nunca tiembla.

## Para que sea cómodo

- Nada parpadea. El límite de accesibilidad es de 3 destellos por segundo; aquí el filtro está quieto.
- Nada se mueve más de 5 segundos solo. Se apaga en «Efectos», en la barra, o al pie, y respeta «reducir movimiento».

## Para llevarlo a Your Floor, Sir? (idea, sin probar en el juego)

- El vidrio completo cabe en un shader de pantalla: es la misma cuenta de la sección 3, con `texture()` en vez de la tabla. Ahí no cuesta casi nada.
- El juego ya tiene curva y líneas en `tubo.gdshader`: lo nuevo es la curva sin bordes negros, los colores que se separan solo hacia los lados y la ola.
- Contar las líneas sobre la altura de la ventana y no sobre los píxeles del juego, y apagarlas si caben menos de 3 px por línea.
- La ola no va durante el juego. Sirve para momentos: encender una tele, cambiar de noche o abrir el menú.
