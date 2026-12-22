"""Rendu produit 3D du Liquid Brun (Blender/Cycles).
usage: python3 liquid_brun.py sortie.png police.ttf largeur hauteur echantillons"""
import bpy, bmesh, math, random, sys, os, tempfile
import numpy as np
from mathutils import Vector, Matrix, noise
OUT, FONT, W, H, SPP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
COL = S.collection

# ---------- outils ----------
def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(((x+.055)/1.055)**2.4 if x > .04045 else x/12.92 for x in c)+(1,)

def mat(name, color, rough=.4, metal=0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m

def noisy(m, c1, c2, scale=5, detail=8, bump=.2, bscale=None, stretch=(1, 1, 1), lo=.35, hi=.65, dist=.02):
    """couleur bruitee + relief"""
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
    l.new(tc.outputs['Object'], mp.inputs[0])
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail
    l.new(mp.outputs[0], t.inputs['Vector'])
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    e[0].position, e[1].position = lo, hi; e[0].color, e[1].color = lin(c1), lin(c2)
    l.new(t.outputs[0], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color'])
    t2 = n.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value = bscale or scale*3; t2.inputs['Detail'].default_value = 6
    l.new(mp.outputs[0], t2.inputs['Vector'])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = dist
    l.new(t2.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
    return m

def obj(name, verts, faces, m, smooth=False, bevel=0, sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.append(m)
    if smooth: me.shade_smooth()
    if bevel:
        d = o.modifiers.new('b', 'BEVEL'); d.width = bevel; d.segments = 4; d.limit_method = 'ANGLE'; d.angle_limit = math.radians(12); d.harden_normals = True
        me.shade_smooth()
    if sub: d = o.modifiers.new('s', 'SUBSURF'); d.levels = d.render_levels = sub
    return o

def loft(name, secs, m, bevel=.012, **k):
    v = [p for s in secs for p in s]; n = len(secs[0]); f = []
    for i in range(len(secs)-1):
        for j in range(n): f.append((i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j))
    f += [tuple(range(n)), tuple(range(len(v)-n, len(v)))]
    return obj(name, v, f, m, bevel=bevel, **k)

def octo(z, w, f, d, s=None):
    """octogone: w demi-largeur, f demi-face avant, d demi-profondeur"""
    s = d*.45 if s is None else s
    return [(-f, -d, z), (f, -d, z), (w, -s, z), (w, s, z), (f, d, z), (-f, d, z), (-w, s, z), (-w, -s, z)]

def place(o, loc, rot=(0, 0, 0), sc=1):
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; o.scale = (sc,)*3 if not hasattr(sc, '__len__') else sc
    return o

def dup(o, *a):
    c = o.copy(); COL.objects.link(c); return place(c, *a)

def tube(name, pts, r, m, radii=None, res=6):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True
    s = c.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u = True; s.order_u = 4; c.resolution_u = 10
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = radii[i] if radii else 1
    o = bpy.data.objects.new(name, c); COL.objects.link(o); c.materials.append(m); return o

# ---------- flacon ----------
gold = mat('or', 'F2D9A8', .16, 1)
def lacquer(name, top, bot):
    m = mat(name, top, .36, .3, Coat_Weight=.6, Coat_Roughness=.08)
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    g = n.new('ShaderNodeNewGeometry'); s = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'], s.inputs[0])
    r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = 3.7; l.new(s.outputs[2], r.inputs[0])
    c = n.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color = lin(bot); c.color_ramp.elements[1].color = lin(top)
    l.new(r.outputs[0], c.inputs[0]); l.new(c.outputs[0], b.inputs['Base Color']); return m
front = lacquer('laque_face', '8E3219', '6A2412')
side = lacquer('laque_cote', 'A65A3E', 'D09A7C')

loft('socle', [octo(0, .90, .56, .62), octo(.09, .975, .605, .68), octo(.25, .975, .605, .68)], gold)
body = loft('corps', [octo(.25, .955, .595, .665), octo(3.78, .75, .43, .52)], front, .018)
body.data.materials.append(side)
for p in body.data.polygons:
    if abs(p.normal.x) > .3: p.material_index = 1
loft('epaule', [octo(3.78, .77, .44, .54), octo(3.95, .77, .44, .54), octo(4.05, .60, .34, .42)], gold)
loft('col', [octo(4.03, .53, .30, .37), octo(4.28, .53, .30, .37)], gold)
loft('bague', [octo(4.26, .56, .32, .39), octo(4.38, .72, .43, .50), octo(4.41, .72, .43, .50)], gold)
cap = loft('bouchon', [octo(4.41, .74, .44, .52), octo(5.03, .74, .44, .52)], front, .018)
cap.data.materials.append(side)
for p in cap.data.polygons:
    if abs(p.normal.x) > .3: p.material_index = 1
loft('dessus', [octo(5.03, .75, .445, .53), octo(5.07, .75, .445, .53), octo(5.13, .62, .36, .43)], gold)

tilt = math.atan((.665-.52)/3.53)
def onfront(x, z, off): return Matrix.Translation((x, -(.665-(z-.25)*math.tan(tilt))-off, z)) @ Matrix.Rotation(math.pi/2-tilt, 4, 'X')
def sq(h, z): return [(-h, -h, z), (h, -h, z), (h, h, z), (-h, h, z)]
dark = mat('cadre', '8A7048', .22, 1); ruby = mat('pierre', 'F3DFC4', .03, 0, Transmission_Weight=.7, IOR=1.7)
for nm, secs, m in (('emb0', [sq(.30, 0), sq(.30, .05)], gold), ('emb1', [sq(.27, .045), sq(.27, .07), sq(.13, .13)], dark),
                    ('emb2', [sq(.13, .125), sq(.13, .15)], gold), ('emb3', [sq(.10, .145), sq(.10, .165), sq(.05, .2)], ruby)):
    loft(nm, secs, m, .004).matrix_world = onfront(0, 3.05, 0)
font = bpy.data.fonts.load(FONT)
goldtxt = mat('or_texte', 'EBC58C', .28, 1, Emission_Color=lin('EBC58C'), Emission_Strength=.12)
for t, z in (('LIQUID', 1.0), ('BRUN', .76)):
    c = bpy.data.curves.new(t, 'FONT'); c.body = t; c.font = font; c.size = .27; c.align_x = 'CENTER'; c.space_character = 1.13; c.extrude = .003
    c.materials.append(goldtxt); o = bpy.data.objects.new(t, c); COL.objects.link(o); o.matrix_world = onfront(0, z, .004)

# ---------- decor ----------
table = noisy(mat('marbre', '2A130A', .16, 0, Coat_Weight=.5, Coat_Roughness=.05), '120704', '45200F', .9, 12, .05, 6)
n, l = table.node_tree.nodes, table.node_tree.links
b = n['Principled BSDF']; tc = n.new('ShaderNodeTexCoord'); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = .9; t.inputs['Detail'].default_value = 9; t.inputs['Distortion'].default_value = .7
l.new(tc.outputs['Object'], t.inputs[0]); r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
e[0].position = .488; e[0].color = (0, 0, 0, 1); e[1].position = .5; e[1].color = (1, 1, 1, 1); q = e.new(.512); q.color = (0, 0, 0, 1)
l.new(t.outputs[0], r.inputs[0]); mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; old = b.inputs['Base Color'].links[0].from_socket
l.new(r.outputs[0], mx.inputs[0]); l.new(old, mx.inputs[6]); mx.inputs[7].default_value = lin('7A4A2C'); l.new(mx.outputs[2], b.inputs['Base Color'])
obj('table', [(-14, -9, 0), (14, -9, 0), (14, 9, 0), (-14, 9, 0)], [(0, 1, 2, 3)], table)
wall = noisy(mat('mur', '3A1C0E', .8), '140A06', '5C3A22', .55, 10, .5, 2, lo=.3, hi=.75)
obj('mur', [(-16, 8, -1), (16, 8, -1), (16, 8, 14), (-16, 8, 14)], [(0, 1, 2, 3)], wall)

# --- orange coupee (texture calculee)
N = 1024; y, x = np.mgrid[0:N, 0:N]; u = (x-N/2+.5)/(N/2); v = (y-N/2+.5)/(N/2)
rr = np.hypot(u, v); th = np.arctan2(v, u); k = 10; rng = np.random.default_rng(3)
ph = (th/(2*np.pi)*k + .06*np.sin(3*th)) % 1; seg = np.floor((th/(2*np.pi)*k + .06*np.sin(3*th)) % k).astype(int)
edge = np.minimum(ph, 1-ph)*2*np.pi/k*rr
def sm(a, b, t): t = np.clip((t-a)/(b-a), 0, 1); return t*t*(3-2*t)
pulp = sm(.008, .03, edge)*sm(.10, .17, rr)*(1-sm(.80, .84, rr))
ang = rng.random((k, 240)); fib = ang[seg, (ph*42+rr*3).astype(int) % 240]; fib2 = ang[seg, ((ph*90).astype(int)+(rr*9).astype(int)*17) % 240]
tone = .72+.22*fib+.16*fib2-.12*sm(.3, .8, rr)
p_col = np.stack([.93*tone, .30*tone**1.7, .018*tone], -1); pith = np.array([.90, .62, .30]); rind = np.array([.86, .23, .01])
a = pulp[..., None]; img = p_col*a+pith*(1-a); rk = sm(.92, .95, rr)[..., None]; img = img*(1-rk)+rind*rk
im = bpy.data.images.new('orange', N, N, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'
im.pixels.foreach_set(np.concatenate([np.clip(img, 0, 1), np.ones((N, N, 1))], -1).astype('f').ravel())
hgt = bpy.data.images.new('orange_h', N, N, float_buffer=True); hgt.colorspace_settings.name = 'Non-Color'
hv = (a[..., 0]*(.5+.35*fib+.15*fib2))[..., None]; hgt.pixels.foreach_set(np.concatenate([hv]*3+[np.ones((N, N, 1))], -1).astype('f').ravel())
flesh = mat('pulpe', 'FF8010', .16, 0, Subsurface_Weight=.35, Subsurface_Scale=.12, Coat_Weight=.6, Coat_Roughness=.06)
flesh.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (1, .35, .08)
n, l = flesh.node_tree.nodes, flesh.node_tree.links; b = n['Principled BSDF']
ti = n.new('ShaderNodeTexImage'); ti.image = im; l.new(ti.outputs[0], b.inputs['Base Color'])
th_ = n.new('ShaderNodeTexImage'); th_.image = hgt; bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .03
l.new(th_.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b.inputs['Normal'])
peel = noisy(mat('zeste', 'E8700A', .36, 0, Subsurface_Weight=.15, Subsurface_Scale=.05, Coat_Weight=.3), 'D85A05', 'F08A18', 2, 3, .35, 26)
def half(R):
    vs, fs = [], []; A, B = 64, 20
    for i in range(B+1):
        p = i/B*math.pi/2
        for j in range(A): q = j/A*2*math.pi; vs.append((R*math.cos(p)*math.cos(q), R*math.cos(p)*math.sin(q), -R*math.sin(p)))
    for i in range(B):
        for j in range(A): fs.append((i*A+j, i*A+(j+1) % A, (i+1)*A+(j+1) % A, (i+1)*A+j))
    o = obj('orange', vs, fs, peel, True)
    d = obj('coupe', [(R*math.cos(j/A*2*math.pi), R*math.sin(j/A*2*math.pi), 0) for j in range(A)], [tuple(range(A))], flesh)
    uv = d.data.uv_layers.new()
    for lp in d.data.loops: c = d.data.vertices[lp.vertex_index].co; uv.data[lp.index].uv = (c.x/R/2+.5, c.y/R/2+.5)
    d.parent = o; return o
place(half(1.02), (-2.15, 1.15, .98), (78, 0, 24))
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1.08, location=(-3.55, 2.6, 1.05)); s = bpy.context.object; s.data.materials.append(peel); s.data.shade_smooth()

# --- cannelle
cin = noisy(mat('cannelle', '8A4520', .72), '5E2A12', 'A65C2E', 3, 9, .7, 9, (6, 6, .7), .3, .7)
def stick(L, R, seed):
    rd = random.Random(seed); prof = []; M = 46; T = 2.6*math.pi; tk = .035
    for i in range(M):           # double enroulement
        s_ = -1+2*i/(M-1); q = s_*T; rad = R*(1-.62*abs(s_)**.9); cx = R*.36*(1 if s_ > 0 else -1)*min(1, abs(s_)*3)
        prof.append((cx+rad*.62*math.sin(q)*(1 if s_ > 0 else 1), rad*(.8 if abs(s_) < .15 else .9)*(-math.cos(q))))
    vs, fs = [], []; Z = 26
    for k_ in range(Z):
        z = (k_/(Z-1)-.5)*L
        for i, (a_, b_) in enumerate(prof):
            w = 1+.05*noise.noise((a_*4, b_*4+seed, z*1.5)); vs.append((a_*w, b_*w, z+(.04*noise.noise((i*.3, seed, 1)) if k_ in (0, Z-1) else 0)))
    for k_ in range(Z-1):
        for i in range(M-1): fs.append((k_*M+i, k_*M+i+1, (k_+1)*M+i+1, (k_+1)*M+i))
    o = obj('cannelle', vs, fs, cin, True); d = o.modifiers.new('e', 'SOLIDIFY'); d.thickness = tk; return o
grp = [((-2.0, -.55, .17), 0), ((-1.86, -.88, .17), 2), ((-1.95, -.70, .44), -2)]
for i, (p, dz) in enumerate(grp): place(stick(1.75, .19, i+1), p, (90, 0, 62+dz))
twine = noisy(mat('ficelle', 'C9A36B', .9), 'A98350', 'DDBd88'.upper(), 20, 4, .8, 60)
ax = Vector((math.sin(math.radians(62)), -math.cos(math.radians(62)), 0)); sd = Vector((ax.y, -ax.x, 0)); ctr = Vector((-1.94, -.71, .25))
for w in range(4):
    pts = []
    for j in range(25):
        q = j/24*2*math.pi; pts.append(ctr+ax*(.05*w-.08+.01*math.sin(3*q))+sd*(.41*math.cos(q)*(1-.32*max(0, math.sin(q))))+Vector((0, 0, .34*math.sin(q)+(.08 if math.sin(q) > 0 else 0))))
    tube('ficelle', pts, .02, twine)

# --- badiane
pod = noisy(mat('badiane', '5A2A14', .55), '3A170A', '7E4020', 6, 6, .6, 18); seed_m = mat('graine', '8A3A12', .1, 0, Coat_Weight=1)
def anise(loc, rot, sc):
    root = bpy.data.objects.new('anis', None); COL.objects.link(root)
    for a_ in range(8):
        L = .42*random.uniform(.88, 1.1); vs, fs = [], []; A, B = 14, 9
        for i in range(A):
            t_ = i/(A-1); w = .105*math.sin(math.pi*min(1, t_*.93+.06))**.75*(1-.25*t_)+.004; lift = .05*t_**3
            for j in range(B):
                s_ = -1+2*j/(B-1); open_ = .55+.5*math.sin(math.pi*t_)
                vs.append((.04+t_*L, w*math.sin(s_*2.35)*open_, -w*math.cos(s_*2.35)*1.1+.09+lift))
        for i in range(A-1):
            for j in range(B-1): fs.append((i*B+j, i*B+j+1, (i+1)*B+j+1, (i+1)*B+j))
        o = obj('gousse', vs, fs, pod, True, sub=1); d = o.modifiers.new('e', 'SOLIDIFY'); d.thickness = .016; o.parent = root
        o.rotation_euler = (random.uniform(-.12, .12), random.uniform(-.08, .05), a_*math.pi/4+random.uniform(-.06, .06))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12); g = bpy.context.object; g.scale = (.075, .038, .045); g.data.materials.append(seed_m); g.data.shade_smooth()
        g.parent = root; q = o.rotation_euler.z; g.location = (.26*math.cos(q), .26*math.sin(q), .085); g.rotation_euler = (0, 0, q)
    place(root, loc, rot, sc)
anise((-1.35, -1.75, .02), (4, 0, 10), 1.05); anise((-2.75, -1.35, .02), (0, 5, 40), .8); anise((1.45, -2.0, .02), (0, 0, 28), .72)

# --- vanille
van = noisy(mat('vanille', '1E0E08', .34, 0, Coat_Weight=.4, Coat_Roughness=.2), '100603', '3A1D10', 8, 6, .8, 14, (1, 1, 1))
def vanilla(p0, ang, L, bend, z=.06):
    pts, rad = [], []; a_ = math.radians(ang)
    for i in range(12):
        t_ = i/11; d_ = bend*math.sin(t_*math.pi)+.03*math.sin(9*t_)
        pts.append((p0[0]+math.cos(a_)*t_*L-math.sin(a_)*d_, p0[1]+math.sin(a_)*t_*L+math.cos(a_)*d_, z+.05*math.sin(t_*5)**2)); rad.append((.35+.65*math.sin(math.pi*min(1, t_*.9+.1))**.5)*random.uniform(.88, 1.1))
    rad[-1] = .3; tube('vanille', pts, .062, van, rad)
vanilla((.95, -.95), 12, 2.5, .22); vanilla((1.0, -.75), 3, 2.6, -.18, .07); vanilla((1.15, -.62), 17, 2.3, .15, .15)

# --- fleurs blanches
pet = mat('petale', 'FFF6E8', .5, 0, Subsurface_Weight=.5, Subsurface_Scale=.08); sta = mat('etamine', 'F2D27A', .5); tip = mat('anthere', 'D98A1E', .6)
def flower(loc, rot, sc, seed):
    rd = random.Random(seed); root = bpy.data.objects.new('fleur', None); COL.objects.link(root)
    for a_ in range(5):
        vs, fs = [], []; A, B = 14, 9; tw = rd.uniform(-.12, .12); cu = rd.uniform(.12, .32)
        for i in range(A):
            t_ = i/(A-1); w = .25*math.sin(math.pi*(t_*.92+.05))**.8*(.65+.5*t_)
            for j in range(B):
                s_ = -1+2*j/(B-1)
                vs.append((.03+.74*t_-.05*s_*s_*t_, w*s_, .30*t_-(cu+.3)*t_**2.4+.13*s_*s_*(1-.5*t_)+tw*s_*t_+.03*math.sin(7*t_+3*s_+seed)*t_*abs(s_)))
        for i in range(A-1):
            for j in range(B-1): fs.append((i*B+j, i*B+j+1, (i+1)*B+j+1, (i+1)*B+j))
        o = obj('petale', vs, fs, pet, True, sub=1); d = o.modifiers.new('e', 'SOLIDIFY'); d.thickness = .012; o.parent = root; o.rotation_euler = (0, 0, a_*2*math.pi/5+rd.uniform(-.1, .1))
    for a_ in range(16):
        q = a_*2.4; r_ = .05+.15*rd.random(); e_ = (r_*math.cos(q), r_*math.sin(q), .3+.1*rd.random())
        s_ = tube('etamine', [(0, 0, 0), (e_[0]*.4, e_[1]*.4, .15), (e_[0]*.8, e_[1]*.8, .25), e_], .007, sta, res=2); s_.parent = root
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=.02, location=e_); g = bpy.context.object; g.data.materials.append(tip); g.parent = root
    place(root, loc, rot, sc)
flower((2.05, .35, 1.35), (62, 8, -18), .92, 1); flower((2.75, -.55, .62), (48, 14, -10), .82, 2); flower((1.5, .9, .62), (66, -8, 10), .6, 5)

# --- bois
wood = noisy(mat('bois', '4A2816', .85), '22100A', '7A4A2A', 2.2, 12, 1, 5, (4, 4, .5), .3, .7, .08)
def branch(loc, rot, L, R, seed):
    vs, fs = [], []; A, B = 60, 90
    for i in range(B):
        z = (i/(B-1)-.5)*L; taper = 1-.35*i/B
        for j in range(A):
            q = j/A*2*math.pi; c_, s_ = math.cos(q), math.sin(q)
            r_ = R*taper*(1+.45*noise.noise((c_*1.2, s_*1.2+seed, z*.6))+.22*noise.ridged_multi_fractal((c_*3, s_*3+seed, z*.5), 1, 2, 4, 1, 2)*.6)
            vs.append((r_*c_+.2*math.sin(z*1.3+seed), r_*s_, z))
    for i in range(B-1):
        for j in range(A): fs.append((i*A+j, i*A+(j+1) % A, (i+1)*A+(j+1) % A, (i+1)*A+j))
    fs += [tuple(range(A)), tuple(range((B-1)*A, B*A))]; place(obj('bois', vs, fs, wood, True), loc, rot)
branch((3.0, 1.6, .75), (12, 66, 6), 4.6, .42, 3); branch((3.2, 2.3, .45), (0, 84, -8), 5, .4, 8)

# --- ambre
amb = mat('ambre', 'FFB347', .04, 0, Transmission_Weight=1, IOR=1.54)
n, l = amb.node_tree.nodes, amb.node_tree.links; va = n.new('ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value = lin('F59A22'); va.inputs['Density'].default_value = 1.5
l.new(va.outputs[0], n['Material Output'].inputs['Volume'])
def amber(loc, sc, seed):
    rd = random.Random(seed); bm = bmesh.new()
    for _ in range(26):
        d_ = Vector((rd.gauss(0, 1), rd.gauss(0, 1), rd.gauss(0, 1))).normalized(); bm.verts.new((d_.x, d_.y*.85, d_.z*.68))
    r_ = bmesh.ops.convex_hull(bm, input=bm.verts); me = bpy.data.meshes.new('ambre'); bm.to_mesh(me); bm.free(); me.materials.append(amb)
    o = bpy.data.objects.new('ambre', me); COL.objects.link(o); d = o.modifiers.new('b', 'BEVEL'); d.width = .07; d.segments = 3; me.shade_smooth()
    zmin = min(v_.co.z for v_ in me.vertices); place(o, (loc[0], loc[1], -zmin*sc+.003), (0, 0, seed*50), sc)
amber((2.2, -1.65), .46, 1); amber((1.62, -1.42), .22, 2); amber((2.85, -1.5), .27, 3); amber((2.0, -2.35), .15, 4); amber((1.15, -1.55), .13, 6)

# --- grains de poivre
pep = [noisy(mat('poivre%d' % i, c_, .6), c_, c2, 5, 6, .9, 12) for i, (c_, c2) in enumerate((('1E130E', '4A3428'), ('7A1408', 'A82A12'), ('8A6A48', 'B8966A')))]
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=.07); base = bpy.context.object; base.data.shade_smooth(); base.location = (0, 5, -3)
base.data.materials.append(pep[0])
pk = []
while len(pk) < 26:
    x_, y_ = random.uniform(-2.9, -.6), random.uniform(-2.6, -1.1)
    if math.hypot(x_+1.35, y_+1.75) < .55 or math.hypot(x_+2.75, y_+1.35) < .45 or (y_ > -1.45 and x_ > -2.4) or any(math.hypot(x_-a_, y_-b_) < .16 for a_, b_ in pk): continue
    pk.append((x_, y_)); o = dup(base, (x_, y_, .065), (random.random()*360,)*3, random.uniform(.55, .85)); o.data = base.data.copy(); o.data.materials[0] = random.choice([pep[0], pep[0], pep[1], pep[2]])

# --- bokeh
for i in range(16):
    m = bpy.data.materials.get('bk%d' % (i % 3))
    if not m: m = mat('bk%d' % (i % 3), '000000', 1, 0, Emission_Color=lin(('FFB04A', 'FF8A2A', 'FFD08A')[i % 3]), Emission_Strength=(1.6, 1.1, .9)[i % 3])
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=random.uniform(.03, .09), location=(random.choice((-1, 1))*random.uniform(1.3, 6), random.uniform(6.5, 7.6), random.uniform(1.8, 8.5))); bpy.context.object.data.materials.append(m)

# ---------- lumieres ----------
def area(loc, target, size, power, col, sy=None):
    L = bpy.data.lights.new('a', 'AREA'); L.energy = power; L.color = lin(col)[:3]; L.size = size
    if sy: L.shape = 'RECTANGLE'; L.size_y = sy
    o = bpy.data.objects.new('a', L); COL.objects.link(o); o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
area((-4.6, -3.2, 4.6), (0, 0, 2.4), 1.3, 330, 'FFDDB0', 5)
area((4.8, -2.0, 4.2), (0, 0, 2.4), .9, 230, 'FFDDB8', 5)
area((-1.2, -7.5, 8.5), (0, 0, 1.4), 2.6, 260, 'FFE6C8')
area((-3.5, 4.5, 6.5), (-.3, 0, 2.2), 2, 330, 'FFA860')
area((4.2, 3.6, 3.0), (2.0, -1.5, .4), 1.5, 260, 'FFB870').visible_glossy = False
area((0, 5, 1.2), (0, 8, 4), 2.5, 170, 'FFB070')
# cartes reflechissantes derriere la camera : donnent son eclat a l'or
def card(x0, x1, z0, z1, y, col, st):
    o = obj('carte', [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], mat('carte', '000000', 1, 0, Emission_Color=lin(col), Emission_Strength=st))
    o.visible_diffuse = False; o.visible_camera = False
card(-5, 1.2, -1, 9, -17, 'FFE2B8', .75); card(1.2, 5, -1, 9, -17, 'FFD09A', .22)
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True; S.world.node_tree.nodes['Background'].inputs[0].default_value = (.05, .022, .010, 1)

# ---------- camera ----------
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); COL.objects.link(co); S.camera = co
cam.lens = 70; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 36
co.location = (0, -13.9, 3.4); co.rotation_euler = (Vector((0, 0, 2.42))-co.location).to_track_quat('-Z', 'Y').to_euler()
cam.dof.use_dof = True; cam.dof.focus_distance = 13.25; cam.dof.aperture_fstop = .32

S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = SPP; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .015
S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'; S.cycles.max_bounces = 10; S.cycles.transmission_bounces = 10; S.cycles.sample_clamp_indirect = 6
S.render.resolution_x, S.render.resolution_y = W, H
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - High Contrast'; S.view_settings.exposure = .42
S.render.image_settings.file_format = 'PNG'; S.render.filepath = os.path.abspath(OUT)
bpy.ops.render.render(write_still=True)
