"""La gorra que gira en Juegos: la del juego en sus 24 tramos, los anillos de la primera versión (reconstruidos) y la línea que la tornea.
Usa las mismas piezas que gorra.py (el video anterior) y deja img/3d/gorra.bin y gorra.webp, que sitio.js dibuja como el mapache.
    blender --background --factory-startup --python herramientas/animacion_ia/gorra3d.py -- <trabajo> <piezas.json>
    python herramientas/animacion_ia/gorra3d.py <piezas.json>
Piezas: 1-24 tramos de la gorra, 30 visera, 31 cordón, 32 y 33 botones, 100 + anillo × 24 + tramo (y 250 + lo mismo, las puntas que lo
tapan mientras se recoge), 400 + posición de la línea."""
import json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
if '--' in sys.argv:
    trabajo, salida = sys.argv[sys.argv.index('--') + 1:][:2]
    sys.argv = sys.argv[:sys.argv.index('--') + 1] + [trabajo, '', '0', '0']
    g = open(os.path.join(AQUI, 'gorra.py'), encoding='utf-8').read().split('fu=bpy.data.fonts.load')[0].replace('range(8)', 'range(6)').replace('B=T*(q+dq)/8', 'B=T*(q+dq)/6').replace('abs((q+dq)/4-1)', 'abs((q+dq)/3-1)').replace('B=T*q/8*sg', 'B=T*q/6*sg').replace(']*8', ']*6')
    exec(g)
    partes = []
    def suma(o, pieza, puntas=None):
        me = o.data; me.calc_loop_triangles(); uv = me.uv_layers[0].data; nn = me.corner_normals; por = {}
        for t in me.loop_triangles:
            v, n, u = por.setdefault((me.materials[t.material_index].name, puntas if puntas and len(me.polygons[t.polygon_index].vertices) == 6 else pieza), ([], [], []))
            for l in t.loops:
                p = me.vertices[me.loops[l].vertex_index].co; q = nn[l].vector; v.append([p.x, p.z, -p.y]); n.append([q.x, q.z, -q.y]); u.append([uv[l].uv.x, 1 - uv[l].uv.y])
        for (m, k), (v, n, u) in por.items(): partes.append([m, v, n, u, k])
    for j, o in enumerate(gajos): suma(o, 1 + j)
    for o, k in ((visera, 30), (cordon, 31), (b1, 32), (b2, 33)): suma(o, k)
    for k, (z, gj) in enumerate(aros):
        for j, o in enumerate(gj):
            for x in [o] + list(o.children):
                i = len(partes); suma(x, 100 + k * 24 + j, 250 + k * 24 + j)
                for p in partes[i:]: p[1] = [[a, b + z, c] for a, b, c in p[1]]
    colores = {m.name: list(next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value)[:3] for m in mats}
    json.dump([colores, partes], open(salida, 'w'))
else:
    import numpy as np
    sys.path.insert(0, os.path.dirname(AQUI)); import objetos3d
    colores, crudas = json.load(open(sys.argv[1])); partes = []
    for m, v, n, u, pieza in crudas: partes.append((m, colores[m], np.array(v), np.array(n), np.array(u), np.arange(len(v)).reshape(-1, 3), pieza))
    # la línea: el perfil de verdad, un tubo de tres lados en cada una de las 24 posiciones
    PP = [(1, 0, 0), (1, .032, .033), (1.022, .0335, .0345), (1.022, .0365, .0375), (1, .038, .039), (1.045, .045, .052), (1.10, .055, .067), (1.135, .064, .078), (1.152, .0665, .0805), (1.145, .07, .084), (1.115, .071, .085), (.75, .0745, .0865), (.3, .0755, .086), (0, .0755, .086)]
    for j in range(24):
        A = j / 24 * 2 * np.pi; s, c = np.sin(A), np.cos(A); lado = np.array([c, 0, -s]); eje = []
        for e, z0, z1 in PP: y = -c * .094 * e; eje.append([s * .0895 * e, z0 + (z1 - z0) * (y / .094 + 1.2) / 2.4, -y])
        eje = np.array(eje); d = np.gradient(eje, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; fuera = np.cross(d, lado); v, n = [], []
        aro = [[lado * np.cos(q) + f * np.sin(q) for q in np.arange(3) * 2 * np.pi / 3 + np.pi / 6] for f in fuera]
        for i in range(len(eje) - 1):
            for q in range(3):
                r = (q + 1) % 3; a, b, cc, dd = [(eje[x] + aro[x][w] * .0026, aro[x][w]) for x, w in ((i, q), (i, r), (i + 1, r), (i + 1, q))]
                for t in ((a, b, cc), (a, cc, dd)):
                    if np.dot(np.cross(t[1][0] - t[0][0], t[2][0] - t[0][0]), t[0][1] + t[1][1] + t[2][1]) < 0: t = (t[0], t[2], t[1])
                    v += [x[0] for x in t]; n += [x[1] for x in t]
        partes.append(('linea', [1, .30, .06], np.array(v), np.array(n), np.zeros((len(v), 2)), np.arange(len(v)).reshape(-1, 3), 400 + j))
    objetos3d.exportar('gorra', None, partes)
