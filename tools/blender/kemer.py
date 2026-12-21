# Kayalık Koy kemeri, oyunun kendi stilize kaya modeliyle kaplanır (kaya_orta.glb: dokulu, el boyaması).
# Gövde (çekirdek) kemer.py ile aynı biçim; yüzeyi oyunun kayalarıyla örtülür, üstte çimen.
# blender -b --python kemer.py -- <cikti_dizini> <kaya_orta.glb>
import bpy, bmesh, math, random, sys, json
from mathutils import Vector, Matrix, noise

argv = sys.argv[sys.argv.index('--') + 1:]
out, rockf = argv[0], argv[1]
random.seed(11)
AX, AZ, BX, BZ = 50, -131, -44, -141
L = math.hypot(BX - AX, BZ - AZ)
bpy.ops.wm.read_factory_settings(use_empty=True)

def ring(t):
    bend = math.sin(math.pi * t)
    top = 14.05 + 9 * bend ** 1.5
    o = 0 if t < 0.21 or t > 0.77 else math.sin(math.pi * (t - 0.21) / 0.56) ** 0.45
    bot = -4 + o * (top - 6.5 + 4)
    w = 5.2 + 5.5 * (1 - bend) ** 2
    return top, bot, w

# 1) çekirdek
N, K = 90, 24
verts, faces = [], []
for i in range(N + 1):
    t = i / N; top, bot, w = ring(t); mid, hh = (top + bot) / 2, (top - bot) / 2
    for k in range(K):
        a = 2 * math.pi * k / K; c, s = math.cos(a), math.sin(a)
        verts.append((t * L, math.copysign(abs(c) ** 0.55, c) * w, mid + math.copysign(abs(s) ** 0.7, s) * hh))
for i in range(N):
    for k in range(K):
        a, b = i * K + k, i * K + (k + 1) % K; faces.append((a, b, b + K, a + K))
faces.append(tuple(range(K))[::-1]); faces.append(tuple(range(N * K, N * K + K)))
me = bpy.data.meshes.new('cekirdek'); me.from_pydata(verts, [], faces); me.update()
core = bpy.data.objects.new('kaya_kemer', me); bpy.context.collection.objects.link(core)
bpy.context.view_layer.objects.active = core; core.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
m = core.modifiers.new('rm', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = 0.6; bpy.ops.object.modifier_apply(modifier='rm')
m = core.modifiers.new('dc', 'DECIMATE'); m.ratio = 0.08; bpy.ops.object.modifier_apply(modifier='dc')
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))

def lin(c): return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)
col = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
grass, gap = lin((0.40, 0.55, 0.24)), lin((0.66, 0.60, 0.50))
for p in me.polygons:
    topz = ring(max(0, min(1, p.center.x / L)))[0]
    c = grass if (p.normal.z > 0.5 and p.center.z > topz - 1.5) else gap
    for li in p.loop_indices: col.data[li].color = c
cm = bpy.data.materials.new('kemer_govde'); cm.use_nodes = True
b = cm.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.95
vc = cm.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; cm.node_tree.links.new(vc.outputs['Color'], b.inputs['Base Color'])
me.materials.append(cm)

# 2) kaya kaynağı: oyunun kaya_orta modeli, sadeleştirilmiş (doku detayı taşır)
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=rockf)
imp = [o for o in bpy.data.objects if o not in before]
rm = [o for o in imp if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in rm: o.select_set(True)
bpy.context.view_layer.objects.active = rm[0]
if len(rm) > 1: bpy.ops.object.join()
src = bpy.context.view_layer.objects.active
src.parent = None; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in imp:
    if o != src: bpy.data.objects.remove(o)
d = src.modifiers.new('dc', 'DECIMATE'); d.ratio = 0.24
bpy.context.view_layer.objects.active = src; bpy.ops.object.modifier_apply(modifier='dc')
bb = [Vector(c) for c in src.bound_box]; cmin = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb))); cmax = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
ctr = (cmin + cmax) / 2; ctr.z = cmin.z
for v in src.data.vertices: v.co -= ctr  # taban merkezi orijinde: +Z dışa bakar
print('kaya yüz', len(src.data.polygons))

