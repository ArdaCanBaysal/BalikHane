# Kayalık Koy doğal kaya kemeri: Blender'da pencere açmadan üretilir.
# Kullanım: blender -b --python kemer.py -- <cikti_dizini>
# Yerel eksen: X kemer boyunca (0 = kara ucu A, L = deniz ayağı B), Y yanal, Z yukarı (oyunda y). Yükseklikler oyunla aynı (0 = deniz).
import bpy, bmesh, math, random, sys
from mathutils import Vector, noise

out = sys.argv[sys.argv.index('--') + 1]
random.seed(7)
AX, AZ, BX, BZ = 50, -131, -44, -141  # iki uç da koyun iki yanındaki 14 m katına oturur (gövde altındaki katları içine alır)
L = math.hypot(BX - AX, BZ - AZ)

bpy.ops.wm.read_factory_settings(use_empty=True)

# 1) kaba gövde: kesit halkaları (köşeli elips) boyunca süpürülmüş kapalı tüp
N, K = 90, 24
verts, faces = [], []
def ring(t):
    bend = math.sin(math.pi * t)
    top = 14.05 + 9 * bend ** 1.5  # uçlar 14 m katıyla bir hizada (basamak kalmaz), orta kavisli yükselir
    o = 0 if t < 0.27 or t > 0.71 else math.sin(math.pi * (t - 0.27) / 0.44) ** 0.5  # açıklık yalnız koy ağzının suyu üstünde
    bot = -4 + o * (top - 8 + 4)  # ortada ~8.5 m kaya, altı ~11 m açık; uçlar dibe kadar dolu (boşluk kalmaz)
    w = 5.2 + 5.5 * (1 - bend) ** 2  # uçlar geniş, kata yayılır; orta ince (kemer gibi okunsun)
    return top, bot, w
for i in range(N + 1):
    t = i / N
    top, bot, w = ring(t)
    mid, hh = (top + bot) / 2, (top - bot) / 2
    for k in range(K):
        a = 2 * math.pi * k / K
        c, s = math.cos(a), math.sin(a)
        y = math.copysign(abs(c) ** 0.55, c) * w
        z = mid + math.copysign(abs(s) ** 0.7, s) * hh
        verts.append((t * L, y, z))
for i in range(N):
    for k in range(K):
        a, b = i * K + k, i * K + (k + 1) % K
        faces.append((a, b, b + K, a + K))
faces.append(tuple(range(K))[::-1]); faces.append(tuple(range(N * K, N * K + K)))
me = bpy.data.meshes.new('kemer'); me.from_pydata(verts, [], faces); me.update()
ob = bpy.data.objects.new('kaya_kemer', me); bpy.context.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')

# 2) kütle: voksel yeniden örgü (tek parça, yumuşak)
m = ob.modifiers.new('rm', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = 0.45
bpy.ops.object.modifier_apply(modifier='rm')

# 3) kaya: büyük gürültü + yatay kaya katmanları (bant bant içe/dışa), altı su çizgisinde oyuk
bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update()
band_off = {}
for v in bm.verts:
    p, n = v.co.copy(), v.normal.copy()
    big = noise.fractal(p * 0.07, 0.6, 2.0, 4) * 2.2
    small = noise.noise(p * 0.35) * 0.35
    band = math.floor((p.z + noise.noise(p * 0.05) * 1.2) / 1.9)
    if band not in band_off: band_off[band] = random.uniform(-0.7, 0.7)
    hn = Vector((n.x, n.y, 0))
    strata = band_off[band] * (1 - abs(n.z)) if hn.length > 0.2 else 0
    notch = -0.8 * max(0, 1 - abs(p.z - 0.3) / 1.5) * (1 - abs(n.z))  # dalga oyuğu
    up = 0.0 if n.z > 0.7 else 1.0  # sırt düz kalsın (çimen, ağaç)
    v.co = p + n * ((big + small) * up + strata + notch)
bm.to_mesh(ob.data); bm.free()

# 4) az poligonlu faset
m = ob.modifiers.new('dc', 'DECIMATE'); m.ratio = 0.06
bpy.ops.object.modifier_apply(modifier='dc')
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))  # ince üçgen kırıkları yumuşar, keskin kaya kenarları kalır

