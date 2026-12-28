import bpy,bmesh,sys,math,os
from mathutils import Vector,Matrix
a=sys.argv[sys.argv.index('--')+1:]; S,SAL=a[0],a[1]; CU=[int(q) for q in a[2].split(',')] if ',' in a[2] else range(int(a[2]),int(a[3])); FPS=20; N=24; T=math.tau
W,H=(1600,800) if 'chico' not in a else (720,720)
cl=lambda x:max(0,min(1,x)); sm=lambda x:(lambda t:t*t*t*(t*(t*6-15)+10))(cl(x)); sale=lambda x:1-(1-cl(x))**3
def rebote(x):
    x=cl(x); return x*x/.36 if x<.6 else 1-.12*math.sin((x-.6)/.4*math.pi)*(1-(x-.6)/.4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; bpy.ops.import_scene.gltf(filepath=f'{S}/glb/gorra.glb')
src=[o for o in sc.objects if o.type=='MESH'][0]; mats=list(src.data.materials)
for m in mats:
    b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value=.55
    if m.name.startswith('uv_'):
        t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'{S}/tex/props/uniforme.png'); t.interpolation='Closest'; m.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
    else: b.inputs['Metallic'].default_value=.55; b.inputs['Roughness'].default_value=.4
iu=next(i for i,m in enumerate(mats) if m.name.startswith('uv_')); ig=next(i for i,m in enumerate(mats) if m.name.startswith('galon'))
def color(n,c,em):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=.6
    if em: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=em
    return m
hueso=color('hueso',(.86,.76,.56),.55); naranja=color('naranja',(.80,.13,.035),.5); luz=color('luz',(1,.42,.10),1.4)
bm=bmesh.new(); bm.from_mesh(src.data); bm.transform(src.matrix_world); uvl=bm.loops.layers.uv.active
sal=bmesh.new(); sal.from_mesh(src.data); 
# piezas sueltas de la gorra (uniendo los vértices repetidos solo para contarlas)
clave=lambda v:tuple(round(q*2e4) for q in v.co); por={}
for f in bm.faces:
    for v in f.verts: por.setdefault(clave(v),[]).append(f)
visto=set(); grupos=[]
for f in bm.faces:
    if f in visto: continue
    p=[f]; visto.add(f); g=[]
    while p:
        q=p.pop(); g.append(q)
        for v in q.verts:
            for r in por[clave(v)]:
                if r not in visto: visto.add(r); p.append(r)
    grupos.append(g)
grupos.sort(key=len,reverse=True); copa,visera,cordon,b1,b2=grupos
def objeto(n,caras,ms=mats):   # caras: [(puntos, uvs, material, normales)]
    V=[];F=[];U=[];NN=[];M=[]
    for pts,uv,m,nn in caras: F.append(range(len(V),len(V)+len(pts))); V+=[tuple(p) for p in pts]; U+=uv; NN+=nn; M.append(m)
    me=bpy.data.meshes.new(n); me.from_pydata(V,[],F); l=me.uv_layers.new()
    for i,u in enumerate(U): l.data[i].uv=u
    for m in ms: me.materials.append(m)
    for p,m in zip(me.polygons,M): p.material_index=m; p.use_smooth=True
    me.normals_split_custom_set(NN); o=bpy.data.objects.new(n,me); sc.collection.objects.link(o); return o
nl=src.data.corner_normals; nm=src.matrix_world.to_3x3()
def cara(f): return ([l.vert.co.copy() for l in f.loops],[tuple(l[uvl].uv) for l in f.loops],f.material_index,[tuple((nm@nl[l.index].vector).normalized()) for l in f.loops])
bm.faces.index_update(); k=0
for f in bm.faces:
    for l in f.loops: l.index=k; k+=1
ang=lambda x,y:math.atan2(x,-y)%T
seg=[[] for _ in range(N)]; tapas=[[],[]]
for f in copa:
    c=cara(f); r=[math.hypot(p.x/.0895,p.y/.094) for p in c[0]]
    if max(r)<.32: tapas[0].append(c)
    elif min(r)>.87 and max(r)<.93 and min(p.z for p in c[0])>.05 : tapas[1].append(c)
    else:
        m=sum(c[0],Vector())/3; seg[int(ang(m.x,m.y)/T*N)%N].append(c)