# 3) kaya levhaları: yatay katmanlar (İMBAT kemeri gibi), aynı mesh paylaşılır -> glTF GPU instancing
bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
pts = []
for f in bm.faces:
    c, n = f.calc_center_median(), f.normal.copy()
    topz = ring(max(0, min(1, c.x / L)))[0]
    if c.z < -2.0 or n.z < -0.3 or c.z > topz - 1.6: continue
    k = f.calc_area() / 1.5
    while k > 0:
        if random.random() < k: pts.append((c.copy(), n))
        k -= 1
bm.free()
random.shuffle(pts)
keep = []
for c, n in pts:
    if all(((c.x - q.x) / 5.8) ** 2 + ((c.z - q.z) / 2.3) ** 2 + ((c.y - q.y) / 3.2) ** 2 > 1 for q, _ in keep): keep.append((c, n))
print('kaya sayısı', len(keep))
src.name = 'kemer_kaya'
objs = []
for c, n in keep:
    o = bpy.data.objects.new('kemer_kaya', src.data); bpy.context.collection.objects.link(o)
    tx = Vector((1, 0, 0)) - n * n.x
    if tx.length < 0.2: tx = Vector((0, 1, 0)) - n * n.y
    tx.normalize(); ty = n.cross(tx)
    R = Matrix((tx, ty, n)).transposed().to_4x4() @ Matrix.Rotation(random.uniform(-0.12, 0.12), 4, 'Z')
    # levha boyu bulunduğu yere sığmalı: uzunluğu boyunca açıklığın üst kenarına ve sırttaki çimene taşmasın
    S = None
    for sx in (random.uniform(8.0, 10.0), random.uniform(4.5, 5.5), 3.2, 2.0):
        rb = max(ring(max(0, min(1, (c.x + f * sx) / L)))[1] for f in (-1, -0.6, -0.3, 0, 0.3, 0.6, 1))
        tz = min(ring(max(0, min(1, (c.x + f * sx) / L)))[0] for f in (-1, 0, 1))
        hy = min(c.z - rb - 0.3 if rb > -3.5 else 9.0, tz - c.z - 0.7)
        if hy >= (0.8 if sx < 2.5 else 1.1):
            S = Matrix.Diagonal((sx, min(random.uniform(2.6, 3.2), hy), random.uniform(2.0, 2.8) * min(1.0, hy / 2.0), 1)); break
    if S is None: bpy.data.objects.remove(o); continue
    o.matrix_world = Matrix.Translation(c - n * 0.45) @ R @ S
    objs.append(o)
bpy.data.objects.remove(src)
print('kaya toplam yüz', len(objs) * len(objs[0].data.polygons), 'gövde yüz', len(me.polygons))

# 4) ağaç yerleri (sırt) ve dışa aktarma
tops = []
for p in me.polygons:
    if p.normal.z > 0.8 and p.center.z > ring(max(0, min(1, p.center.x / L)))[0] - 1 and 0.04 * L < p.center.x < 0.96 * L:
        tops.append([round(p.center.x, 2), round(p.center.y, 2), round(p.center.z, 2)])
random.shuffle(tops)
json.dump({'A': [AX, AZ], 'B': [BX, BZ], 'tops': tops[:90]}, open(out + '/kaya_kemer_sirt.json', 'w'))
bpy.ops.object.select_all(action='DESELECT'); core.select_set(True)
for o in objs: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out + '/kaya_kemer.glb', export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_apply=True, export_gpu_instances=True)

# 5) önizleme
bpy.ops.mesh.primitive_plane_add(size=400, location=(L / 2, 0, 0)); sea = bpy.context.object
sm = bpy.data.materials.new('sea'); sm.use_nodes = True; sm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.10, 0.27, 0.36, 1); sea.data.materials.append(sm)
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), math.radians(10), math.radians(-40))); bpy.context.object.data.energy = 4
w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.70, 0.85, 1)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.render.resolution_x, sc.render.resolution_y = 960, 540
sc.render.image_settings.file_format = 'PNG'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
for name, loc, tgt in [('yan', (L / 2 + 10, -110, 18), (L / 2, 0, 7)), ('yakin', (L / 2 - 22, -42, 5), (L / 2, 0, 11))]:
    cam.location = loc; dv = Vector(tgt) - Vector(loc); cam.rotation_euler = dv.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = out + '/onizleme2_' + name + '.png'; bpy.ops.render.render(write_still=True)
print('BITTI')
