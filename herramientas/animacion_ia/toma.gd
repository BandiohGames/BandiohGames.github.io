extends "res://tools/capturas/itch.gd"
## La animación de «Cómo trabajo con IA», grabada dentro de Your Floor, Sir? con su shader de PS1 y su filtro de televisor.
## Cuenta un arreglo de verdad (docs/PLAYTEST_DIA_23NOV.md, D38): la franja burdeos del macetero del lobby estaba a menos de 1 mm
## del cuerpo y parpadeaba; quedó a 8 mm. Las medidas de antes y de después son las de tools/blender/kit_props.py (commit 8051e6b),
## y solapes.py da «solapes: 1» con las primeras y «solapes: 0» con las segundas. Cuatro tramos de T cuadros, uno por paso.
const T := 102
const DONDE := Vector3(-1.75, 0.0, -9.15)
const LADOS := 12
const GIRO := 165.4   ## como lo gira Hotel._planta en ese lugar
const ANTES := {"filete": [0.262, 0.274, 0.178, 0.186, 0.180, 0.189], "franja": [0.2775, 0.3125, 0.184, 0.190, 0.190, 0.198]}
const ORDEN: Array[String] = ["pie", "cuello", "cuerpo", "labio", "filete", "franja"]
## El temblor de la PS1: cada vértice salta por su cuenta a la grilla de la pantalla. Jugando, a unos metros, ese salto mide varios
## milímetros; de cerca no se notaría, así que aquí va a mano. Con la franja casi pegada al cuerpo la hunde a ratos; a 8 mm, nunca.
const SALTO := 0.0055
const CADA_SALTO := 5   ## cuadros
const AMBAR := Color(1.0, 0.72, 0.22)
const ROJO := Color(1.0, 0.16, 0.08)
var nodo := {}
var capas := 1
var piezas := {}   ## pieza: [vértices, normales] del modelo de hoy
var base := {}
var cam := Camera3D.new()
var raiz := Node3D.new()
var dibujo := Control.new()
var q := 0


## Las piezas salen del modelo del juego: cada superficie se parte en sus trozos sueltos (los que no comparten vértices).
func trozos(malla: Mesh, cual: int) -> Array:
	var a := malla.surface_get_arrays(cual)
	var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
	var n: PackedVector3Array = a[Mesh.ARRAY_NORMAL]
	var ix: PackedInt32Array = a[Mesh.ARRAY_INDEX]
	var de := {}
	var raiz_de := func(p: Vector3i) -> Vector3i:
		while de[p] != p:
			p = de[p]
		return p
	var clave := func(p: Vector3) -> Vector3i: return Vector3i((p * 5000.0).round())
	for p in v:
		de[clave.call(p)] = clave.call(p)
	for i in range(0, ix.size(), 3):
		for o in 2:
			var x: Vector3i = raiz_de.call(clave.call(v[ix[i]]))
			de[raiz_de.call(clave.call(v[ix[i + 1 + o]]))] = x
	var grupos := {}
	for i in range(0, ix.size(), 3):
		var g: Vector3i = raiz_de.call(clave.call(v[ix[i]]))
		if not grupos.has(g):
			grupos[g] = [PackedVector3Array(), PackedVector3Array()]
		for o in 3:
			grupos[g][0].append(v[ix[i + o]] + Vector3(0, 0.02, 0))
			grupos[g][1].append(n[ix[i + o]])
	return grupos.values()


func malla_de(v: PackedVector3Array, n: PackedVector3Array) -> ArrayMesh:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = v
	a[Mesh.ARRAY_NORMAL] = n
	var s := ArrayMesh.new()
	s.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	return s


## La franja o el filete con otras medidas: `f` 0 = las de antes, 1 = las de hoy; `fuera` = cuánto se separa para verla.
func forma(p: String, f: float, fuera := 0.0) -> void:
	var v: PackedVector3Array = piezas[p][0].duplicate()
	var n: PackedVector3Array = piezas[p][1].duplicate()
	var antes: Array = ANTES[p]   # [y de abajo, y de arriba, radio abajo antes y hoy, radio arriba antes y hoy]
	var borde := PackedInt32Array()
	for i in v.size():
		var k := inverse_lerp(antes[0], antes[1], v[i].y)
		var hoy := lerpf(antes[3], antes[5], k)
		var ayer := lerpf(antes[2], antes[4], k)
		var azar := fposmod(sin(roundf(atan2(v[i].z, v[i].x) / TAU * LADOS) * 12.9898 + roundf(k) * 78.233 + float(q / CADA_SALTO) * 37.719 + p.length()) * 43758.5453, 1.0)
		var cuanto := (lerpf(ayer, hoy, f) + fuera + (azar * 2.0 - 1.0) * SALTO) / hoy
		v[i] = Vector3(v[i].x * cuanto, v[i].y, v[i].z * cuanto)
	if fuera > 0.0:   # separada se ve por dentro: sin sus tapas, y con la cara de adentro
		var w := PackedVector3Array()
		var m2 := PackedVector3Array()
		for i in range(0, v.size(), 3):
			if absf(n[i].y) > 0.8:
				continue
			for o in 3:
				w.append(v[i + o])
				m2.append(n[i + o])
			for o: int in [0, 2, 1]:
				w.append(v[i + o] * Vector3(0.985, 1, 0.985))
				m2.append(-n[i + o])
		v = w
		n = m2
	nodo[p].mesh = malla_de(v, n)