for tp in tapas:   # las dos tapas redondas, en gajos: así también se arman tramo a tramo
    borde={}
    for pts,uv,m,nn in tp:
        for p,u,q in zip(pts,uv,nn): borde[round(ang(p.x,p.y)/T*N)%N]=(p,u,q)
    if len(borde)<N: print('TAPA incompleta',len(borde)); continue
    c=sum((b[0] for b in borde.values()),Vector())/N; cu=tuple(sum(b[1][i] for b in borde.values())/N for i in(0,1)); cn=tuple(sum((Vector(b[2]) for b in borde.values()),Vector()).normalized())
    for j in range(N):
        A,B=borde[j],borde[(j+1)%N]; pts=[A[0],B[0],c]
        if ((B[0]-A[0]).cross(c-A[0])).dot(Vector(cn))<0: pts,uu,nn=[B[0],A[0],c],[B[1],A[1],cu],[B[2],A[2],cn]
        else: uu,nn=[A[1],B[1],cu],[A[2],B[2],cn]
        seg[j].append((pts,uu,tp[0][2],nn))
print('caras por tramo',{len(s) for s in seg},'tapas',[len(t) for t in tapas])
gajos=[objeto('g%d'%j,s) for j,s in enumerate(seg)]
visera,cordon,b1,b2=[objeto(n,[cara(f) for f in g]) for n,g in (('visera',visera),('cordon',cordon),('b1',b1),('b2',b2))]
def celda(z0,z1):
    u=[u for s in seg for pts,uv,m,nn in s if m==iu and z0<sum(p.z for p in pts)/3<z1 and all(math.hypot(p.x/.0895,p.y/.094)>.99 for p in pts) for u in uv]; return min(q[0] for q in u),max(q[0] for q in u),min(q[1] for q in u),max(q[1] for q in u)
cb,cc=celda(.014,.03),celda(.046,.06); src.hide_render=True
# los anillos: 24 lados como la gorra y su misma tela
ANI=[(.013,.090,.0135,cb),(.0345,.088,.0085,None),(.055,.0985,.0145,cc),(.083,.1015,.0145,cc),(.1085,.094,.0125,cc)]; aros=[]
for z,R,g,ce in ANI:
    gj=[]
    for j in range(N):
        cs=[]
        for q in range(8):
            P=[];U=[];NN=[]
            for dj,dq in((0,0),(1,0),(1,1),(0,1)):
                A=T*(j+dj)/N; B=T*(q+dq)/8; n=Vector((math.sin(A)*math.cos(B),-math.cos(A)*math.cos(B),math.sin(B))); P.append(Vector((math.sin(A)*(R-g*.5),-math.cos(A)*(R-g*.5),0))+n*g); NN.append(tuple(n))
                U.append((ce[0]+(ce[1]-ce[0])*(j+dj)/N,ce[2]+(ce[3]-ce[2])*abs((q+dq)/4-1)) if ce else (.1,.1))
            cs.append((P,U,iu if ce else ig,NN))
        for dj,sg in((0,-1),(1,1)):   # las puntas de cada tramo van tapadas: al abrirse no se ven huecos
            A=T*(j+dj)/N; tg=Vector((math.cos(A),math.sin(A),0))*sg; P=[]
            for q in range(8):
                B=T*q/8*sg; n=Vector((math.sin(A)*math.cos(B),-math.cos(A)*math.cos(B),math.sin(B))); P.append(Vector((math.sin(A)*(R-g*.5),-math.cos(A)*(R-g*.5),0))+n*g)
            if (P[1]-P[0]).cross(P[2]-P[0]).dot(tg)<0: P.reverse()
            cs.append((P,[((ce[0]+ce[1])/2,(ce[2]+ce[3])/2)]*8 if ce else [(.1,.1)]*8,iu if ce else ig,[tuple(tg)]*8))
        gj.append(objeto('a',cs))
    aros.append((z,gj))
# la tapa de la versión con anillos: la tela de arriba de la gorra, abombada y metida en el último anillo; cae y se recoge con él
for j in range(N):
    cs=[]
    for pts,uv,m,nn in seg[j]:
        rr=[math.hypot(p.x/.0895,p.y/.094) for p in pts]
        if m!=iu or sum(q[2] for q in nn)/len(nn)<.6 or min(p.z for p in pts)<.06: continue
        P=[];NN=[]
        for p,e in zip(pts,rr):
            e=min(1,e/1.1); A=ang(p.x,p.y); P.append(Vector((math.sin(A)*.089*e,-math.cos(A)*.089*e,.0055+.010*(1-e*e)))); NN.append(tuple(Vector((math.sin(A)*.22*e,-math.cos(A)*.22*e,1)).normalized()))
        cs.append((P,uv,m,NN))
    o=objeto('tapa',cs); o.parent=aros[4][1][j]