# 5) renk: yukarı bakan yüz çimen (kenarı toprak), yanlar katmanlı kaya, dipte ıslak koyu (konsept paleti)
grass = [(0.42, 0.52, 0.26), (0.37, 0.47, 0.24), (0.47, 0.55, 0.30)]
dirt = (0.55, 0.42, 0.29)
rock = [(0.61, 0.55, 0.49), (0.57, 0.50, 0.43), (0.64, 0.58, 0.50), (0.55, 0.47, 0.39), (0.60, 0.54, 0.47)]  # konsept #9b8c7e çevresi, kahve ağırlığı az
wet = (0.30, 0.28, 0.25)
def lin(c): return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
col = ob.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
for p in ob.data.polygons:
    z, nz = p.center.z, p.normal.z
    tx = max(0.0, min(1.0, p.center.x / L)); topz = ring(tx)[0]
    if nz > 0.55 and z > topz - 1.8: c = grass[0]  # çimen yalnız sırtta (yan çıkıntılarda yeşil leke yok)
    elif nz > 0.3 and z > topz - 2.6: c = dirt
    else:
        # kaya: yüksekliğe göre yumuşak geçişli katman tonu (yüz başına rastgele renk yok: mozaik görünmez)
        u = 0.5 + 0.5 * math.sin(z * 0.75 + noise.noise(p.center * 0.03) * 2.0)
        c = tuple(a * (1 - u) + b * u for a, b in zip((0.63, 0.57, 0.50), (0.52, 0.46, 0.40)))
        if z < 1.2: c = tuple(a * 0.55 + b * 0.45 for a, b in zip(c, wet))
    lc = lin(c) + (1.0,)
    for li in p.loop_indices: col.data[li].color = lc
mat = bpy.data.materials.new('kaya_kemer'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = 0.92
ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'; nt.links.new(ca.outputs['Color'], bsdf.inputs['Base Color'])
ob.data.materials.append(mat)
print('faces', len(ob.data.polygons))

# 6) sırt noktaları (ağaç yerleri): yerel (x, y, z) listesi oyuna json
import json
tops = []
for p in ob.data.polygons:
    if p.normal.z > 0.8 and p.center.z > 13 and 0.04 * L < p.center.x < 0.96 * L: tops.append([round(p.center.x, 2), round(p.center.y, 2), round(p.center.z, 2)])
random.shuffle(tops)
json.dump({'A': [AX, AZ], 'B': [BX, BZ], 'tops': tops[:90]}, open(out + '/kaya_kemer_sirt.json', 'w'))

bpy.ops.export_scene.gltf(filepath=out + '/kaya_kemer.glb', export_format='GLB', use_selection=True, export_vertex_color='ACTIVE', export_apply=True)

# 7) önizleme: deniz düzlemi + güneş, Cycles CPU
bpy.ops.mesh.primitive_plane_add(size=400, location=(L / 2, 0, 0))
sea = bpy.context.object; sm = bpy.data.materials.new('sea'); sm.use_nodes = True
sm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.10, 0.27, 0.36, 1); sm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.3
sea.data.materials.append(sm)
bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), math.radians(10), math.radians(-40))); bpy.context.object.data.energy = 4
w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.70, 0.85, 1)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 960, 540
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
for name, loc, tgt in [('yan', (L / 2 + 10, -110, 18), (L / 2, 0, 7)), ('uc', (L + 50, -60, 30), (L / 2, 0, 6))]:
    cam.location = loc; d = Vector(tgt) - Vector(loc); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = out + '/onizleme_' + name + '.png'; bpy.ops.render.render(write_still=True)
