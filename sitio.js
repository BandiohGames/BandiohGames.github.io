// Direcciones limpias: quien llega con «.html» (un enlace viejo) ve la dirección sin él. GitHub Pages sirve las dos.
(function () {
  try {
    if (location.protocol === "https:" && /\.html$/.test(location.pathname)) {
      history.replaceState(history.state, "", location.pathname.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "") + location.search + location.hash);
    }
  } catch (e) {}
})();

// Idioma: ES por defecto; EN si el navegador está en otro idioma o si se eligió antes.
(function () {
  var html = document.documentElement;
  html.classList.add("js");
  // Sin animaciones: lo pide el sistema (reducir movimiento) o se apagó con el botón del pie
  var sinAnim = null;
  try { sinAnim = localStorage.getItem("animaciones") === "no"; } catch (e) {}
  if (sinAnim || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) html.classList.add("quieto");
  // El filtro de tele (solo en los papeles: nunca sobre letras, fotos ni objetos) se apaga al pie.
  try { html.classList.toggle("sin-tubo", localStorage.getItem("tubo") === "no"); } catch (e) {}

  // Precarga: al pasar el mouse por un enlace del sitio, la página siguiente se prepara antes del clic.
  // Solo navegadores que lo soportan; los demás lo ignoran.
  try {
    if (HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
      var reglas = document.createElement("script"); reglas.type = "speculationrules";
      reglas.textContent = JSON.stringify({ prerender: [{ where: { and: [{ href_matches: "/*" }, { not: { href_matches: "*.pdf" } }] }, eagerness: "moderate" }] });
      document.head.appendChild(reglas);
    }
  } catch (e) {}

  // Entre páginas hay un fundido corto (sitio.css, @view-transition). Sin animaciones, se salta.
  window.addEventListener("pagereveal", function (e) {
    if (!e.viewTransition || !html.classList.contains("quieto")) return;
    var vt = e.viewTransition;   // (al saltarla, sus promesas se rechazan: se atrapan para no ensuciar la consola)
    [vt.ready, vt.finished, vt.updateCallbackDone].forEach(function (pr) { if (pr && pr.catch) pr.catch(function () {}); });
    vt.skipTransition();
  });
  html.classList.add("js");
  var guardado = null;
  try { guardado = localStorage.getItem("idioma"); } catch (e) {}
  // el idioma preferido del navegador: cualquier español (es-CL, es-MX, es-ES…) en español; el resto, en inglés
  var nav = ((navigator.languages && navigator.languages[0]) || navigator.language || "es").slice(0, 2).toLowerCase();
  html.setAttribute("data-l", guardado || (nav === "es" ? "es" : "en"));
  html.lang = html.getAttribute("data-l");

  var tramo = function (p, a, b) { return Math.min(1, Math.max(0, (p - a) / (b - a))); };
  var mezcla = function (a, b, t) { return a + (b - a) * t; };
  // una página precargada no descarga lo pesado hasta que se muestra de verdad
  var alMostrar = function (f) { if (document.prerendering) document.addEventListener("prerenderingchange", f, { once: true }); else f(); };

  document.addEventListener("DOMContentLoaded", function () {
    var quieto = html.classList.contains("quieto");

    // los dos botones están en «Efectos», en la barra, y otra vez al pie
    document.querySelectorAll(".animaciones").forEach(function (bAnim) {
      bAnim.setAttribute("aria-pressed", quieto ? "false" : "true");
      bAnim.querySelectorAll(".si").forEach(function (e) { e.hidden = quieto; });
      bAnim.querySelectorAll(".no").forEach(function (e) { e.hidden = !quieto; });
      bAnim.addEventListener("click", function () {
        try { localStorage.setItem("animaciones", quieto ? "si" : "no"); } catch (e) {}
        location.reload();   // casi todo se arma al cargar: recargar es lo más simple y seguro
      });
    });
    var bTubos = document.querySelectorAll(".tubo"), pintarTubo = function () {
      var si = !html.classList.contains("sin-tubo");
      bTubos.forEach(function (b) {
        b.setAttribute("aria-pressed", si);
        b.querySelectorAll(".si").forEach(function (e) { e.hidden = !si; }); b.querySelectorAll(".no").forEach(function (e) { e.hidden = si; });
      });
    };
    pintarTubo();
    bTubos.forEach(function (bTubo) {
      bTubo.addEventListener("click", function () {
        var no = html.classList.toggle("sin-tubo"); try { localStorage.setItem("tubo", no ? "no" : "si"); } catch (e) {}
        pintarTubo(); prenderTubo();
      });
    });
    var efectos = document.querySelector(".efectos");
    if (efectos) {   // se cierra con Escape, con un clic afuera o al salir con el teclado
      document.addEventListener("click", function (e) { if (!efectos.contains(e.target)) efectos.open = false; });
      efectos.addEventListener("focusout", function (e) { if (e.relatedTarget && !efectos.contains(e.relatedTarget)) efectos.open = false; });
      efectos.addEventListener("keydown", function (e) { if (e.key === "Escape" && efectos.open) { efectos.open = false; efectos.querySelector("summary").focus(); } });
    }
    var TRAMA = [-4, 0, -3, 1, 2, -2, 3, -1, -3, 1, -4, 0, 3, -1, 2, -2];   // la matriz de tramado de la PlayStation 1
    // =====================================================================================================
    // EL TUBO (herramientas/RECETA-TUBO.md). El papel ya viene hecho (muros.py); aquí va lo que depende de la página.
    // 1. El halo: la luz de cada foto se derrama en el vidrio, o sea en el papel que la rodea. La foto se achica a unos
    //    pocos puntos, se difumina y queda de fondo detrás de ella: se calcula una vez y después no cuesta nada.
    // =====================================================================================================
    var HALO = 56, difuminar = function (d, w, h, radio) {   // tres promedios seguidos son casi una campana de Gauss
      var o = new Float32Array(d.length), pasar = function (de, a, n, salto, otras, brinco) {
        for (var f = 0; f < otras; f++) for (var c = 0; c < 4; c++) {
          var base = f * brinco * 4 + c, suma = 0, i;
          for (i = 0; i <= radio && i < n; i++) suma += de[base + i * salto * 4];
          for (i = 0; i < n; i++) {
            a[base + i * salto * 4] = suma / (2 * radio + 1);
            if (i + radio + 1 < n) suma += de[base + (i + radio + 1) * salto * 4];
            if (i - radio >= 0) suma -= de[base + (i - radio) * salto * 4];
          }
        }
      };
      for (var v = 0; v < 3; v++) { pasar(d, o, w, 1, h, w); pasar(o, d, h, w, w, 1); }
    };
    var alumbrar = function (caja) {
      var foto = caja.querySelector("img, video"); if (!foto) return;
      var halo = document.createElement("div"); halo.className = "halo"; halo.setAttribute("aria-hidden", "true");
      var pintar = function (im) {
        var an = foto.offsetWidth, al = foto.offsetHeight; if (!an || !al || !im.naturalWidth) return;
        try {
          var e = 8, m = HALO / e, w = Math.round(an / e) + 2 * m, h = Math.round(al / e) + 2 * m, l = document.createElement("canvas"), x = l.getContext("2d");   // un punto cada 8 px
          l.width = w; l.height = h; x.drawImage(im, m, m, w - 2 * m, h - 2 * m);
          var d = x.getImageData(0, 0, w, h), p = d.data, f = new Float32Array(p.length), i;
          for (i = 0; i < p.length; i += 4) { var a = p[i + 3] / 255; f[i] = p[i] * a; f[i + 1] = p[i + 1] * a; f[i + 2] = p[i + 2] * a; f[i + 3] = a; }
          difuminar(f, w, h, 2);
          for (i = 0; i < p.length; i += 4) {
            var k = Math.max(f[i], f[i + 1], f[i + 2], 1);   // el color, a todo brillo; cuánto alumbra va en la transparencia
            p[i] = f[i] / k * 255; p[i + 1] = f[i + 1] / k * 235; p[i + 2] = f[i + 2] / k * 225; p[i + 3] = Math.min(66, Math.pow(k / 255, 0.8) * 84);
          }
          x.putImageData(d, 0, 0); halo.style.backgroundImage = "url(" + l.toDataURL() + ")";
          if (!halo.parentNode) caja.appendChild(halo);
        } catch (err) {}   // (abierto como archivo suelto, el navegador no deja leer la foto)
      };
      var otra = caja.querySelector("[data-halo]");   // (la foto viene de YouTube y no se deja leer: alumbra una propia)
      if (otra) { var pr = new Image(); pr.onload = function () { pintar(pr); }; pr.src = otra.getAttribute("data-halo"); }
      else if (foto.tagName === "IMG") { foto.addEventListener("load", function () { pintar(foto); }); if (foto.complete) pintar(foto); }
      else if (foto.poster) { var im = new Image(); im.onload = function () { pintar(im); }; im.src = foto.poster; }
    };
    document.querySelectorAll(".vista:not(.vista-px), .foto, .figura:not(.peli), .tapa-medio:not(.telefonos), .peli-marco, .medio, .navegador").forEach(alumbrar);

    // =====================================================================================================
    // 2. El vidrio: un solo lienzo detrás del texto. Dibuja los papeles y la foto de la portada como los mostraría un televisor de
    //    tubo: líneas de barrido, colores que se separan hacia los lados y costados oscuros; la portada, además, curva y con el brillo
    //    derramado. Todo va pegado a la página, nada a la pantalla: al bajar, la imagen pasa entera, sin cambiar de forma (lo contrario
    //    marea). El nombre, el texto, las fotos y los botones no pasan por aquí.
    //    Va punto por punto con el procesador, sin WebGL. Quieto no gasta nada. Si el equipo no alcanza, queda el papel del CSS.
    // =====================================================================================================
    var CURVA_X = 0.07, CURVA_Y = 0.1, COLOR = 0.15, COLOR_BORDE = 1.7, LINEA = 0.7, VINETA = 0.28;
    var PASO = 288, MARGEN = 24, BORDE = 32;   // en puntos: el papel y lo que el lienzo sobra arriba y abajo (se ajusta a la pantalla: tabla) y a los lados
    var prenderTubo = function () {}, tela = document.querySelector("main");
    if (tela && window.Promise && window.ResizeObserver) (function () {
      var lienzo = document.createElement("canvas"), ctx = lienzo.getContext("2d", { alpha: false }), px, W, H, V, S, imagen, sale, sep, luz;
      var pozo, base, filas = 0, portada = null, papeles = {}, vivo = false, sucio = false, corre = false, cuentas = 0, gasto = 0, alto = 0, hecho = null, suelo = null;
      lienzo.className = "vidrio"; lienzo.setAttribute("aria-hidden", "true");
      var valor = function (e, n) { return getComputedStyle(e).getPropertyValue(n).trim(); };
      var hoja = function (w, h, lee) { var l = document.createElement("canvas"); l.width = w; l.height = h; return l.getContext("2d", { willReadFrequently: !!lee }); };
      var papel = function (e) {   // el papel de una sección, a la medida de los puntos
        var url = (valor(e, "--tubo").match(/url\(["']?([^"')]+)/) || [])[1];
        return papeles[url] = papeles[url] || new Promise(function (bien, mal) {
          var im = new Image(); im.onerror = mal; im.src = url;
          im.onload = function () { var n = im.width / 2, x = hoja(n, n); x.drawImage(im, 0, 0, n, n); bien(x.canvas); };   // (casi todos miden PASO; la alfombra, más)
        });
      };

      // LA TABLA: para cada columna, cuánto se separan sus colores y cuánta luz le queda (en las filas claras y en las oscuras)
      var tabla = function () {
        px = parseFloat(valor(html, "--px")) || 2; W = Math.ceil(tela.clientWidth / px); alto = innerHeight; V = Math.ceil(alto / px); MARGEN = Math.round(V * 0.7); hecho = null; H = V + 2 * MARGEN; S = W + 2 * BORDE;
        lienzo.width = W; lienzo.height = H; lienzo.style.width = W * px + "px"; lienzo.style.height = H * px + "px";
        imagen = ctx.createImageData(W, H); sale = new Uint32Array(imagen.data.buffer); sep = new Uint8Array(W); luz = [new Uint16Array(W), new Uint16Array(W)];
        for (var c = 0; c < W; c++) {
          var u = (c + 0.5) / W * 2 - 1, l = 256 * (1 - VINETA * Math.pow(u, 4));
          sep[c] = Math.round(COLOR + COLOR_BORDE * u * u); luz[0][c] = l; luz[1][c] = l * LINEA;
        }
      };

      // EL FUNDIDO entre la portada y el papel que sigue: SUBE filas donde el de abajo aparece de a poco. Los demás papeles no se tocan (sitio.css, LAS FICHAS)
      var SUBE = 40, asoma = function (n) { var t = (n + 0.5) / SUBE; return t * t * (3 - 2 * t); };

      var mezclar = function (d, o, e, q, z) {   // una fila de `e` sobre una de `d`, con la fuerza z
        z = Math.round(z * 256); var a = 256 - z;
        for (var c = 0; c < S; c++, o++, q++) { var v = d[o], w = e[q]; d[o] = 0xff000000 | ((v & 0xff00ff) * a + (w & 0xff00ff) * z >>> 8) & 0xff00ff | ((v & 0xff00) * a + (w & 0xff00) * z >>> 8) & 0xff00; }
      };

      // LA IMAGEN PLANA: cada papel, ya repetido a lo ancho; `base` dice dónde empieza cada fila de la página
      var armar = function () {
        var caja = tela.getBoundingClientRect(), fila = function (y) { return Math.round((y - caja.top) / px); }, total = Math.max(1, Math.round(caja.height / px));
        var partes = [{ de: 0, a: total, e: [tela] }];
        tela.querySelectorAll(".banda, .tapa, .sala, .friso, .mitades > *, .portada").forEach(function (e) {
          var r = e.getBoundingClientRect(); if (!r.height) return;
          var p = { de: fila(r.top), a: fila(r.bottom), e: [e], portada: e.classList.contains("portada"), corte: 0 }, antes = partes[partes.length - 1];
          if (antes.de === p.de && r.left > caja.left + 4) { antes.e.push(e); antes.corte = Math.round((r.left - caja.left) / px); antes.a = Math.max(antes.a, p.a); } else partes.push(p);
        });
        return Promise.all(partes.map(function (p) { return p.portada ? null : Promise.all(p.e.map(papel)); })).then(function (hojas) {
          var trozos = [], largo = 0, sitio = {}, B = new Int32Array(total);
          var meter = function (d) { var o = largo; trozos.push([d, o]); largo += d.length; return o; };
          portada = null; var orla = null;
          var fondos = partes.map(function (p, i) {
            if (p.portada) { portada = { de: p.de, h: p.a - p.de, e: p.e[0] }; portada.o = largo; largo += S * portada.h; return portada.o; }
            var clave = p.e.map(function (e) { return valor(e, "--tubo"); }).join() + p.corte; if (sitio[clave] !== undefined) return sitio[clave];
            var paso = hojas[i][0].width, x = hoja(S, paso);
            hojas[i].forEach(function (h, k) {
              var a = k ? p.corte : 0, b = p.e.length > 1 && !k ? p.corte : W; x.save(); x.beginPath(); x.rect(k ? BORDE + a : 0, 0, p.e.length > 1 && !k ? BORDE + b : S, paso); x.clip();
              for (var c = Math.round(BORDE + (a + b - paso) / 2) % paso - paso; c < S; c += paso) x.drawImage(h, c, 0);
              x.restore();
            });
            x.globalCompositeOperation = "lighter"; x.globalAlpha = 0.16; x.drawImage(x.canvas, 0, 0);   // lo que se llevan las líneas
            return sitio[clave] = meter(new Uint32Array(x.getImageData(0, 0, S, paso).data.buffer));
          });
          partes.forEach(function (p, i) { for (var y = Math.max(0, p.de); y < Math.min(total, p.a); y++) B[y] = fondos[i] + (p.portada ? y - p.de : (y - p.de) % hojas[i][0].width) * S; });
          var filaDe = function (o) { for (var k = 0; k < trozos.length; k++) if (o >= trozos[k][1] && o < trozos[k][1] + trozos[k][0].length) return trozos[k][0].subarray(o - trozos[k][1], o - trozos[k][1] + S); };
          partes.forEach(function (p, i) {
            if (i < 2 || p.portada || p.de < SUBE || !partes[i - 1].portada) return;
            orla = new Uint32Array(S * SUBE);   // sobre la portada se mezcla en cada cuadro: el video se mueve por debajo
            if (p.e[0].classList.contains("friso")) { orla.fill(0xff0c0a12); return; }   // el rótulo es liso (--noche): la portada se funde con ese color
            for (var n = 0; n < SUBE; n++) {
              var abajo = filaDe(fondos[i] + ((n - SUBE) % PASO + PASO) % PASO * S);
              orla.set(abajo, n * S);
            }
          });
          asentar(partes, caja); hecho = null;
          pozo = new Uint32Array(largo); trozos.forEach(function (t) { pozo.set(t[0], t[1]); }); base = B; filas = total;
          if (portada) { portada.orla = orla; portada.x = hoja(S, portada.h, true); portada.chica = hoja(Math.ceil(S / 6), Math.ceil(portada.h / 6)); curvar(); proyectar(); }
        });
      };

      // EL SUELO: los mismos papeles en CSS, debajo del lienzo. El navegador mueve la página sin esperar a este código: si un golpe de
      // rueda pasa de largo el lienzo, lo que asoma es este papel y no un corte.
      var asentar = function (partes, caja) {
        var s = document.createElement("div"); s.className = "suelo"; s.setAttribute("aria-hidden", "true");
        partes.forEach(function (p) { if (!p.portada) p.e.forEach(function (e) {
          var r = e === tela ? caja : e.getBoundingClientRect(), d = document.createElement("div");
          d.style.cssText = "left:" + (r.left - caja.left) + "px;width:" + r.width + "px;top:" + p.de * px + "px;height:" + (p.a - p.de) * px + "px;background-image:" + valor(e, "--tubo") + ";--lado-muro:" + (valor(e, "--lado-muro") || 288);
          s.appendChild(d);
        }); });
        if (suelo && suelo.parentNode) suelo.replaceWith(s); suelo = s;
      };

      // LA PORTADA: el cuadro del video (o la foto), con el brillo derramado y la sombra que sostiene el texto, curvo como un tubo. La curva se
      // agranda lo justo para que las esquinas caigan en las esquinas: no asoma ningún borde
      var curvar = function () {
        var P = portada, h = P.h, x = P.sombra = hoja(S, h), som = x.createLinearGradient(0, h, 0, 0), i = 0, caja = P.e.getBoundingClientRect(), n = P.e.querySelector("h1").getBoundingClientRect(), sobre = (caja.bottom - n.top) / caja.height, bajo = (caja.bottom - n.bottom) / caja.height;
        [[0.06, 0.95], [bajo, 0.78], [sobre, 0.56], [Math.min(0.98, sobre + 0.2), 0.12], [1, 0.3]].forEach(function (g) { som.addColorStop(g[0], "rgba(14, 7, 7, " + g[1] + ")"); });
        x.fillStyle = som; x.fillRect(0, 0, S, h);   // (parecida a .escena::after, pero sigue al nombre: en el celular cae sobre la lámpara)
        P.sale = new Int32Array(S * h);
        for (var f = 0; f < h; f++) for (var c = 0, v = (f + 0.5) / h * 2 - 1; c < S; c++, i++) {
          var u = (c + 0.5) / S * 2 - 1, a = u * (1 + CURVA_X * v * v) / (1 + CURVA_X), b = v * (1 + CURVA_Y * u * u) / (1 + CURVA_Y);
          P.sale[i] = Math.min(h - 1, Math.floor((b + 1) / 2 * h)) * S + Math.min(S - 1, Math.floor((a + 1) / 2 * S));
        }
      };
      var proyectar = function () {
        var P = portada, x = P.x, c = P.chica, v = P.e.querySelector("video"), im = P.e.querySelector("img"), de = v && v.classList.contains("anda") && v.readyState > 1 ? v : im, w = de.videoWidth || de.naturalWidth, h = de.videoHeight || de.naturalHeight;
        if (!w) return;
        var e = Math.max(S / w, P.h / h); x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; x.drawImage(de, (S - w * e) / 2, (P.h - h * e) * 0.3, w * e, h * e);
        c.globalCompositeOperation = "copy"; c.drawImage(x.canvas, 0, 0, c.canvas.width, c.canvas.height); c.globalCompositeOperation = "multiply"; c.drawImage(c.canvas, 0, 0); c.fillStyle = "#ffb482"; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
        x.globalCompositeOperation = "screen"; x.globalAlpha = 0.6; x.drawImage(c.canvas, 0, 0, S, P.h);   // el brillo: lo claro, difuminado y sumado
        x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
        x.drawImage(P.sombra.canvas, 0, 0);
        var plano = new Uint32Array(x.getImageData(0, 0, S, P.h).data.buffer), D = P.sale, O = P.o, n = plano.length;
        for (var i = 0; i < n; i++) pozo[O + i] = plano[D[i]];
        if (P.orla) for (i = Math.max(0, SUBE - P.h); i < SUBE; i++) mezclar(pozo, O + (P.h - SUBE + i) * S, P.orla, i * S, asoma(i));
        P.t = v ? Math.floor(v.currentTime * 30) : 0;
      };

      // Cada fila es siempre la misma (va pegada a la página): al bajar, lo ya dibujado se corre y solo se calculan las filas nuevas. Y mientras
      // quede bastante lienzo por delante no se toca nada.
      var pintar = function (arriba, f, hasta) {
        var P = pozo, D = sale, Z = sep, w = W, i = f * w;
        for (; f < hasta; f++) {
          var y = arriba + f, L = luz[y & 1], p = base[Math.max(0, Math.min(filas - 1, y))] + BORDE;
          for (var c = 0; c < w; c++, i++, p++) {
            var q = Z[c], k = L[c];
            D[i] = 0xff000000 | ((P[p + q] >> 16 & 255) * k & 0xff00) << 8 | (P[p] >> 8 & 255) * k & 0xff00 | (P[p - q] & 255) * k >> 8;
          }
        }
      };
      var dibujar = function (cuadro) {   // `cuadro`: el video de la portada cambió de imagen
        var t0 = performance.now(), arriba = Math.round((scrollY - tela.offsetTop) / px) - MARGEN, d = hecho === null ? H : arriba - hecho;
        var laPortada = function () { var de = Math.max(0, portada.de - hecho), a = Math.min(H, portada.de + portada.h - hecho); if (a > de) pintar(hecho, de, a); return [de, Math.max(0, a - de)]; };
        if (Math.abs(d) < MARGEN * 0.3) {
          if (!cuadro) return;
          var r = laPortada(); if (r[1]) ctx.putImageData(imagen, 0, 0, 0, r[0], W, r[1]);
        } else {
          if (Math.abs(d) >= H) pintar(arriba, 0, H);
          else if (d > 0) { sale.copyWithin(0, d * W); pintar(arriba, H - d, H); }
          else { sale.copyWithin(-d * W, 0, (H + d) * W); pintar(arriba, 0, -d); }
          hecho = arriba; if (cuadro) laPortada(); ctx.putImageData(imagen, 0, 0); lienzo.style.transform = "translateY(" + arriba * px + "px)";
        }
        // un equipo que no alcanza se queda con el papel del CSS, que no cuesta nada
        gasto += performance.now() - t0; if (++cuentas === 120) { if (gasto / 120 > 13) apagar(); cuentas = gasto = 0; }
      };

      // Solo se dibuja cuando algo cambió: la página se movió o el video de la portada pasó de cuadro
      var moviendo = 0, vuelta = function (t) {
        if (!vivo) { corre = false; return; }
        var v = portada && scrollY < (portada.de + portada.h) * px + tela.offsetTop ? portada.e.querySelector("video") : null, anda = v && !v.paused;
        if (anda && Math.floor(v.currentTime * 30) !== portada.t && t - moviendo > 120) { proyectar(); dibujar(true); }   // un cuadro nuevo del video (son 30 por segundo); mientras la página se mueve, espera
        if (sucio) { sucio = false; dibujar(); }
        if (anda) requestAnimationFrame(vuelta); else corre = false;
      };
      var pedir = function () { sucio = true; if (vivo && !corre) { corre = true; requestAnimationFrame(vuelta); } };

      var turno = 0, montar = function () {
        if (html.classList.contains("sin-tubo")) return;
        var yo = ++turno; if (!luz || W !== Math.ceil(tela.clientWidth / px) || Math.abs(innerHeight - alto) > 110) tabla();
        armar().then(function () {
          if (yo !== turno || html.classList.contains("sin-tubo")) return;
          if (!vivo) { vivo = true; tela.prepend(suelo, lienzo); }
          dibujar(); html.classList.add("vivo"); pedir();
        }).catch(function () {});
      };
      var apagar = function () { turno++; vivo = false; html.classList.remove("vivo"); lienzo.remove(); if (suelo) suelo.remove(); };
      prenderTubo = function () { if (html.classList.contains("sin-tubo")) apagar(); else montar(); };

      alMostrar(function () {
        var medir = 0;
        window.addEventListener("scroll", function () { moviendo = performance.now(); pedir(); }, { passive: true });
        new ResizeObserver(function () { clearTimeout(medir); medir = setTimeout(montar, vivo ? 60 : 0); }).observe(tela);
        window.addEventListener("resize", function () { clearTimeout(medir); medir = setTimeout(montar, 120); });
        var foto = document.querySelector(".escena img"); if (foto) foto.addEventListener("load", function () { if (vivo && portada) { proyectar(); dibujar(true); } });
        var video = document.querySelector(".escena video"); if (video) video.addEventListener("playing", pedir);
      });
    })();

    // LOS PASOS de «cómo trabajo con IA» (inicio, Juegos y Web). La lista marca el elegido. En el celular se pliega: solo el elegido
    // muestra su texto (sitio.css), y así el dibujo y los cuatro títulos caben juntos en la pantalla
    var angosto = window.matchMedia("(max-width: 760px)");
    var lista = function (obra) {
      var filas = [].slice.call(obra.querySelectorAll(".ia-indice li")), va = 1;
      var marca = function (k) {
        va = k;
        filas.forEach(function (f, i) {
          var b = f.querySelector("button"), si = i === k - 1; if (si) f.setAttribute("aria-current", "step"); else f.removeAttribute("aria-current");
          if (angosto.matches) b.setAttribute("aria-expanded", si); else b.removeAttribute("aria-expanded");
        });
      };
      obra.classList.add("plegable"); marca(1);
      if (angosto.addEventListener) angosto.addEventListener("change", function () { marca(va); });
      return { filas: filas, marca: marca, acerca: function () {   // si el dibujo quedó casi fuera de la pantalla, la página vuelve a él
        var r = obra.firstElementChild.getBoundingClientRect(), cab = document.querySelector(".cab").getBoundingClientRect().bottom;
        var mueve = 0, sobra = r.top - cab, falta = filas[0].parentNode.getBoundingClientRect().bottom - innerHeight;
        if (Math.min(r.bottom, innerHeight) - Math.max(r.top, cab) < r.height * (angosto.matches ? 0.8 : 0.66)) mueve = sobra;
        else if (angosto.matches && falta > 0 && sobra > 0) mueve = Math.min(falta, sobra);   // el texto que se abrió empujó la lista: sube lo justo, sin tapar el dibujo
        if (mueve) scrollBy({ top: mueve, behavior: quieto ? "instant" : "smooth" });
      } };
    };
    var pasos = function (obra, cambia) {
      var l = lista(obra), ir = function (k) { l.marca(k); cambia(k, l.filas[k - 1]); };
      l.filas.forEach(function (f, i) { f.querySelector("button").addEventListener("click", function () { ir(i + 1); l.acerca(); }); });
      return ir;
    };

    // EL CATÁLOGO DE QUILA (en Web): sitio.css mueve las tablas según data-paso
    var ponerRack = function () {}, rack = document.querySelector(".rack");
    if (rack) pasos(rack.parentNode, function (k, fila) {
      rack.setAttribute("data-paso", k);
      (ponerRack = function () { rack.setAttribute("aria-label", fila.getAttribute(html.getAttribute("data-l") === "en" ? "data-dice-en" : "data-dice")); })();
    })(1);

    // CÓMO TRABAJO CON IA (en el inicio): una sola toma del juego en cuatro pasos. El primero se mueve al llegar; los demás, al elegirlos.
    // «data-tramos» trae, de cada paso, el segundo en que empieza y el segundo en que queda quieto.
    var ponerToma = function () {};
    (function () {
      var v = document.getElementById("toma-ia"); if (!v || !window.fetch || !window.Promise || !("IntersectionObserver" in window)) return;
      var escena = v.parentNode, foto = escena.querySelector("canvas"), pasosIA = lista(escena.parentNode), filas = pasosIA.filas;
      var n = v.getAttribute("data-tramos").split(",").map(Number), TRAMOS = filas.map(function (f, i) { return [n[i * 2], n[i * 2 + 1]]; });
      var paso = 0, turno = 0, moviendo = false, visible = false, carga = null;

      // El video se baja entero antes de usarlo: así se salta a cualquier paso, permita o no el servidor pedirlo por partes
      var trae = function () {
        var cual = v.getAttribute("data-base") + "_" + html.getAttribute("data-l") + ".mp4", mia;
        if (carga && carga.cual === cual) return carga.lista;
        mia = carga = { cual: cual };
        mia.lista = fetch(cual).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return URL.createObjectURL(b); }).catch(function () { return cual; }).then(function (url) {
          if (carga !== mia) return;
          if (v.src.indexOf("blob:") === 0) URL.revokeObjectURL(v.src);
          return new Promise(function (listo) { v.addEventListener("loadeddata", listo, { once: true }); v.preload = "auto"; v.src = url; v.load(); });
        });
        return mia.lista;
      };
      var salta = function (t) { return new Promise(function (r) { if (Math.abs(v.currentTime - t) < 0.02) return r(); v.addEventListener("seeked", r, { once: true }); v.currentTime = t; }); };
      var hasta = function (t, mio) {   // reproduce y se detiene en «t», cuadro a cuadro donde el navegador lo permite
        return new Promise(function (listo) {
          (function mira() {
            if (mio !== turno) return;
            if (v.currentTime >= t - 0.012 || v.ended) { v.pause(); listo(v.currentTime > t + 0.03 ? salta(t) : 0); }   // (con el equipo cargado se puede pasar unos cuadros: vuelve)
           
            else if (v.requestVideoFrameCallback && !v.paused) v.requestVideoFrameCallback(mira); else setTimeout(mira, 30);
          })();
        });
      };
      var funde = function () {   // lo que se ve se funde con lo que viene: saltar de un paso a otro no es un corte
        if (v.readyState < 2 || quieto || !foto.animate) return function () {};
        foto.getContext("2d").drawImage(v, 0, 0, foto.width, foto.height); foto.style.opacity = 1;
        return function () { foto.style.opacity = ""; foto.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: "cubic-bezier(.23, 1, .32, 1)" }); };
      };
      var sigue = function () {
        if (!moviendo || quieto) return;
        if (visible) v.play().catch(function (e) { if (e.name === "NotAllowedError") v.currentTime = TRAMOS[paso - 1][1]; }); else v.pause();   // (si el teléfono no deja reproducir, queda el final del paso)
      };
      var nombrar = function () {
        var f = filas[Math.max(paso, 1) - 1], es = f.getAttribute("data-dice"), en = f.getAttribute("data-dice-en");
        v.setAttribute("data-aria-label-es", es); v.setAttribute("data-aria-label-en", en); v.setAttribute("aria-label", html.getAttribute("data-l") === "en" ? en : es);
      };
      var ir = function (k) {
        var ini = TRAMOS[k - 1][0], fin = TRAMOS[k - 1][1], mio = ++turno, seguido = paso === k - 1 && !moviendo;   // el próximo parte justo donde quedó este: la toma no se corta
        paso = k; moviendo = true; v.pause(); nombrar();
        pasosIA.marca(k);
        escena.classList.toggle("con-otro", k < filas.length);
        trae().then(function () {
          if (mio !== turno) return;
          if (quieto) return salta(fin);
          var suelta = seguido ? null : funde();
          return (seguido ? Promise.resolve() : salta(ini)).then(function () { if (suelta) suelta(); if (mio !== turno) return; sigue(); return hasta(fin, mio); });
        }).then(function () { if (mio === turno) moviendo = false; });
      };
      ponerToma = function () {   // las letras están dentro del video: uno por idioma. Al cambiar, sigue en el mismo paso, ya quieto
        v.poster = v.getAttribute("data-base") + "_" + html.getAttribute("data-l") + ".webp"; nombrar();
        if (!paso) return;
        var mio = ++turno, suelta = funde(); v.pause();
        trae().then(function () { return mio === turno && salta(TRAMOS[paso - 1][1]); }).then(function () { if (mio === turno) moviendo = false; suelta(); });
      };
      ponerToma();
      filas.forEach(function (f, i) { f.querySelector("button").addEventListener("click", function () { ir(i + 1); pasosIA.acerca(); }); });
      v.addEventListener("click", function () { if (paso && paso < filas.length) ir(paso + 1); });
      var mide = function () {
        var r = escena.getBoundingClientRect(), se = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
        visible = !document.hidden && se >= r.height * 0.5; if (paso) sigue(); else if (visible) ir(1);
      };
      alMostrar(function () {
        var cerca = new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) { trae(); cerca.disconnect(); } }, { rootMargin: "800px" }); cerca.observe(escena);
        new IntersectionObserver(mide, { threshold: [0, 0.5] }).observe(escena);
        document.addEventListener("visibilitychange", mide);
      });
    })();

    // Sin animaciones ningún video parte solo: queda su portada, con los controles para verlo si se quiere
    if (quieto) document.querySelectorAll('video[autoplay], video[preload="none"]:not(#toma-ia)').forEach(function (v) {
      if (v.autoplay) { v.autoplay = false; v.pause(); v.load(); }
      if (!v.closest(".tele, a")) v.controls = true;
    });
    // Los videos sin «autoplay» se bajan y parten recién al llegar a ellos, y paran al pasar de largo
    else if ("IntersectionObserver" in window) (function () {
      var ojo = new IntersectionObserver(function (es) { es.forEach(function (e) {   // (parte si te quedas: arrancar un video a mitad de una bajada rápida la traba)
        var v = e.target; clearTimeout(v.espera); if (e.isIntersecting) v.espera = setTimeout(function () { v.play().catch(function () {}); }, 220); else v.pause();
      }); }, { threshold: 0.2 });
      document.querySelectorAll('video[preload="none"]:not(#toma-ia)').forEach(function (v) { ojo.observe(v); });
    })();
    // …y los dibujos animados, en un cuadro (en el visor sí se mueven: ahí se pidió verlos)
    if (quieto) document.querySelectorAll("img[data-fijo]").forEach(function (im) {
      im.setAttribute("data-mueve", im.getAttribute("src")); im.src = im.getAttribute("data-fijo");
    });

    // Atributos que no se pueden duplicar con <span lang>: alt, title, aria-label, el título de la pestaña y la descripción.
    // En el HTML va el español; la versión en inglés, en data-*-en (data-alt-en, data-title-en, data-aria-label-en, data-en).
    var ATR = ["alt", "title", "aria-label"];
    var titulo = { es: document.title, en: html.getAttribute("data-titulo-en") || document.title };
    var traducirAtributos = function (l) {
      ATR.forEach(function (a) {
        document.querySelectorAll("[data-" + a + "-en]").forEach(function (e) {
          if (!e.hasAttribute("data-" + a + "-es")) e.setAttribute("data-" + a + "-es", e.getAttribute(a) || "");
          e.setAttribute(a, e.getAttribute("data-" + a + "-" + l));
        });
      });
      document.querySelectorAll("meta[data-en]").forEach(function (m) {
        if (!m.hasAttribute("data-es")) m.setAttribute("data-es", m.content);
        m.content = m.getAttribute("data-" + l);
      });
      document.title = titulo[l];
    };
    traducirAtributos(html.getAttribute("data-l"));

    // Cifras de itch.io con el formato de cada idioma: 1.234 / 1,234 y 3 de noviembre de 2026 / Nov 3, 2026
    var MESES = { en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"] };
    var pintarCifras = function () {
      var en = html.getAttribute("data-l") === "en";
      document.querySelectorAll("[data-itch][data-valor]").forEach(function (el) {
        el.textContent = Number(el.getAttribute("data-valor")).toLocaleString(en ? "en-US" : "es-CL");
      });
      document.querySelectorAll("[data-itch-fecha][data-valor]").forEach(function (el) {
        var p = el.getAttribute("data-valor").split("-"), mes = MESES[en ? "en" : "es"][+p[1] - 1];   // dd-mm-aaaa
        if (mes) el.textContent = en ? mes + " " + (+p[0]) + ", " + p[2] : (+p[0]) + " de " + mes + " de " + p[2];
      });
    };

    var b = document.querySelector(".idioma");
    if (b) b.addEventListener("click", function () {
      var nuevo = html.getAttribute("data-l") === "es" ? "en" : "es";
      html.setAttribute("data-l", nuevo); html.lang = nuevo;
      try { localStorage.setItem("idioma", nuevo); } catch (e) {}
      traducirAtributos(nuevo);
      pintarCifras();
      ponerRack();
      ponerToma();
    });

    // El tráiler: la miniatura grande hasta que se hace clic (YouTube no carga nada antes)
    document.querySelectorAll(".yt").forEach(function (bt) {
      bt.addEventListener("click", function () {
        var f = document.createElement("iframe");
        f.src = "https://www.youtube-nocookie.com/embed/" + bt.getAttribute("data-yt") + "?autoplay=1&rel=0";
        f.title = html.getAttribute("data-l") === "en" ? "REZAGO trailer" : "Tráiler de REZAGO";
        f.allow = "autoplay; encrypted-media; picture-in-picture"; f.allowFullscreen = true;
        bt.replaceWith(f); f.focus();
      });
    });

    // Pixel art: al pasar el mouse la animación parte DESDE SU PRIMER CUADRO (que es la imagen quieta), así no
    // parpadea. Cada vez se le da una URL nueva del mismo archivo ya descargado, y recién cargada se muestra.
    document.querySelectorAll(".personaje.con-anim").forEach(function (pj) {
      var an = pj.querySelector(".anim"), base = an.getAttribute("data-src"), blob = null, url = null;
      if (window.fetch) fetch(base).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { blob = b; }).catch(function () {});
      var entrar = function () {
        an.onload = function () { pj.classList.add("anima"); };
        if (url) URL.revokeObjectURL(url);
        url = blob ? URL.createObjectURL(blob) : null;
        an.src = url || base + "?r=" + Date.now();
      };
      var salir = function () { an.onload = null; pj.classList.remove("anima"); };
      pj.addEventListener("mouseenter", entrar); pj.addEventListener("focus", entrar);
      pj.addEventListener("mouseleave", salir); pj.addEventListener("blur", salir);
    });

    // =====================================================================================================
    // VISOR DE CAPTURAS: PhotoSwipe 5 (galería libre: flechas, teclado, deslizar en el celular, zoom y contador).
    // Cada sección es su propia galería. Se descarga recién al primer clic; si no carga, queda el visor simple.
    // El pixel art se agranda a escala entera (pixelado nítido).
    // =====================================================================================================
    var CAPTURAS = ".galeria img, .recorrido img, .figura img, .telefono img, .navegador img, figure .lamina img";
    var visor = document.getElementById("visor"), PS = null, PSV = "5.4.4";
    var cargarPS = function () {
      if (PS) return PS;
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://cdn.jsdelivr.net/npm/photoswipe@" + PSV + "/dist/photoswipe.css";
      document.head.appendChild(l);
      PS = import("https://cdn.jsdelivr.net/npm/photoswipe@" + PSV + "/dist/photoswipe.esm.min.js").then(function (m) { return m.default; });
      return PS;
    };
    var en = function () { return html.getAttribute("data-l") === "en"; };
    var abrirVisor = function (items, i, clase) {
      // mientras se abre, la librería ignora Escape: se recuerda y se cierra apenas termina de abrir
      var arrepentido = false, esc = function (e) { if (e.key === "Escape") arrepentido = true; };
      var olvidar = function () { document.removeEventListener("keydown", esc); };
      document.addEventListener("keydown", esc);
      cargarPS().then(function (PhotoSwipe) {
        if (arrepentido) return olvidar();
        // zoom para ver de cerca: rueda o doble toque/clic, y arrastrar para moverse dentro de la imagen.
        // En el pixel art llega a 8x (siempre pixelado nítido); en las capturas, hasta 3x.
        var px = clase === "pswp-px";
        var p = new PhotoSwipe({ dataSource: items, index: i, bgOpacity: 0.92, mainClass: clase || "", showHideAnimationType: html.classList.contains("quieto") ? "none" : "fade",
          initialZoomLevel: "fit", secondaryZoomLevel: px ? 3 : 1.6, maxZoomLevel: px ? 8 : 3, wheelToZoom: true,
          imageClickAction: "zoom-or-close", tapAction: "toggle-controls", doubleTapAction: "zoom",
          closeTitle: en() ? "Close (Esc)" : "Cerrar (Esc)", zoomTitle: en() ? "Zoom" : "Acercar",
          arrowPrevTitle: en() ? "Previous" : "Anterior", arrowNextTitle: en() ? "Next" : "Siguiente", errorMsg: en() ? "The image could not be loaded" : "No se pudo cargar la imagen" });
        p.on("openingAnimationEnd", function () { olvidar(); if (arrepentido) setTimeout(function () { p.close(); }, 0); });
        p.init();
      }).catch(function () {   // sin conexión a la librería: el visor de siempre, con la imagen sola
        olvidar();
        var it = items[i]; if (!visor || !it.src) return;
        visor.querySelector("img").src = it.src; visor.classList.add("abierto");
      });
    };
    if (visor) visor.addEventListener("click", function () { visor.classList.remove("abierto"); });
    document.querySelectorAll(CAPTURAS).forEach(function (img) {
      if (img.closest("a, [aria-hidden]")) return;
      img.classList.add("ampliable"); img.tabIndex = 0; img.setAttribute("role", "button");   // también con el teclado
      img.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); img.click(); } });
      img.addEventListener("click", function () {
        if (html.classList.contains("lupa")) return;
        var grupo = img.closest(".hojas") || img.closest("section, main") || document.body;
        var imgs = Array.prototype.filter.call(grupo.querySelectorAll(CAPTURAS), function (x) { return x.offsetParent !== null; });
        var px = !!img.closest(".pagina-pixel");
        var items = imgs.map(function (x) {
          var w = x.naturalWidth || +x.getAttribute("width") || 1600, h = x.naturalHeight || +x.getAttribute("height") || 900;
          if (px) { var k = Math.max(1, Math.floor(Math.min(innerWidth * 0.86 / w, innerHeight * 0.82 / h))); w *= k; h *= k; }   // escala entera
          return { src: x.getAttribute("data-mueve") || x.currentSrc || x.src, width: w, height: h, alt: x.alt };
        });
        abrirVisor(items, Math.max(0, imgs.indexOf(img)), px ? "pswp-px" : "");
      });
    });
    // =====================================================================================================
    // LA TELE DE EN VIVO. Un shader WebGL pinta el video como en un tubo: vidrio curvo, brillo del fósforo que se
    // corre, aberración de color hacia los bordes, viñeta y la franja que sube, sin rejilla. Clic en la tele: el clip
    // en grande y limpio. Sin WebGL queda el video tal cual.
    // =====================================================================================================
    var tele = document.querySelector("figure.tele"), teleV = tele && tele.querySelector("video"), teleC = tele && tele.querySelector(".tele-crt");
    if (tele && teleV) {
      var aparato = tele.querySelector(".tele-aparato");
      aparato.setAttribute("role", "button"); aparato.setAttribute("tabindex", "0");
      aparato.setAttribute("aria-label", en() ? "Watch the En Vivo clip full size" : "Ver en grande el clip de En Vivo");
      var verTele = function () {
        if (html.classList.contains("lupa")) return;
        abrirVisor([{ html: '<div class="pswp-video"><video src="' + teleV.getAttribute("src") + '" poster="' + teleV.getAttribute("poster") + '" autoplay muted loop playsinline controls></video></div>' }], 0, "pswp-clip");
      };
      aparato.addEventListener("click", verTele);
      aparato.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); verTele(); } });
    }
    var gl = null;
    try { gl = !quieto && teleC && teleC.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false, failIfMajorPerformanceCaveat: true }); } catch (e) { gl = null; }
    if (gl) (function () {   // (sin animaciones no hay tubo: queda la portada del video)
      var VS = "attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }";
      var FS = [
        "precision mediump float;",
        "uniform sampler2D t; uniform vec2 res; uniform vec2 esc; uniform float tiempo;",
        "varying vec2 v;",
        "vec3 tx(vec2 uv){ return texture2D(t, (uv-.5)*esc+.5).rgb; }",
        "void main(){",
        "  vec2 uv = v*2.-1.; uv += uv*(uv.yx*uv.yx)*vec2(.075,.10); uv = uv*.5+.5;",   // la curva del vidrio
        "  float borde = smoothstep(0.,.012,uv.x)*smoothstep(0.,.012,uv.y)*smoothstep(0.,.012,1.-uv.x)*smoothstep(0.,.012,1.-uv.y);",
        "  if (borde <= 0.) { gl_FragColor = vec4(0.,0.,0.,1.); return; }",
        "  vec2 c = uv-.5; float ab = .0018 + .0055*dot(c,c)*4.;",   // aberración: más hacia los bordes
        "  vec3 col = vec3(tx(uv+vec2(ab,0.)).r, tx(uv).g, tx(uv-vec2(ab,0.)).b);",
        "  vec2 px = 1.6/res; vec3 bri = vec3(0.);",   // el fósforo se corre: brillo de lo claro
        "  bri += tx(uv+vec2(px.x*3.,0.)); bri += tx(uv-vec2(px.x*3.,0.)); bri += tx(uv+vec2(0.,px.y*3.)); bri += tx(uv-vec2(0.,px.y*3.));",
        "  bri += tx(uv+px*5.); bri += tx(uv-px*5.); bri += tx(uv+vec2(px.x,-px.y)*5.); bri += tx(uv+vec2(-px.x,px.y)*5.);",
        "  bri /= 8.; col = col*1.12 + max(bri-.12, 0.)*.75;",
        "  col = pow(col, vec3(.82))*1.12;",   // los tubos se veían más vivos que la captura del juego
        "  float vg = 16.*uv.x*uv.y*(1.-uv.x)*(1.-uv.y); col *= pow(vg, .28);",
        "  float fr = fract(tiempo*.09); col *= 1. + .07*exp(-pow((uv.y-fr)*9., 2.));",   // la franja que sube
        "  gl_FragColor = vec4(col*borde, 1.);",
        "}"].join("\n");
      var sh = function (tipo, src) { var s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
      var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
      if (!vs || !fs) return;
      var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
      gl.useProgram(pr);
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var ap = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
      var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      var U = {}; ["res", "esc", "tiempo"].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
      var visible = false, corriendo = false, t0 = performance.now(), listo = false, apagado = false, revisar = 3;
      // «AL AIRE» va DENTRO de la imagen (un lienzo 2D con el cuadro del video y el cartel encima): así también pasa
      // por el tubo, con su curva, su brillo y sus líneas, como el grafismo de un canal de verdad.
      var lienzo = document.createElement("canvas"), c2 = lienzo.getContext("2d"), recorte = 0;
      var cartel = function (W, H) {
        var k = H / 540, txt = en() ? "ON AIR" : "AL AIRE";
        c2.font = "700 " + Math.round(31 * k) + "px 'Libre Franklin', sans-serif";
        var tw = c2.measureText(txt).width, pw = tw + 64 * k, ph = 46 * k;
        var x = W * (1 - recorte) - pw - 34 * k, y = 34 * k;
        c2.fillStyle = "#c0352b"; c2.beginPath();
        if (c2.roundRect) c2.roundRect(x, y, pw, ph, 5 * k); else c2.rect(x, y, pw, ph);
        c2.fill();
        var prendido = ((performance.now() - t0) % 1400) < 950;   // el punto titila, como el de verdad
        if (prendido) { c2.fillStyle = "#fff"; c2.beginPath(); c2.arc(x + 20 * k, y + ph / 2, 6 * k, 0, 6.2832); c2.fill(); }
        c2.fillStyle = "#fff"; c2.textBaseline = "middle"; c2.fillText(txt, x + 36 * k, y + ph / 2 + 1 * k);
      };
      var medir = function () {
        var r = teleC.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
        var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
        if (teleC.width !== w || teleC.height !== h) { teleC.width = w; teleC.height = h; gl.viewport(0, 0, w, h); }
        var ac = w / h, av = (teleV.videoWidth || 16) / (teleV.videoHeight || 9);
        gl.uniform2f(U.res, w, h);
        gl.uniform2f(U.esc, av > ac ? ac / av : 1, av > ac ? 1 : av / ac);   // como object-fit: cover
        recorte = av > ac ? (1 - ac / av) / 2 : 0;   // lo que el cover corta por cada lado (para que el cartel no quede fuera)
      };
      var pintar = function () {
        if (apagado || teleV.readyState < 2) return false;
        if (teleV.paused) { var pp = teleV.play(); if (pp && pp.catch) pp.catch(function () {}); }
        var W = teleV.videoWidth, H = teleV.videoHeight;
        if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; }
        c2.drawImage(teleV, 0, 0, W, H);
        if (!listo || revisar > 0) {
          // RED DE SEGURIDAD: hay navegadores (decodificación por hardware) que entregan el cuadro en negro. Si el video
          // ya avanzó y lo copiado sigue negro, se apaga el tubo y queda el video normal.
          var mx = 0, px = c2.getImageData(0, 0, W, H).data;
          for (var q = 0; q < px.length; q += 4 * 997) mx = Math.max(mx, px[q], px[q + 1], px[q + 2]);
          if (mx < 6) { if (teleV.currentTime > 1.2) { apagado = true; tele.classList.remove("con-gl"); } return false; }
          revisar--;
        }
        cartel(W, H);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, lienzo);
        gl.uniform1f(U.tiempo, (performance.now() - t0) / 1000);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (!listo) { listo = true; tele.classList.add("con-gl"); }
        return true;
      };
      var bucle = function () {
        if (!visible || apagado) { corriendo = false; return; }
        pintar(); requestAnimationFrame(bucle);
      };
      var arrancar = function () { if (!corriendo && visible) { corriendo = true; medir(); requestAnimationFrame(bucle); } };
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; arrancar(); }, { rootMargin: "120px" }).observe(teleC);
      teleV.addEventListener("loadedmetadata", medir);
      window.addEventListener("resize", medir, { passive: true });
      teleC.addEventListener("webglcontextlost", function (e) { e.preventDefault(); visible = false; tele.classList.remove("con-gl"); });
    })();

    // LA BARRA lleva el logo; mi nombre aparece cuando el título grande ya pasó.
    var grande = document.querySelector("h1");
    if (grande && "IntersectionObserver" in window) new IntersectionObserver(function (es) {
      var baja = !es[es.length - 1].isIntersecting;
      document.body.classList.toggle("bajando", baja);
    }, { rootMargin: "-64px 0px 0px" }).observe(grande);

    // =====================================================================================================
    // LA PORTADA: primero la imagen; cuando la página ya cargó, el paseo por el hotel, en el tamaño que toca. Con las
    // animaciones apagadas o con ahorro de datos queda la imagen.
    // =====================================================================================================
    var portada = document.getElementById("portada");
    if (portada) (function () {
      var v = portada.querySelector("video"), red = navigator.connection || {};
      if (!("IntersectionObserver" in window)) return;
      if (quieto || red.saveData) return;
      var empezar = function () {
        v.addEventListener("playing", function () { v.classList.add("anda"); }, { once: true });
        v.src = v.getAttribute(matchMedia("(max-width: 760px)").matches ? "data-chico" : "data-ancho");
        new IntersectionObserver(function (es) { if (es[es.length - 1].isIntersecting) v.play().catch(function () {}); else v.pause(); }).observe(portada);
      };
      alMostrar(function () { if (document.readyState === "complete") empezar(); else addEventListener("load", empezar, { once: true }); });
    })();

    // =====================================================================================================
    // LOS GRÁFICOS DEL INICIO: dos bucles que andan solo mientras se ven. Terminan como empiezan, así que no se nota la vuelta. Todo sale
    // de `t`, el segundo del bucle: nada puede quedar a destiempo. En pausa, o sin animaciones, queda el resultado.
    // =====================================================================================================
    if (!quieto && "IntersectionObserver" in window) document.querySelectorAll(".grafico").forEach(function (graf) {
      var poner = function (e, si) { if (e.classList.contains("si") !== si) e.classList.toggle("si", si); }, dura, fin, pintar;
      if (graf.classList.contains("rapidez")) {
        // en tiempo real: parten juntas a los 0,6 s y cada casilla tarda 0,06. Al final las dos vuelven al inicio: se vacían de derecha a izquierda y llegan juntas.
        dura = 6; fin = 3;
        pintar = function (t) {
          graf.querySelectorAll(".barra").forEach(function (b) {
            var n = b.classList.contains("ahora") ? 3 : 14, van = Math.floor((t - 0.6) / 0.06 + 1e-6), quedan = t < 5.1 ? n : Math.ceil(n * (1 - (t - 5.1) / 0.5));
            b.querySelectorAll("i").forEach(function (c, i) { poner(c, i < quedan && i < van); });
            poner(b.querySelector(".listo"), van >= n && t < 5.1);
          });
        };
      } else {
        // el auditor cruza el tablero y enciende cada decisión que no cambiaba nada; al final la cinta se rebobina
        dura = 8.4; fin = 6;
        var caja = graf.querySelector(".luces"), luces = [].slice.call(caja.children), cuenta = graf.querySelector(".quedan b"), linea = document.createElement("span");
        linea.className = "auditor"; caja.appendChild(linea);
        pintar = function (t) {
          var x = t < 4.6 ? (t - 1.4) / 2.8 : t < 7.5 ? 1.1 : 1 - (t - 7.5) / 0.6, faltan = 0;   // por dónde va, de 0 a 1
          luces.forEach(function (l, i) { if (!l.classList.contains("s")) return; var si = x > (i % 13 + 0.5) / 13; poner(l, si); if (!si) faltan++; });
          if (cuenta.textContent !== "" + faltan) cuenta.textContent = faltan;
          linea.style.opacity = x > 0 && x < 1 && t < 4.6 ? 1 : 0; linea.style.transform = "translateX(" + Math.round(Math.max(0, Math.min(1, x)) * caja.clientWidth) + "px)";
        };
      }
      var boton = graf.querySelector(".pausa"), t = 0, antes = 0, seVe = false, pedido = 0;
      var paso = function (ahora) {
        pedido = 0; if (!seVe || graf.classList.contains("quieta")) return;
        t = (t + Math.min(0.1, (ahora - antes) / 1000)) % dura; antes = ahora; pintar(t); pedido = requestAnimationFrame(paso);
      };
      var andar = function () { if (!pedido) { antes = performance.now(); pedido = requestAnimationFrame(paso); } };
      boton.hidden = false; graf.classList.add("anda"); pintar(0);
      boton.addEventListener("click", function () { if (graf.classList.toggle("quieta")) { t = fin; pintar(t); } else { t = 0; andar(); } });
      new IntersectionObserver(function (es) { seVe = es[es.length - 1].isIntersecting; if (seVe) andar(); }, { threshold: 0.5 }).observe(graf);
    });

    // =====================================================================================================
    // EL MUSEO, SALA EN MOVIMIENTO: un selector como el de un juego de peleas. Los seis están en ronda; al elegir uno, todos giran por el lado
    // más corto hasta que queda al centro, más grande, y solo ese se mueve. Los demás esperan quietos. Cada tira trae una fila por animación.
    // =====================================================================================================
    var museo = document.querySelector(".movimiento");
    if (museo) (function () {
      // desde qué ancho de la sala: cuántas veces se amplían el del centro, los de al lado y los de más allá, y a cuánto quedan del centro
      var RONDA = [[1400, 7, 5, 4, 350, 610], [1001, 7, 4, 3, 290, 440], [761, 6, 4, 2, 215, 325], [0, 5, 2, 2, 142, 250]];
      var ronda = museo.querySelector(".ronda"), nombre = museo.querySelector(".quien-es strong"), tiras = museo.querySelector(".cuadros"), cuales = museo.querySelector(".cuales"), pausa = museo.querySelector(".pausa");
      var va = 0, fila = 0, cuadro = 0, detenida = quieto, seVe = false, girando = false, reloj, faltan = 0;
      var actores = [].map.call(ronda.querySelectorAll(".actor"), function (b, n) {
        var d = b.dataset, a = { boton: b, x: b.querySelector("canvas").getContext("2d"), w: +d.w, h: +d.h, flota: +d.flota, quieto: +d.quieto, im: new Image(),
          filas: d.filas.split(";").map(function (f) { f = f.split("|"); return { es: f[0], en: f[1], dura: f[2].split(",").map(Number), cuerpo: f[3].split(",").map(Number), cajas: f[4].split("/").map(function (c) { return c.split(",").map(Number); }) }; }) };
        a.im.onload = function () { a.listo = true; if (n === va && !girando) animar(fila); else pintar(a, a.quieto, 0); };
        a.im.src = d.tira;
        b.addEventListener("click", function () { var p = puesto(n); if (p) girar(p); }); return a;
      }), N = actores.length;
      var puesto = function (n) { var p = ((n - va) % N + N) % N; return p > N / 2 ? p - N : p; };   // 0 es el centro; el que queda justo atrás (3) no se ve
      var pintar = function (a, f, i) { a.x.clearRect(0, 0, a.w, a.h); if (a.listo) a.x.drawImage(a.im, i * a.w, f * a.h, a.w, a.h, 0, 0, a.w, a.h); };
      var poner = function (a, p) {
        var R = RONDA.filter(function (r) { return innerWidth >= r[0]; })[0], l = Math.abs(p), k = R[Math.min(l, 2) + 1], x = l > 2 ? R[5] + (R[5] - R[4]) : l && R[3 + l], c = a.filas[p ? a.quieto : 0].cuerpo, e = Math.round(c[0] + c[1] / 2);
        a.boton.style.transformOrigin = e + "px 100%"; a.boton.style.transform = "translate(" + (Math.round(ronda.clientWidth / 2) + (p < 0 ? -x : x) - e) + "px," + -a.flota * k + "px) scale(" + k + ")";
        a.boton.style.opacity = [1, 0.8, 0.5, 0][Math.min(l, 3)]; a.boton.style.visibility = l > 2 ? "hidden" : ""; a.boton.style.zIndex = 3 - l;
      };
      var acomodar = function () { actores.forEach(function (a, n) { poner(a, puesto(n)); a.boton.setAttribute("aria-pressed", n === va); }); };
      var mostrar = function () { pintar(actores[va], fila, cuadro); tiras.querySelectorAll("canvas").forEach(function (c, i) { c.classList.toggle("va", i === cuadro); }); };
      var andar = function () {
        clearTimeout(reloj); if (detenida || !seVe || girando || !actores[va].listo) return;
        var d = actores[va].filas[fila].dura; reloj = setTimeout(function () { cuadro = (cuadro + 1) % d.length; mostrar(); andar(); }, d[cuadro]);
      };
      var detener = function (si) { detenida = si; pausa.classList.toggle("quieta", si); andar(); };
      var animar = function (f) {
        var a = actores[va], k = parseInt(getComputedStyle(tiras).getPropertyValue("--k"), 10) || 2; fila = f; cuadro = 0;
        [].forEach.call(cuales.children, function (b, i) { b.setAttribute("aria-pressed", i === f); });
        tiras.replaceChildren.apply(tiras, a.filas[f].cajas.map(function (q, i) {   // cada cuadro con su ancho justo: el aire entre uno y otro es siempre el mismo
          var c = document.createElement("canvas"); c.width = q[1]; c.height = a.h; c.style.width = q[1] * k + "px"; c.style.height = a.h * k + "px";
          if (a.listo) c.getContext("2d").drawImage(a.im, i * a.w + q[0], f * a.h, q[1], a.h, 0, 0, q[1], a.h);
          c.addEventListener("click", function () { cuadro = i; detener(true); mostrar(); }); return c;
        }));
        var largo = a.filas[f].cajas.reduce(function (s, q) { return s + q[1] * k + 16; }, -8), filas = Math.ceil(largo / tiras.clientWidth), por = Math.ceil(a.filas[f].cajas.length / filas);
        for (var j = filas - 1; j > 0; j--) { var corte = document.createElement("i"); corte.className = "corte"; tiras.insertBefore(corte, tiras.children[j * por]); }   // si no caben en una fila, se reparten parejo
        mostrar(); andar();
      };
      var presentar = function () {
        var a = actores[va], d = a.boton.dataset; nombre.innerHTML = '<span lang="es">' + d.es + '</span><span lang="en">' + d.en + "</span>";
        museo.querySelectorAll(".guia-de > div").forEach(function (n) { n.hidden = n.dataset.de !== d.actor; });   // de dónde salió el movimiento, si no es todo suyo
        cuales.replaceChildren.apply(cuales, a.filas.map(function (f, i) {
          var b = document.createElement("button"); b.type = "button"; b.innerHTML = '<span lang="es">' + f.es + '</span><span lang="en">' + f.en + "</span>"; b.addEventListener("click", function () { if (!girando) animar(i); }); return b;
        }));
        animar(0);
      };
      var girar = function (n) {   // de a un puesto por vez: así cada uno sale por un lado y entra por el otro
        if (girando) return; girando = true; faltan = n; clearTimeout(reloj); pintar(actores[va], actores[va].quieto, 0); paso();
      };
      var paso = function () {
        var s = faltan > 0 ? 1 : -1; if (!faltan) { girando = false; ronda.classList.remove("gira"); presentar(); return; }
        faltan -= s; if (quieto) { va = (va + s + N) % N; acomodar(); paso(); return; }
        ronda.classList.remove("gira"); actores.forEach(function (a, n) { if (Math.abs(puesto(n)) === 3) poner(a, 3 * s); }); void ronda.offsetWidth; ronda.classList.add("gira");   // el de atrás espera por donde va a entrar
        va = (va + s + N) % N; actores.forEach(function (a, n) { var p = puesto(n); poner(a, Math.abs(p) === 3 ? -3 * s : p); a.boton.setAttribute("aria-pressed", n === va); });
        setTimeout(paso, 310);
      };
      museo.querySelectorAll(".paso-px").forEach(function (b) { b.addEventListener("click", function () { girar(+b.dataset.paso); }); });
      ronda.addEventListener("keydown", function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); girar(d); } });
      var dedo = null; ronda.addEventListener("pointerdown", function (e) { dedo = e.clientX; }); ronda.addEventListener("pointerup", function (e) { var d = dedo === null ? 0 : e.clientX - dedo; dedo = null; if (Math.abs(d) > 40) girar(d < 0 ? 1 : -1); });
      tiras.addEventListener("keydown", function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], n = actores[va].filas[fila].dura.length; if (d) { e.preventDefault(); detener(true); cuadro = (cuadro + d + n) % n; mostrar(); } });
      pausa.hidden = false; pausa.classList.toggle("quieta", detenida); pausa.addEventListener("click", function () { detener(!detenida); });
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { seVe = es[es.length - 1].isIntersecting; andar(); }).observe(ronda); else seVe = true;
      new ResizeObserver(function () { if (!girando) { acomodar(); animar(fila); } }).observe(ronda);
      va = actores.findIndex(function (a) { return a.boton.dataset.actor === "guerrero"; }); acomodar(); presentar();
    })();

    // =====================================================================================================
    // LOS OBJETOS que giran (el mapache de «Sobre mí» y otros tres): modelos de Your Floor, Sir? en 3D, dibujados triángulo a
    // triángulo por este código, sin WebGL ni librerías: funcionan igual con la aceleración por hardware apagada. Se ven como en
    // una PlayStation 1: pocos puntos, vértices que caen en puntos enteros (de ahí el temblor), texturas sin corregir y 32 tonos
    // por color, tramados. Giran solos de izquierda a derecha, como lo que tomas en la tienda del juego (Tienda.girar_solo:
    // 0,65 rad/s); se arrastran de lado, se quedan quietos mientras los sostienes y al soltarlos siguen con el impulso que traían.
    // Con el teclado: flechas.
    // =====================================================================================================
    // Cada uno tiene su plano, como en una película. En grados, `ladea`: cuánto está recostado (positivo, hacia la izquierda); gira parejo, como sobre un plato, con el eje derecho; `mira`: la
    // altura de la cámara (positivo, desde arriba; negativo, desde abajo). `giro`: por dónde empieza, en radianes. `lejos`: a cuánto está la cámara. `luz`: más luz para lo oscuro.
    var POSES = {
      mapache: { ladea: 13, mira: 20, giro: 0.55, lejos: 40000 }, ascensor: { ladea: -15, mira: 24, giro: -0.6, lejos: 40000 },
      moai: { ladea: 13, mira: -10, giro: 0.6, lejos: 34000 }, manivela: { ladea: 34, mira: 18, giro: 0.75, lejos: 34000, luz: 1.5 },
      gorra: { ladea: 12, mira: 24, giro: 0.5, lejos: 40000, luz: 1.25 }
    };
    if (window.fetch) document.querySelectorAll(".objeto").forEach(function (caja) {
      var SOLO = quieto ? 0 : 0.65, nombre = caja.getAttribute("data-objeto"), lienzo = document.createElement("canvas"), ctx = lienzo.getContext("2d");
      var M = null, tela, ancho = 0, N = 0, E = 0, imagen, salida, color, fondo, LIMPIO = nombre === "gorra", P = POSES[nombre], giro = P.giro, v = SOLO, toma = null, aMano = false, visible = false, corriendo = false, ultimo = 0, reloj = 0;
      var fino = 1, cuesta = 0;   // (de la gorra) si el equipo no alcanza a dibujarla a tiempo, baja la cantidad de puntos
      // N puntos por lado, cada uno de E × E puntos de la pantalla: siempre enteros, para que ninguno salga más gordo que otro
      var medir = function () {
        var d = window.devicePixelRatio || 1, e = 2 * Math.max(1, Math.round(d)), n = Math.floor(caja.clientWidth * d / e);
        if (LIMPIO) { e = 1; n = Math.round(Math.min(960, caja.clientWidth * Math.max(1.75, d)) * fino); }   // la gorra se ve como en Blender, sin el aspecto del juego: con más puntos de los que ocupa, que el navegador suaviza al achicar
        if (n < 8 || (n === N && e === E)) return false;
        N = n; E = e; lienzo.width = lienzo.height = N * E; lienzo.style.width = lienzo.style.height = LIMPIO ? caja.clientWidth + "px" : N * E / d + "px";
        imagen = ctx.createImageData(N * E, N * E); salida = new Uint32Array(imagen.data.buffer); color = new Uint32Array(N * N); fondo = new Float32Array(N * N);
        return true;
      };
      // el ascensor en miniatura anda como el de la tienda (objeto_mano.gd): sube, para, abre la reja, la cierra y baja
      var suave = function (a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
      var mover = function () {
        var c = reloj % 16.6, m = c % 8.3, f = suave(0, 4.5, m - 1.9), q = (reloj + 1.9) % 8.3;
        var sube = 0.118 * (c < 8.3 ? f : 1 - f), reja = 1 - 0.84 * suave(0.4, 1.2, q) * (1 - suave(2.6, 3.4, q));
        return { sube: sube * M.metro, cable: (0.145 - sube) / 0.145, contra: (0.037 + sube) / 0.037, reja: reja };
      };
      var rad = Math.PI / 180, cl = Math.cos(P.ladea * rad), sl = Math.sin(P.ladea * rad), cm = Math.cos(P.mira * rad), sm = Math.sin(P.mira * rad), c0 = Math.cos(P.giro), s0 = Math.sin(P.giro);
      // LA GORRA (en Juegos) se modela en cuatro pasos: piezas que se muestran o se esconden (los números, en herramientas/animacion_ia/gorra3d.py).
      // `obra` va de 0 a 3: los anillos; una línea que da la vuelta y deja 24 tramos; las piezas sueltas; y la tela, que entra detrás de una raya (`corte`)
      var obra = 0, meta = 0, prisa = 1, DURAN = [3.6, 1.2, 1.7], tapadas = LIMPIO ? new Uint8Array(430) : null, crece = {}, centro = {}, bordes = null, forro = null;
      var armar = function () {
        var cierra = suave(0, 0.22, obra), tras = suave(0.36, 1, obra) * 24, j, k;
        for (j = 0; j < 24; j++) {
          var de = ((j + 0.5) / 24 - 4 / 24 + 1) % 1, n = (j + 20) % 24;
          for (k = 0; k < 5; k++) {
            tapadas[100 + k * 24 + j] = de <= 1 - cierra && obra < 0.22 ? 0 : 1;
            tapadas[250 + k * 24 + j] = tapadas[100 + k * 24 + j] || !cierra || (de > 1 / 24 && de <= 1 - cierra - 1 / 24) ? 1 : 0;   // las puntas, solo donde el anillo está abierto
          }
          tapadas[1 + j] = tras >= n + 0.98 ? 0 : 1;
          tapadas[400 + j] = obra > 0.17 && obra < 1 && j === (4 + Math.floor(tras + 0.02)) % 24 ? 0 : 1;
        }
        crece[30] = obra < 1 ? 1 - suave(0, 0.17, obra) : suave(1, 1.5, obra); crece[31] = suave(1.3, 1.75, obra); crece[32] = crece[33] = suave(1.6, 2, obra);
        for (k = 30; k < 34; k++) tapadas[k] = crece[k] > 0.01 ? 0 : 1;
      };
      // qué lados de cada triángulo se marcan sobre la arcilla: todos, menos los que parten en dos una cara plana del mismo tramo
      var marcar = function () {
        var p = M.v, C = M.c, vistos = {}, i, l; bordes = new Uint8Array(C.length); forro = new Uint8Array(C.length);
        var mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (i = 0; i < p.length; i += 10) if (p[i + 9] < 25) for (l = 0; l < 3; l++) { mn[l] = Math.min(mn[l], p[i + l]); mx[l] = Math.max(mx[l], p[i + l]); }
        var punto = function (v) { return p[v] + "," + p[v + 1] + "," + p[v + 2]; };
        for (i = 0; i < C.length; i += 3) {
          var a = C[i] * 10, b = C[i + 1] * 10, c = C[i + 2] * 10; if (p[a + 9] > 33) continue;
          var ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
          var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, m = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, t = [b, c, c, a, a, b]; nx /= m; ny /= m; nz /= m;   // el lado l es el opuesto al vértice l
          // el forro: lo que mira hacia el centro de la gorra. Mientras la línea gira no se dibuja, para que se vea una sola superficie y no dos con una rendija
          forro[i] = p[a + 9] < 25 && nx * (p[a] + p[b] + p[c] - 1.5 * (mn[0] + mx[0])) + ny * (p[a + 1] + p[b + 1] + p[c + 1] - 1.5 * (mn[1] + mx[1])) + nz * (p[a + 2] + p[b + 2] + p[c + 2] - 1.5 * (mn[2] + mx[2])) < 0 ? 1 : 0;
          for (l = 0; l < 3; l++) {
            var q = [punto(t[l * 2]), punto(t[l * 2 + 1])].sort().join("/") + "/" + p[a + 9], o = vistos[q]; bordes[i + l] = 1;
            if (o && o[1] * nx + o[2] * ny + o[3] * nz > 0.985) bordes[i + l] = bordes[o[0]] = 0; else vistos[q] = [i + l, nx, ny, nz];
          }
        }
        for (l = 30; l < 34; l++) {   // las piezas sueltas crecen desde su centro
          var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (i = 0; i < p.length; i += 10) if (p[i + 9] === l) for (a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[i + a]); hi[a] = Math.max(hi[a], p[i + a]); }
          centro[l] = lo.map(function (x, e) { return (x + hi[e]) / 2; });
        }
      };
      if (LIMPIO) { pasos(caja.parentNode, function (k) { meta = k - 1; prisa = Math.max(1, Math.abs(meta - obra)) * (meta < obra ? 1.6 : 1); if (quieto) { obra = meta; if (k > 1) giro = 0.4; armar(); if (M) dibujar(); } else andar(); }); armar(); }
      // el encuadre: lo que ocupa en una vuelta entera, para que llene el cuadro sin cortarse nunca
      var encuadrar = function () {
        var a = 1e9, b = -1e9, d = 1e9, g = -1e9;
        for (var q = 0; q < 24; q++) for (var j = 0, s = Math.sin(q * Math.PI / 12), c = Math.cos(q * Math.PI / 12), p = M.v; j < p.length; j += 10) {
          var a0 = p[j] * c0 + p[j + 2] * s0, z0 = p[j + 2] * c0 - p[j] * s0, y = a0 * sl + p[j + 1] * cl; a0 = a0 * cl - p[j + 1] * sl; var x = a0 * c + z0 * s, z = z0 * c - a0 * s;
          var e = P.lejos / (P.lejos - z * cm - y * sm), h = (y * cm - z * sm) * e; x *= e;
          if (x < a) a = x; if (x > b) b = x; if (h < d) d = h; if (h > g) g = h;
        }
        M.cx = (a + b) / 2; M.cy = (d + g) / 2; M.porte = Math.max(b - a, g - d) * 1.02;
      };
      var dibujar = function () {
        var p = M.v, n = M.n, X = M.X, Y = M.Y, Z = M.Z, L = M.L, s = Math.sin(giro - P.giro), c = Math.cos(giro - P.giro), k = N / M.porte, i, j, q, an = nombre === "ascensor" ? mover() : null;
        var izqda = 1e9, dcha = -1e9, alta = 1e9, baja = -1e9;
        var abierta = LIMPIO && obra < 1, I = abierta ? M.I || (M.I = new Float32Array(n * 3)) : null;   // I: la luz de la cara de adentro
        color.fill(0); fondo.fill(-1e9);
        for (i = 0, j = 0, q = 0; i < n; i++, j += 10, q += 3) {
          var px = p[j], py = p[j + 1], pz = p[j + 2], pieza = p[j + 9];
          if (LIMPIO) { if (tapadas[pieza]) continue; if (centro[pieza]) { var ce = centro[pieza], cr = crece[pieza]; px = ce[0] + (px - ce[0]) * cr; py = ce[1] + (py - ce[1]) * cr; pz = ce[2] + (pz - ce[2]) * cr; } }
          if (an && pieza) {
            if (pieza === 1 || pieza === 5) py += an.sube; else if (pieza === 2) py -= an.sube;
            else py = M.polea + (py - M.polea) * (pieza === 3 ? an.cable : an.contra);
            if (pieza === 5) px = M.canto + (px - M.canto) * an.reja;
          }
          // recostarlo, girarlo como sobre un plato, mirarlo desde su altura, achicar con la distancia y caer en un punto entero: el temblor
          var u = px * c0 + pz * s0, w = pz * c0 - px * s0, y = u * sl + py * cl; u = u * cl - py * sl; var x = u * c + w * s, z = w * c - u * s;
          var h = y * cm - z * sm, f = z * cm + y * sm, e = P.lejos / (P.lejos - f);
          X[i] = N / 2 + (x * e - M.cx) * k; Y[i] = N / 2 - (h * e - M.cy) * k; Z[i] = f; if (!LIMPIO) { X[i] = Math.round(X[i]); Y[i] = Math.round(Y[i]); } else { if (X[i] < izqda) izqda = X[i]; if (X[i] > dcha) dcha = X[i]; if (Y[i] < alta) alta = Y[i]; if (Y[i] > baja) baja = Y[i]; }
          // la luz se calcula en los vértices, como en la PlayStation 1: una lámpara tibia arriba a la izquierda, poca luz al otro lado y un canto frío
          u = (p[j + 3] * c0 + p[j + 5] * s0) / 30000; w = (p[j + 5] * c0 - p[j + 3] * s0) / 30000; var ny = p[j + 4] / 30000, b = u * sl + ny * cl; u = u * cl - ny * sl; var a = u * c + w * s, d = w * c - u * s;
          var l = Math.max(0, a * -0.55 + b * 0.6 + d * 0.58), r = Math.pow(Math.max(0, a * 0.86 + b * 0.2 - d * 0.1), 2), o = p[j + 8] / 1000 * (P.luz || 1);
          if (abierta) { var li = 0.3 + 0.55 * Math.max(0, a * 0.55 - b * 0.6 - d * 0.58); I[q] = o * li * 1.1 * 256; I[q + 1] = o * li * 256; I[q + 2] = o * li * 0.95 * 256; }
          L[q] = o * (0.25 + l * 1.16 + r * 0.16) * 256; L[q + 1] = o * (0.235 + l * 1.0 + r * 0.27) * 256; L[q + 2] = o * (0.27 + l * 0.74 + r * 0.42) * 256;
        }
        // la tela entra de izquierda a derecha, detrás de una raya que cruza la gorra entera
        var corte = LIMPIO ? obra <= 2 ? -1 : obra >= 3 ? N : izqda + (dcha - izqda) * suave(2, 3, obra) : 0;
        var C = M.c, T = tela, m = C.length;
        for (i = 0; i < m; i += 3) {
          var A = C[i]; if (tapadas && (tapadas[p[A * 10 + 9]] || (abierta && forro[i]))) continue;
          var B = C[i + 1], D = C[i + 2], x0 = X[A], y0 = Y[A], x1 = X[B] - x0, y1 = Y[B] - y0, x2 = X[D] - x0, y2 = Y[D] - y0, area = x1 * y2 - x2 * y1;
          var reves = false;
          if (area >= 0) {   // mira hacia atrás
            if (!abierta || !area || p[A * 10 + 9] > 24) continue;
            reves = true; j = B; B = D; D = j; j = x1; x1 = x2; x2 = j; j = y1; y1 = y2; y2 = j; area = -area;   // mientras está abierta, la gorra se ve también por dentro
          }
          var izq = Math.max(0, Math.min(x0, x0 + x1, x0 + x2)), der = Math.min(N, Math.max(x0, x0 + x1, x0 + x2)) - 1;
          var arr = Math.max(0, Math.min(y0, y0 + y1, y0 + y2)), aba = Math.min(N, Math.max(y0, y0 + y1, y0 + y2)) - 1;
          if (LIMPIO) { izq = Math.floor(izq); arr = Math.floor(arr); der = Math.min(N - 1, Math.ceil(der + 1)); aba = Math.min(N - 1, Math.ceil(aba + 1)); }
          if (izq > der || arr > aba) continue;
          var ax = y2 / area, ay = -x2 / area, bx = -y1 / area, by = x1 / area, ja = A * 10, jb = B * 10, jd = D * 10, la = A * 3, lb = B * 3, ld = D * 3;
          var z0 = Z[A], zb = Z[B] - z0, zd = Z[D] - z0, u0 = p[ja + 6] / 30, ub = p[jb + 6] / 30 - u0, ud = p[jd + 6] / 30 - u0, v0 = p[ja + 7] / 30, vb = p[jb + 7] / 30 - v0, vd = p[jd + 7] / 30 - v0;
          var Q = reves ? I : L, r0 = Q[la], rb = Q[lb] - r0, rd = Q[ld] - r0, g0 = Q[la + 1], gb = Q[lb + 1] - g0, gd = Q[ld + 1] - g0, b0 = Q[la + 2], bb = Q[lb + 2] - b0, bd = Q[ld + 2] - b0;
          var arcilla = LIMPIO && corte < N && p[ja + 9] < 34 && obra >= 0.22, g1 = 0, g2 = 0, g3 = 0;   // cuántos puntos hay de cada vértice a su lado opuesto: con eso se marca la malla
          if (arcilla) { var ar = -area; if (bordes[i]) g1 = ar / Math.hypot(x2 - x1, y2 - y1); if (bordes[i + (reves ? 2 : 1)]) g2 = ar / Math.hypot(x2, y2); if (bordes[i + (reves ? 1 : 2)]) g3 = ar / Math.hypot(x1, y1); }
          for (var yy = arr; yy <= aba; yy++) {
            var w1 = (izq + 0.5 - x0) * ax + (yy + 0.5 - y0) * ay, w2 = (izq + 0.5 - x0) * bx + (yy + 0.5 - y0) * by;
            for (var xx = izq, o2 = yy * N + izq; xx <= der; xx++, o2++, w1 += ax, w2 += bx) {
              if (w1 < -1e-6 || w2 < -1e-6 || w1 + w2 > 1.000001) continue;
              var zz = z0 + w1 * zb + w2 * zd; if (zz <= fondo[o2]) continue;
              var t = ((v0 + w1 * vb + w2 * vd) | 0) * ancho + ((u0 + w1 * ub + w2 * ud) | 0) << 2;
              if (!T[t + 3]) continue;   // los huecos de la reja
              fondo[o2] = zz;
              if (LIMPIO) {
                var tR = T[t], tG = T[t + 1], tH = T[t + 2];
                if (arcilla && xx >= corte) { tR = 138; tG = 134; tH = 130; if ((g1 && (1 - w1 - w2) * g1 < 1.1) || (g2 && w1 * g2 < 1.1) || (g3 && w2 * g3 < 1.1)) { tR = 66; tG = 58; tH = 55; } }
                tR = tR * (r0 + w1 * rb + w2 * rd) >> 8; tG = tG * (g0 + w1 * gb + w2 * gd) >> 8; tH = tH * (b0 + w1 * bb + w2 * bd) >> 8;
                color[o2] = 0xff000000 | (tH > 255 ? 255 : tH) << 16 | (tG > 255 ? 255 : tG) << 8 | (tR > 255 ? 255 : tR); continue;
              }
              var tr = TRAMA[(yy & 3) << 2 | xx & 3];
              var R = (T[t] * (r0 + w1 * rb + w2 * rd) >> 8) + tr, G = (T[t + 1] * (g0 + w1 * gb + w2 * gd) >> 8) + tr, H = (T[t + 2] * (b0 + w1 * bb + w2 * bd) >> 8) + tr;
              color[o2] = 0xff000000 | (H > 255 ? 255 : H < 0 ? 0 : H & 248) << 16 | (G > 255 ? 255 : G < 0 ? 0 : G & 248) << 8 | (R > 255 ? 255 : R < 0 ? 0 : R & 248);
            }
          }
        }
        // a la pantalla: cada punto se agranda, sin filtro
        if (LIMPIO && corte > 0 && corte < N) for (yy = Math.max(0, Math.round(alta - N * 0.03)); yy < Math.min(N, baja + N * 0.03); yy++) for (xx = Math.round(corte); xx < Math.min(N, corte + N / 200); xx++) color[yy * N + xx] = 0xff335fe8;   // la raya, del naranja de la faja
        if (LIMPIO) { salida.set(color); ctx.putImageData(imagen, 0, 0); return; }
        var W = N * E;
        salida.fill(0);
        for (i = 0, yy = 0; yy < N; yy++) for (xx = 0; xx < N; xx++, i++) {
          var K = color[i]; if (!K) continue;
          for (j = 0, q = yy * E * W + xx * E; j < E; j++, q += W) for (m = 0; m < E; m++) salida[q + m] = K;
        }
        ctx.putImageData(imagen, 0, 0);
      };
      var paso = function (t) {
        var dt = Math.min(0.05, (t - ultimo) / 1000 || 0.016); ultimo = t;
        if (!toma) { v += ((aMano ? 0 : SOLO) - v) * (1 - Math.exp(-dt * 1.6)); giro += v * dt; }
        if (SOLO) reloj += dt;
        if (LIMPIO && obra !== meta && obra > 0.02 && !toma && !aMano) {   // mientras se arma se queda de frente: así se entiende la línea y se ve llegar cada pieza; después vuelve a girar
          var frente = 0.4 + Math.round((giro - 0.4) / (2 * Math.PI)) * 2 * Math.PI; v = 0; giro += (frente - giro) * (1 - Math.exp(-dt * 5));
        }
        if (tapadas && obra !== meta) { var du = dt * prisa / DURAN[Math.max(0, Math.min(2, meta > obra ? Math.floor(obra) : Math.ceil(obra) - 1))]; obra = meta > obra ? Math.min(meta, obra + du) : Math.max(meta, obra - du); armar(); }
        var antes = performance.now(); dibujar();
        if (LIMPIO) { cuesta += (performance.now() - antes - cuesta) * 0.08; if (cuesta > 11 && fino > 0.55) { fino *= 0.85; cuesta = 6; medir(); dibujar(); } }
        corriendo = visible && (toma || Math.abs(v) > 0.004 || (tapadas && obra !== meta));
        if (corriendo) requestAnimationFrame(paso);
      };
      var andar = function () { if (M && !corriendo && visible) { corriendo = true; ultimo = performance.now(); requestAnimationFrame(paso); } };
      var cargar = function () {
        cargar = function () {};
        var im = new Image(), listo = new Promise(function (bien, mal) { im.onload = bien; im.onerror = mal; }); im.src = "img/3d/" + nombre + ".webp";
        Promise.all([fetch("img/3d/" + nombre + ".bin").then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }), listo]).then(function (l) {
          var cab = new Uint16Array(l[0], 0, 4), n = cab[0], lz = document.createElement("canvas"); ancho = lz.width = cab[2]; lz.height = cab[3] + 1;   // (una fila de más: la uv puede caer justo en el borde)
          var cx = lz.getContext("2d"); cx.drawImage(im, 0, 1); cx.clearRect(0, 0, cab[2], cab[3]); cx.drawImage(im, 0, 0); tela = cx.getImageData(0, 0, cab[2], cab[3] + 1).data;
          M = { n: n, v: new Int16Array(l[0], 8, n * 10), c: new Uint16Array(l[0].slice(8 + n * 20)), X: new Float32Array(n), Y: new Float32Array(n), Z: new Float32Array(n), L: new Float32Array(n * 3),
            metro: 75378, polea: 7952, canto: -2337 };   // (del ascensor en miniatura: cuánto es un metro en el archivo, y dónde están la polea y el canto de la reja)
          if (LIMPIO) marcar();
          encuadrar(); medir(); caja.appendChild(lienzo); dibujar(); caja.classList.add("lista"); andar();
        }).catch(function () {});
      };
      window.addEventListener("resize", function () { if (M && medir()) dibujar(); });
      new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; if (visible) { cargar(); andar(); } }, { rootMargin: "80px" }).observe(caja);
      caja.addEventListener("pointerdown", function (e) {
        if (e.button || !M) return;
        toma = { x: e.clientX, t: e.timeStamp }; v = 0; aMano = false; caja.setPointerCapture(e.pointerId); caja.classList.add("toma"); andar();
      });
      caja.addEventListener("pointermove", function (e) {
        if (!toma) return;
        var gira = (e.clientX - toma.x) / Math.max(260, caja.clientWidth) * 4.4, dt = Math.max(1, e.timeStamp - toma.t) / 1000;   // casi una vuelta por cada ancho del dibujo
        giro += gira; v = v * 0.5 + Math.max(-14, Math.min(14, gira / dt)) * 0.5; toma.x = e.clientX; toma.t = e.timeStamp;
      });
      ["pointerup", "pointercancel"].forEach(function (tipo) {
        caja.addEventListener(tipo, function (e) { if (!toma) return; if (e.timeStamp - toma.t > 90) v = 0; toma = null; caja.classList.remove("toma"); andar(); });
      });
      caja.addEventListener("keydown", function (e) {
        var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || !M) return;
        e.preventDefault(); aMano = true; v = d * 1.5; andar();
      });
      caja.addEventListener("blur", function () { aMano = false; if (SOLO) andar(); });
    });

    // ---------- FitTracker: despertar el servidor antes de que hagan clic ----------
    // La demo vive en Render gratis, que duerme el servidor sin visitas y tarda ~45 s en despertar. Si la página tiene
    // un enlace a la app, se le avisa al cargar (y otra vez al acercar el puntero o el dedo): para cuando alguien hace
    // clic, ya está despierto. /api/vivo no toca la base de datos; la respuesta no importa (no-cors).
    var appFit = document.querySelector('a[href^="https://fittracker-9y5d.onrender.com"]');
    if (appFit) {
      var despierto = 0;
      var despertar = function () {
        if (Date.now() - despierto < 60000) return;
        despierto = Date.now();
        try { fetch("https://fittracker-9y5d.onrender.com/api/vivo", { mode: "no-cors", cache: "no-store", keepalive: true }).catch(function () {}); } catch (e) {}
      };
      setTimeout(despertar, 1200);
      document.querySelectorAll('a[href^="https://fittracker-9y5d.onrender.com"]').forEach(function (a) {
        a.addEventListener("pointerenter", despertar); a.addEventListener("touchstart", despertar, { passive: true });
      });
    }

    // =====================================================================================================
    // LA LUPA (como la del juego). Lee los puntos de la captura que tiene debajo y pinta solo su vidrio: aumenta más al centro, junta la
    // orilla y separa los colores en el canto, con los mismos mapas que el shader lente.gd. Fuera de las capturas vuelve el cursor normal.
    // =====================================================================================================
    var boton = document.querySelector(".boton-lupa"), lupa = document.querySelector(".lupa-mano");
    if (boton && lupa) (function () {
      var R = 110, Z = 2.1, FUERA = [15, 11, 8], ORILLO = [233, 220, 189];
      var lente = lupa.querySelector("canvas"), N = Math.round(2 * R * Math.min(1.5, window.devicePixelRatio || 1)), ctx, hoja, mapas = null, raton = null, pedido = false, zoom = Z, desde = 0, sobre = null;
      var capturas = [].slice.call(document.querySelectorAll("main .figura img, main .hoja .figura video, .recorrido img")), leidas = new Map();
      var puntos = function (im, w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; var x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
      var preparar = function () {   // cuánto se corre cada punto del vidrio, por color
        lente.width = lente.height = N; ctx = lente.getContext("2d"); hoja = ctx.createImageData(N, N);
        Promise.all(["r", "g", "b"].map(function (c) { var im = new Image(); im.src = "img/vidrio_" + c + ".png"; return im.decode().then(function () { return puntos(im, N, N); }); })).then(function (l) {
          mapas = l.map(function (d) {
            var o = new Float32Array(N * N * 2);
            for (var y = 0, i = 0; y < N; y++) for (var x = 0; x < N; x++, i++) { o[i * 2] = (x + .5) / N * 2 * R - R + (d[i * 4] / 255 - .5) * .4 * R; o[i * 2 + 1] = (y + .5) / N * 2 * R - R + (d[i * 4 + 1] / 255 - .5) * .4 * R; }
            return o;
          });
          pedir();
        });
      };
      var mirar = function (im) {
        if (sobre && sobre.videoWidth && !html.classList.contains("quieto")) sobre.play().catch(function () {});
        if (im && im.videoWidth) { im.pause(); leidas.delete(im); }
        sobre = im; desde = 0;
      };
      var pintar = function (t) {
        pedido = false;
        if (!html.classList.contains("lupa") || !raton) return;
        var im = document.elementFromPoint(raton.x, raton.y); if (capturas.indexOf(im) < 0 || !(im.naturalWidth || im.videoWidth)) im = null;
        if (sobre !== im) mirar(im);   // un clip se detiene mientras se mira con la lupa, y sigue al salir
        lupa.classList.toggle("fuera", !im || !mapas);
        if (!im || !mapas) return;
        var w = im.naturalWidth || im.videoWidth, h = im.naturalHeight || im.videoHeight; if (!desde) desde = t;
        if (!leidas.has(im)) leidas.set(im, puntos(im, w, h));
        var a = html.classList.contains("quieto") ? 1 : Math.min(1, (t - desde) / 260); zoom = mezcla(1, Z, 1 - Math.pow(1 - a, 3));
        var q = im.getBoundingClientRect(), D = leidas.get(im), S = hoja.data, borde = 5 * w / im.clientWidth;
        var e = w / im.clientWidth, cx = (raton.x - q.left - im.clientLeft) * e, cy = (raton.y - q.top - im.clientTop) * e, f = e / zoom;
        for (var c = 0; c < 3; c++) for (var i = 0, M = mapas[c], n = N * N; i < n; i++) {
          var x = cx + M[i * 2] * f - .5, y = cy + M[i * 2 + 1] * f - .5, x0 = Math.floor(x), y0 = Math.floor(y);
          if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) { S[i * 4 + c] = (x < -borde || y < -borde || x > w + borde || y > h + borde ? FUERA : ORILLO)[c]; continue; }
          var u = x - x0, v = y - y0, k = (y0 * w + x0) * 4 + c, A = D[k] + (D[k + 4] - D[k]) * u; k += w * 4;
          S[i * 4 + c] = A + (D[k] + (D[k + 4] - D[k]) * u - A) * v;
        }
        for (i = 3; i < S.length; i += 4) S[i] = 255;
        ctx.putImageData(hoja, 0, 0);
        lupa.style.transform = "translate(" + raton.x + "px," + raton.y + "px)";
        if (a < 1) pedir();
      };
      var pedir = function () { if (!pedido) { pedido = true; requestAnimationFrame(pintar); } };
      document.addEventListener("mousemove", function (e) { raton = { x: e.clientX, y: e.clientY }; if (html.classList.contains("lupa")) pedir(); });
      document.addEventListener("mouseleave", function () { lupa.classList.add("fuera"); });
      addEventListener("scroll", function () { if (html.classList.contains("lupa")) pedir(); }, { passive: true });
      var poner = function (si) { html.classList.toggle("lupa", si); boton.setAttribute("aria-pressed", si ? "true" : "false"); lupa.classList.add("fuera"); mirar(null); if (!si) leidas.clear(); else if (!mapas) preparar(); };
      boton.addEventListener("click", function () { poner(!html.classList.contains("lupa")); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && html.classList.contains("lupa")) poner(false); });
      document.addEventListener("contextmenu", function (e) { if (html.classList.contains("lupa")) { e.preventDefault(); poner(false); } });
    })();

    // Cifras de itch.io: las actualiza cada día la tarea de GitHub (datos/itch.json).
    fetch("datos/itch.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.juegos) return;
      Object.keys(d.juegos).forEach(function (id) {
        var j = d.juegos[id];
        document.querySelectorAll('[data-itch="' + id + '"]').forEach(function (el) {
          var campo = el.getAttribute("data-campo");
          if (j[campo] != null) el.setAttribute("data-valor", j[campo]);
        });
      });
      document.querySelectorAll("[data-itch-fecha]").forEach(function (el) { el.setAttribute("data-valor", d.actualizado); });
      pintarCifras();
    }).catch(function () {});
  });
})();