fu=bpy.data.fonts.load(S+'/HotelHUD.ttf')
def letras(txt,alto,R,modo,mat,z=0,sep=1.0):   # cada letra, un objeto curvado
    out=[];x=0;L=[]
    for ch in txt:
        cu=bpy.data.curves.new('l','FONT'); cu.font=fu; cu.body=ch; cu.size=1; cu.extrude=.06; cu.resolution_u=1; o=bpy.data.objects.new('l',cu); sc.collection.objects.link(o); bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o)
        xs=[v.co.x for v in me.vertices]; w=(max(xs)-min(xs)) if xs else .32; L.append((me,x-(min(xs) if xs else 0),bool(xs))); x+=w+.11*sep
    alt=max(v.co.y for me,_,h in L if h for v in me.vertices); e=alto/.72
    for me,x0,h in L:
        if not h: continue
        b=bmesh.new(); b.from_mesh(me); bmesh.ops.triangulate(b,faces=b.faces); b.to_mesh(me); b.free(); an=[]
        cx=(min(v.co.x for v in me.vertices)+max(v.co.x for v in me.vertices))/2+x0-x/2
        for v in me.vertices:
            A=(v.co.x+x0-x/2)*e/R; an.append(A); y=v.co.y*e; s=v.co.z*e
            v.co=(math.sin(A)*(R+s),-math.cos(A)*(R+s),y-alto/2) if modo=='aro' else (math.sin(A)*(R-y),-math.cos(A)*(R-y),s+.06*e)
        me.materials.clear(); me.materials.append(mat); o=bpy.data.objects.new('l',me); sc.collection.objects.link(o); out.append((o,(min(an)+max(an))/2))
    return out
EN='en' in a
TA=letras('LOOKS LIKE' if EN else 'PARECEN',.0155,.1015+.0145*.5-.0006,'aro',hueso); TB=letras('TIRES' if EN else 'NEUMÁTICOS',.0155,.0985+.0145*.5-.0006,'aro',hueso)
F1=letras('A SINGLE LINE' if EN else 'UNA SOLA LÍNEA',.036,.232,'piso',naranja); F2=letras('NOW IN THE GUIDE' if EN else 'QUEDÓ EN LA GUÍA',.032,.232,'piso',naranja)
# la línea: el perfil de verdad
PP=[(1,0,0),(1,.005,.005),(1.022,.0065,.0065),(1.022,.0095,.0095),(1,.011,.011),(1,.032,.033),(1.022,.0335,.0345),(1.022,.0365,.0375),(1,.038,.039),(1.045,.045,.052),(1.10,.055,.067),(1.135,.064,.078),(1.152,.0665,.0805),(1.145,.07,.084),(1.115,.071,.085),(.75,.0745,.0865),(.3,.0755,.086),(0,.0755,.086)]
def perfil(A,sal=.0012):
    o=[]
    for e,z0,z1 in PP: y=-math.cos(A)*.094*e; o.append(Vector((math.sin(A)*(.0895*e+sal),y-math.cos(A)*sal,z0+(z1-z0)*(y/.094+1.2)/2.4+(sal if e<1.12 and z0>.07 else 0))))
    return o
cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0018; cu.bevel_resolution=1; sp=cu.splines.new('POLY'); sp.points.add(len(PP)-1); cu.materials.append(luz); linea=bpy.data.objects.new('t',cu); sc.collection.objects.link(linea)
fl=bpy.data.lights.new('fl','POINT'); fl.color=(1,.42,.12); fl.shadow_soft_size=.02; flo=bpy.data.objects.new('fl',fl); sc.collection.objects.link(flo)
# piso, luces y cámara de frente
piso=color('piso',(.014,.009,.014),0); pb=next(x for x in piso.node_tree.nodes if x.type=='BSDF_PRINCIPLED'); pb.inputs['Specular IOR Level'].default_value=0; pb.inputs['Roughness'].default_value=1; bpy.ops.mesh.primitive_plane_add(size=6,location=(0,0,-.031)); bpy.context.object.data.materials.append(piso); 
r=.17; c=Vector((0,-.075,.026 if W>H else .014)); cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.lens=55.1 if W>H else 62; cam.data.clip_start=.01; d=Vector((0,-1,.56)).normalized(); cam.location=c+d*(1.13 if W>H else .79); cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
for v,e,col,z in (((1.1,-.7,1.3),2.6,(1,.74,.46),.2),((-1.3,-.75,.42),2.1,(.40,.48,1),.2),((0,1.2,1.1),2.4,(1,.40,.22),.2)):
    l=bpy.data.lights.new('l','AREA'); l.energy=e*1.85; l.color=col; l.size=z; o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=Vector(v)*.5; o.rotation_euler=(c-o.location).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.0097,.0052,.006,1)