func armar() -> void:
	if OS.has_environment("ORIGINAL"):   # (para comparar con el macetero del juego)
		return
	var original: MeshInstance3D
	for mi: MeshInstance3D in m.mundo.find_children("*", "MeshInstance3D", true, false):
		if mi.mesh != null and mi.mesh.resource_path.contains("planta_kentia_a") and mi.global_position.distance_to(DONDE) < 0.1:   # (hay otras en los pisos)
			original = mi
	# la planta queda tal cual; su macetero se cambia por este, pieza por pieza
	capas = original.layers
	var mat := {}
	var sup := {}
	var entera := original.mesh
	var sola := ArrayMesh.new()
	var puestos: Array[Material] = []
	for i in original.mesh.get_surface_count():
		var n := original.mesh.surface_get_material(i).resource_name
		var puesto := original.get_active_material(i)
		if n in ["burdeos", "esmalte", "laton", "tierra"]:
			mat[n] = puesto
			sup[n] = i
		else:
			sola.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, original.mesh.surface_get_arrays(i))
			puestos.append(puesto)
	original.mesh = sola
	for i in puestos.size():
		original.set_surface_override_material(i, puestos[i])
	m.mundo.add_child(raiz)
	raiz.global_position = DONDE
	raiz.rotation_degrees.y = GIRO
	for n: String in mat:
		for g: Array in trozos(entera, sup[n]):
			var caja := AABB(g[0][0], Vector3.ZERO)
			for v: Vector3 in g[0]:
				caja = caja.expand(v)
			var y := caja.get_center().y
			var p := "tierra"
			match n:
				"burdeos": p = "pie" if y < 0.1 else "franja"
				"laton": p = "filete"
				"esmalte": p = "cuello" if y < 0.12 else ("labio" if y > 0.34 else "cuerpo")
			piezas[p] = g
			poner(p, mat[n])
			nodo[p].mesh = malla_de(g[0], g[1])
			print("ok ", p, " ", caja)
	for p: String in ANTES:
		forma(p, 0.0)


func poner(p: String, m0: Material) -> void:
	var mi := MeshInstance3D.new()
	var c := (m0 as ShaderMaterial).duplicate() as ShaderMaterial
	c.set_shader_parameter("rejilla", Arte.REJILLA_CLASICA)
	mi.material_override = c
	mi.layers = capas
	base[p] = c.get_shader_parameter("tinte")
	raiz.add_child(mi)
	nodo[p] = mi


func tenir(p: String, c: Color, cuanto: float) -> void:
	var b: Color = base[p]
	nodo[p].material_override.set_shader_parameter("tinte", b.lerp(Color(c.r * 1.9, c.g * 1.9, c.b * 1.9), cuanto))


## El marco rojo y la cota van dibujados en la imagen chica del juego: pasan por el mismo filtro que lo demás.
func pintar() -> void:
	var y := DONDE.y + 0.295
	if q >= T + 62 and q < 2 * T + 6 and (q >= T + 74 or (q / 3) % 2 == 0):
		var frente := (cam.global_position - DONDE) * Vector3(1, 0, 1)
		var r := Rect2(cam.unproject_position(Vector3(DONDE.x, y, DONDE.z) + frente.normalized() * 0.19), Vector2.ZERO)
		for i in 24:
			if Vector2(cos(TAU * i / 24.0), sin(TAU * i / 24.0)).dot(Vector2(cam.global_position.x - DONDE.x, cam.global_position.z - DONDE.z).normalized()) < -0.05:
				continue   # solo la mitad que se ve
			for h: float in [-0.0175, 0.0175]:
				r = r.expand(cam.unproject_position(Vector3(DONDE.x + cos(TAU * i / 24.0) * 0.19, y + h, DONDE.z + sin(TAU * i / 24.0) * 0.19)))
		dibujo.draw_rect(r.grow(5).abs(), ROJO, false, 2.0)
	if q >= 2 * T + 30 and q < 3 * T - 26:
		var d := (cam.global_position - DONDE) * Vector3(1, 0, 1)
		var lado := d.normalized().rotated(Vector3.UP, 1.35)
		var a := cam.unproject_position(DONDE + lado * 0.189 + Vector3(0, 0.3125, 0))
		var b := cam.unproject_position(DONDE + lado * 0.253 + Vector3(0, 0.3125, 0))
		for p: Vector2 in [a, b]:
			dibujo.draw_line(p.round(), Vector2(p.x, a.y - 34).round(), AMBAR, 2.0)
		dibujo.draw_line(Vector2(a.x, a.y - 30).round(), Vector2(b.x, a.y - 30).round(), AMBAR, 2.0)


