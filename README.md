# Portafolio de Esteban Flores

Mi sitio personal: videojuegos, aplicaciones web y pixel art, en español e inglés.
Está publicado en **[bandiohgames.github.io](https://bandiohgames.github.io)**.

![Portada del sitio](img/og/index.jpg)

HTML, CSS y JavaScript sin frameworks. Los empapelados, las escenas y los objetos 3D salen de mis propios juegos.

## Qué mirar

- **3D sin tarjeta gráfica.** El mapache y el ascensor son modelos de *Your Floor, Sir?*. Los dibuja un código propio, triángulo por triángulo, en un canvas (`sitio.js`).
- **Filtro de tele.** La portada y los papeles se ven como en un televisor de tubo, y el texto queda limpio. Se apaga en «Efectos». La receta está en [`herramientas/RECETA-TUBO.md`](herramientas/RECETA-TUBO.md).
- **Dos idiomas en la misma página**, sin recargar.
- **Animaciones que se pueden apagar.** Parten apagadas si tu sistema pide menos movimiento.
- **Cifras de itch.io al día**, con GitHub Actions.

## Verlo en tu computador

Con Python 3 basta:

```
python herramientas/servir.py
```

Después abre <http://localhost:8080/>.

## Qué hay en cada parte

| Ruta | Contenido |
| --- | --- |
| `*.html` | Las páginas. Las genera un script que no está en este repositorio |
| `sitio.css`, `sitio.js` | Todo el estilo y todo el comportamiento |
| `herramientas/` | Servidor local, cabecera y pie comunes, empapelados y modelos 3D |
| `datos/itch.json` | Las cifras de itch.io, que se actualizan solas |
| `fuentes/` | Letras con licencia SIL Open Font License |
| `img/` | Imágenes y videos de los proyectos |

Decidí el diseño y Claude Code escribió el código. Los juegos y los dibujos son míos: si quieres usar algo, escríbeme desde el sitio.

## In English

My personal site: video games, web apps and pixel art, in Spanish and English. It uses plain HTML, CSS and JavaScript, with no frameworks. The 3D objects are drawn by the site's own code, with no graphics card. I made the design calls and Claude Code wrote the code. To run it locally: `python herramientas/servir.py`, then open <http://localhost:8080/>.