sc.render.engine='BLENDER_EEVEE'; sc.eevee.taa_render_samples=48; sc.render.use_persistent_data=True; sc.view_settings.view_transform='Standard'; sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.image_settings.file_format='JPEG'; sc.render.image_settings.quality=94
def ver(o,v): o.hide_render=not v
Z=lambda A:Matrix.Rotation(A,4,'Z'); Tr=lambda *q:Matrix.Translation(q)
A0=T*4/24   # donde se cierran los anillos y nace la línea (adelante, a la derecha)
for i in CU:
    s=i/FPS; gira=-1.7*(1-sale((s-.1)/1.5)); cierra=sm((s-3.1)/.85)
    for k,(z,gj) in enumerate(aros):
        q=(s-.05-.13*k)/.5; dz=(1-rebote(q))*.42; v=q>0 and cierra<.999
        for j,o in enumerate(gj):   # el anillo se desarma hacia la línea, tramo a tramo
            de=((j+.5)/N-4/24)%1; ver(o,v and de<=1-cierra); k==4 and ver(o.children[0],v and de<=1-cierra); o.matrix_world=Tr(0,0,z+dz)@(Z(gira) if cierra==0 else Matrix.Identity(4))
        for L,kk in((TB,2),(TA,3)):
            if kk==k:
                for m_,(o,A) in enumerate(L):   # las letras llegan cuando los anillos ya están quietos: son la respuesta
                    e=sale((s-1.45-.02*(m_+(len(TA) if kk==2 else 0)))/.3); C=(math.sin(A)*.105,-math.cos(A)*.105,0); ver(o,v and e>.02 and ((A/T)-4/24)%1<=1-cierra); o.matrix_world=Tr(0,0,z+dz)@Tr(*C)@Matrix.Scale(max(.01,e),4)@Tr(*[-q for q in C])
    nace=sm((s-3.95)/.55); av=(s-4.9)/2.4; paso=cl(av)*N; tras=max(0,av)*N; pe=min(N,math.floor(paso)+sm((paso%1)/.7)) if av<1 else N; A=A0+T*pe/N
    ver(linea,3.95<s<7.6); cu.bevel_factor_end=max(.001,nace); cu.bevel_factor_start=sm((s-7.32)/.25)*.999
    for p,v in zip(sp.points,perfil(A)): p.co=(*v,1)
    flo.location=(math.sin(A)*.135,-math.cos(A)*.135,.05); fl.energy=.35*nace*(1-sm((s-7.32)/.3))
    fin=sm((s-10.42)/.35); alto=.5*fin; vuel=.15*math.sin(math.pi*sm((s-8.25)/.75)); base=Tr(0,0,alto)@Z(vuel)
    j0=4
    for j,o in enumerate(gajos):
        n=(j-j0)%N; e=sale((tras-n-1)/1.3); ver(o,tras>n+1 and fin<1); m=T*(j+.5)/N; q=(1-e)*.022; o.matrix_world=base@Tr(math.sin(m)*q,-math.cos(m)*q,0)
    for o,t0,mv in((cordon,7.6,(0,-.05,.12)),(b1,7.85,(-.1,0,0)),(b2,7.85,(.1,0,0))):
        e=sm((s-t0)/.38); ver(o,e>0.02 and fin<1); o.matrix_world=base@Tr(*[q*(1-e) for q in mv])
    ver(visera,True); visera.matrix_world=Z(vuel)   # la visera negra no se va nunca: todo se arma sobre ella y el bucle no queda vacío
    for L,ent,sa in((F1,None,8.15),(F2,8.4,10.4)):
        for n,(o,A) in enumerate(L):
            if ent is None:   # se levanta cuando la línea le pasa por encima
                pas=((A/T-4/24)%1)*N; e=sale((pe-pas)/.9) if av>0 else 0
            else: e=sale((s-ent-.025*n)/.3)
            e*=1-sm((s-sa-.015*n)/.22); ver(o,e>.01); o.matrix_world=Tr(0,0,-.031-(1-e)*.012)@Matrix.Scale(max(.01,e),4,(0,0,1))
    sc.render.filepath=f'{SAL}/f_{i:04d}.jpg'; bpy.ops.render.render(write_still=True)