func cuadro() -> void:
	var s := func(a: float, b: float) -> float: return smoothstep(a, b, float(q))
	# la cámara: cerca del macetero, siempre un poco en movimiento (el temblor solo se ve al moverse); al final se aleja
	var lejos: float = s.call(3 * T + 38, 4 * T - 14)
	var vaiven := sin(TAU * q / (2.0 * T)) * 0.09 * (1.0 - lejos)
	var de := Vector3(-1.12 + vaiven, 0.66, -8.18).lerp(Vector3(0.55, 1.42, -5.75), lejos)
	cam.look_at_from_position(de, Vector3(-1.75, 0.24, -9.15).lerp(Vector3(-1.05, 0.95, -9.15), lejos))
	cam.fov = lerpf(25.0, 46.0, lejos)
	# el arreglo: la franja sale (exagerada, para verla), y se apoya donde quedó, a 8 mm
	var arregla: float = s.call(2 * T + 12, 2 * T + 28)
	var fuera: float = arregla * (1.0 - s.call(3 * T - 24, 3 * T - 6)) * 0.055
	if nodo.is_empty():
		return
	for p: String in ANTES:
		forma(p, arregla, fuera if p == "franja" else 0.0)
	for p: String in nodo:
		tenir(p, AMBAR, 0.0)
	for i in ORDEN.size():
		var p := ORDEN[i]
		var t1 := float(q - (T + 6 + i * 8))
		var t2 := float(q - (3 * T + 2 + i * 4))
		if t1 >= 0.0 and t1 < 12.0:
			tenir(p, AMBAR, 1.0 - t1 / 12.0)
		elif t2 >= 0.0 and t2 < 10.0:
			tenir(p, AMBAR, 1.0 - t2 / 10.0)
	if q >= T + 62 and q < 2 * T + 12:
		tenir("franja", ROJO, 1.0 if (q >= T + 74 or (q / 3) % 2 == 0) else 0.3)
	dibujo.queue_redraw()


func limpio() -> void:
	for c: CanvasLayer in m.find_children("*", "CanvasLayer", false, false):
		if not (c.is_ancestor_of(m.tubo) or c.is_ancestor_of(m.tubo_trama)):
			c.visible = false
	for capa: Node in m.find_children("*", "CanvasLayer", true, false):   # (la hora del turno y lo que comparta capa con el filtro)
		for c: Node in capa.get_children():
			if c is CanvasItem and not (c in [m.tubo, m.tubo_trama, dibujo] or c.is_ancestor_of(m.tubo) or c.is_ancestor_of(m.tubo_trama)):
				c.visible = false
	m.mapa.modulate.a = 0.0   # (la hora)
	m.tubo.material.set_shader_parameter("con_letras", false)
	cam.make_current()


func viaje() -> void:
	await m.f2_de_pie(1, Vector2(0, -6.4), 0.0)
	await cuadros(30)
	armar()
	m.sub.add_child(cam)
	cam.near = 0.05
	cam.far = m.camara.far
	var luz := OmniLight3D.new()
	luz.light_color = Color(1.0, 0.82, 0.6)
	luz.light_energy = 1.3
	luz.omni_range = 3.2
	m.mundo.add_child(luz)
	luz.global_position = Vector3(-0.7, 1.35, -7.9)
	dibujo.set_anchors_preset(Control.PRESET_FULL_RECT)
	dibujo.draw.connect(pintar)
	m.sub.add_child(dibujo)
	m.en_transicion = true
	RenderingServer.frame_pre_draw.connect(limpio)
	cuadro()
	await cuadros(40)
	var desde := int(OS.get_environment("DESDE")) if OS.has_environment("DESDE") else 0
	var hasta := int(OS.get_environment("HASTA")) if OS.has_environment("HASTA") else 4 * T - 1
	q = desde
	while q <= hasta:
		cuadro()
		await process_frame
		await RenderingServer.frame_post_draw
		root.get_viewport().get_texture().get_image().save_jpg("%s/f_%04d.jpg" % [SAL, q], 0.96)
		k += 1
		q += cada
