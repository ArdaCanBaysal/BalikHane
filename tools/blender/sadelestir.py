# GLB sadeleştirici: Blender Decimate (collapse) ile üçgen hedefine indir, dokuyu koru, Draco ile dışa aktar; öncesi/sonrası önizleme.
# blender -b --python sadelestir.py -- <girdi.glb> <cikti.glb> <hedef_ucgen> [onizleme.png]
# Ortam: BUYUT=1.05 (sadeleştirme yaprak kütlesini küçülttüyse ağı kendi tabanı/merkezi etrafında büyüt), SIKISTIRMA=0 (Draco'suz yaz; imajda Draco kitaplığı yok: girdi/çıktı gltf-transform copy/draco ile çevrilir).
# KART=<üçgen eşiği>: bu eşikten küçük ayrık adalar (yaprak kartları) seyreltilip büyütülür (_3 için; KART=12).
# Seviyeler: _1 ve _2 eskiden elle; _3 (>90 m) = ağaç ~250, çalı ~90, diğerleri ~80 üçgen.
import bpy, sys, math, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
src, dst, target = a[0], a[1], int(a[2]); prev = a[3] if len(a) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
def load(f):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f)
    return [o for o in bpy.data.objects if o not in before]
objs = load(src)
meshes = [o for o in objs if o.type == 'MESH' and not any(m.type == 'ARMATURE' for m in o.modifiers)]
tot = sum(len(o.data.polygons) for o in meshes)  # glTF içe aktarma üçgenleri korur
ratio = min(1.0, target / max(1, tot))
for o in meshes:
    if ratio >= 0.98: break
    bpy.context.view_layer.objects.active = o
    import bmesh  # UV dikişlerinde ayrık köşeleri birleştir: yoksa sadeleştirme dikişlerde yarık açar (UV'ler döngü başına korunur)
    bm = bmesh.new(); bm.from_mesh(o.data); (not os.environ.get('KART')) and bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5 * max(o.dimensions)); bm.to_mesh(o.data); bm.free()
    if os.environ.get('KART'):  # çok uzak seviye: yaprak kartları (küçük ayrık adalar) decimate ile azalmaz; seyrek seçip alan korunacak kadar büyüt
        cth = int(os.environ['KART']); bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
        isl = []; seen = set()
        for f in bm.faces:
            if f.index in seen: continue
            st = [f]; seen.add(f.index); fs = []
            while st:
                q = st.pop(); fs.append(q)
                for v in q.verts:  # köşe komşuluğu, kaynatmadan önce: UV adaları (yaprak kartları) ayrık kalır
                    for b in v.link_faces:
                        if b.index not in seen: seen.add(b.index); st.append(b)
            isl.append(fs)
        cards = [i for i in isl if len(i) <= cth]; big = [i for i in isl if len(i) > cth]
        nb = sum(len(i) for i in big); tc = sum(len(i) for i in cards) / max(1, len(cards))
        k = min(len(cards), int(max(0, target - min(nb, target * 0.55)) / max(1, tc)))
        cen = [sum((v.co for f in i for v in f.verts), Vector()) / sum(len(f.verts) for f in i) for i in cards]
        area = [sum(f.calc_area() for f in i) for i in cards]
        pick = [0] if k else []; dmin = [(c - cen[0]).length for c in cen] if k else []
        while len(pick) < k:  # en uzak nokta örneklemesi: kartlar tacın her yerine yayılır
            j = max(range(len(cen)), key=lambda x: dmin[x]); pick.append(j); dmin = [min(d, (c - cen[j]).length) for d, c in zip(dmin, cen)]
        sc = min(4.0, (sum(area) / max(1e-9, sum(area[j] for j in pick))) ** 0.5) if pick else 1
        print('KART', len(cards), len(big), nb, k, sc)
        keep = {f.index for j in pick for f in cards[j]}; bigi = {f.index for i in big for f in i}
        for j in pick:
            for v in {v for f in cards[j] for v in f.verts}: v.co = cen[j] + (v.co - cen[j]) * sc
        kart = bm.copy(); kart.faces.ensure_lookup_table()
        bmesh.ops.delete(kart, geom=[f for f in kart.faces if f.index not in keep], context='FACES')
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in bigi], context='FACES')
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5 * max(o.dimensions)); km = bpy.data.meshes.new('kart'); kart.to_mesh(km); kart.free(); bm.to_mesh(o.data); bm.free()
        if len(o.data.polygons):
            m = o.modifiers.new('dc', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.use_collapse_triangulate = True
            m.ratio = min(1.0, max(0.02, (target - len(km.polygons)) / len(o.data.polygons))); bpy.ops.object.modifier_apply(modifier='dc')
        bm = bmesh.new(); bm.from_mesh(o.data); bm.from_mesh(km); bm.to_mesh(o.data); bm.free()
        continue
    m = o.modifiers.new('dc', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = ratio; m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='dc')
    for _ in range(6):  # UV dikişleri tek geçişi sınırlar: hedefin üstünde kalırsa tekrar
        n = len(o.data.polygons)
        if n <= target * 1.1: break
        m = o.modifiers.new('dc', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = target / n; m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='dc')
        if len(o.data.polygons) > n * 0.97: break
    k = float(os.environ.get('BUYUT', '1'))
    if k != 1:  # silüet hacmi: köşeleri x/y'de merkezden, y(yukarı)'de tabandan büyüt (glTF Y-yukarı, Blender Z-yukarı)
        v = o.data.vertices; n = max(1, len(v)); cx = sum(p.co.x for p in v) / n; cy = sum(p.co.y for p in v) / n; z0 = min(p.co.z for p in v)
        for p in v: p.co.x = cx + (p.co.x - cx) * k; p.co.y = cy + (p.co.y - cy) * k; p.co.z = z0 + (p.co.z - z0) * k
after = sum(len(o.data.polygons) for o in meshes)
print('UCGEN', tot, '->', after)
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=True, export_draco_mesh_compression_enable=os.environ.get('SIKISTIRMA') != '0',
                          export_draco_mesh_compression_level=6, export_image_format='WEBP', export_apply=True, **({'export_materials': 'NONE'} if len(a) > 4 and a[4] == 'dokusuz' else {}))
if prev:
    # yan yana: solda özgün, sağda sadeleştirilmiş
    for o in objs: o.location.x += 0  # sağdaki
    left = load(src)
    bb = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    w = max(v.x for v in bb) - min(v.x for v in bb); h = max(v.z for v in bb) - min(v.z for v in bb)
    for o in left:
        if o.parent is None: o.location.x -= w * 1.15
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), 0, math.radians(30))); bpy.context.object.data.energy = 4
    wd = bpy.data.worlds.new('w'); bpy.context.scene.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.72, 0.85, 1)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.device = 'CPU'; sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.render.image_settings.file_format = 'PNG'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cx = -w * 0.575; d = max(w * 2.3, h) * 1.25
    cam.location = (cx, -d, h * 0.6); dv = Vector((cx, 0, h * 0.45)) - cam.location; cam.rotation_euler = dv.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = prev; bpy.ops.render.render(write_still=True)
