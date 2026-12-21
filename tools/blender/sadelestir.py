# GLB sadeleştirici: Blender Decimate (collapse) ile üçgen hedefine indir, dokuyu koru, Draco ile dışa aktar; öncesi/sonrası önizleme.
# blender -b --python sadelestir.py -- <girdi.glb> <cikti.glb> <hedef_ucgen> [onizleme.png]
import bpy, sys, math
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
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5 * max(o.dimensions)); bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new('dc', 'DECIMATE'); m.decimate_type = 'COLLAPSE'; m.ratio = ratio; m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='dc')
after = sum(len(o.data.polygons) for o in meshes)
print('UCGEN', tot, '->', after)
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', use_selection=True, export_draco_mesh_compression_enable=True,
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