// =====================================================================================================
// EL RECORRIDO POR PISOS (Your Floor, Sir?): se elige un piso y la foto viaja como el ascensor. Sube o baja por el hueco, pasan los pisos
// del medio y cada losa lleva pintado su número; entre salas del mismo piso, va de lado. Dura un segundo como mucho y se puede interrumpir.
// Con las animaciones apagadas, o en el celular (donde se desliza con el dedo), cambia de una vez. Sin JavaScript se leen todos los textos.
// =====================================================================================================
document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll(".recorrido").forEach(function (r) {
    var salas = [].slice.call(r.children), hueco = null, viaje = null;
    var piso = function (i) { return salas[i].querySelector("button b").textContent; };
    var llegar = function () { if (viaje) viaje.cancel(); if (hueco) hueco.remove(); hueco = viaje = null; };
    var viajar = function (a, b) {
      llegar();
      var foto = salas[a].querySelector(".foto"), alto = foto.querySelector("img").clientHeight, lado = piso(a) === piso(b), paso = b > a ? 1 : -1;
      if (document.documentElement.classList.contains("quieto") || !matchMedia("(min-width: 1001px)").matches || !foto.animate) return;
      var ruta = [a]; if (!lado) for (var k = a + paso; k !== b; k += paso) if (piso(k) !== piso(a) && piso(k) !== piso(b) && piso(k) !== piso(ruta[ruta.length - 1])) ruta.push(k);
      ruta.push(b); if (paso < 0) ruta.reverse();   // siempre en el orden del edificio: arriba el piso más alto
      hueco = document.createElement("li"); hueco.className = "hueco" + (lado ? " de-lado" : ""); hueco.setAttribute("aria-hidden", "true"); hueco.style.height = foto.querySelector("img").offsetHeight + "px";
      var tira = document.createElement("div");
      ruta.forEach(function (n, i) {
        if (i) { var losa = document.createElement("i"); if (!lado) losa.textContent = piso(paso > 0 ? n : ruta[i - 1]); tira.appendChild(losa); }
        var o = salas[n].querySelector("img"), im = new Image(); im.decoding = "sync"; im.alt = ""; im.src = o.currentSrc || o.src; im.style.height = alto + "px"; tira.appendChild(im);
      });
      hueco.appendChild(tira); r.appendChild(hueco);
      var n = ruta.length - 1, largo = lado ? tira.clientWidth + 40 : n * (alto + 56), eje = function (v) { return lado ? "translateX(" + -v + "px)" : "translateY(" + -v + "px)"; };
      var de = paso > 0 ? 0 : largo, hasta = largo - de, pasa = (hasta - de) / largo * 5;   // al llegar se pasa 5 px y se nivela, como la cabina
      viaje = tira.animate([{ transform: eje(de), easing: "cubic-bezier(.5, 0, .2, 1)" }, { transform: eje(hasta + (lado ? 0 : pasa)), offset: .84, easing: "ease-in-out" }, { transform: eje(hasta) }], { duration: lado ? 520 : 620 + 130 * n, fill: "both" });
      viaje.onfinish = llegar;
    };
    r.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      var va = salas.indexOf(b.closest("li")), estaba = salas.indexOf(r.querySelector(".activa")); if (va === estaba) return;
      salas.forEach(function (li, i) { li.classList.toggle("activa", i === va); li.querySelector("button").setAttribute("aria-expanded", i === va); });
      viajar(estaba, va);
    });
    addEventListener("resize", llegar);
  });
});

// =====================================================================================================
// EL ÍNDICE A LA IZQUIERDA (casos): la lista está en el HTML y se queda fija con CSS; aquí solo se marca por cuál parte vas.
// =====================================================================================================
document.addEventListener("DOMContentLoaded", function () {
  var enlaces = [].slice.call(document.querySelectorAll(".lateral a")); if (!enlaces.length) return;
  var metas = enlaces.map(function (a) { return document.getElementById(a.hash.slice(1)).closest(".hoja"); }), actual = -1, esperando = false;
  var marcar = function () {
    esperando = false;
    var va = 0; metas.forEach(function (m, i) { if (m.getBoundingClientRect().top <= innerHeight * .5) va = i; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) va = metas.length - 1;
    if (va === actual) return; actual = va;
    enlaces.forEach(function (a, i) { if (i === va) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
  };
  addEventListener("scroll", function () { if (!esperando) { esperando = true; requestAnimationFrame(marcar); } }, { passive: true });
  addEventListener("resize", marcar);
  // Al elegir una parte queda entera al centro de la pantalla (si no cabe, desde su título)
  enlaces.forEach(function (a, i) {
    a.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || !matchMedia("(min-width: 1001px)").matches) return;
      e.preventDefault(); history.pushState(null, "", a.hash);
      metas[i].scrollIntoView({ block: metas[i].offsetHeight < innerHeight - 40 ? "center" : "start" });
      var h = metas[i].querySelector("h2"); h.tabIndex = -1; h.focus({ preventScroll: true });
    });
  });
  marcar();
});

// EL REPORTE DE EJEMPLO (HubLab): cada célula ya viene calculada en el HTML; el botón elige cuál se ve.
document.addEventListener("DOMContentLoaded", function () {
  var rep = document.querySelector(".reporte"); if (!rep) return;
  var botones = [].slice.call(rep.querySelectorAll(".rep-filtro button")), vistas = [].slice.call(rep.querySelectorAll(".vista-reporte"));
  botones.forEach(function (b, i) {
    b.addEventListener("click", function () {
      botones.forEach(function (x, k) { x.setAttribute("aria-pressed", k === i ? "true" : "false"); });
      vistas.forEach(function (v, k) { v.hidden = k !== i; });
    });
  });
});
