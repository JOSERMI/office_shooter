"""Logo de dicsys.ai en volumen, partido en fragmentos para la explosión.

Cada fragmento es un nodo con el pivote en su centro. Armado, se lee entero.
"""
import re
from cuerpo import *

ANCHO = 25.
rng = np.random.default_rng(39)


def shatter(bm, pieces, seed):
    """Corta con planos al azar y tapa cada corte."""
    r = np.random.default_rng(seed)
    parts = [bm]
    while len(parts) < pieces:
        parts.sort(key=lambda b: -sum(f.calc_area() for f in b.faces))
        whole = parts.pop(0)
        pts = np.array([v.co[:] for v in whole.verts])
        lo, hi = pts.min(0), pts.max(0)
        center = lo + (hi - lo) * r.uniform(.36, .64, 3)
        normal = r.normal(0, 1, 3) * np.array([1, .22, 1]) * (hi - lo + .2)
        halves = []
        for sign in (1, -1):
            half = whole.copy()
            geom = half.verts[:] + half.edges[:] + half.faces[:]
            made = bmesh.ops.bisect_plane(half, geom=geom, dist=1e-4, plane_co=center, plane_no=unit(normal) * sign, clear_outer=True)
            rim = [g for g in made['geom_cut'] if isinstance(g, bmesh.types.BMEdge) and g.is_valid]
            if rim:
                bmesh.ops.triangle_fill(half, edges=rim, use_beauty=True)
            if len(half.faces) > 3:
                halves.append(half)
        if len(halves) < 2:
            parts.append(whole)
            break
        parts += halves
    return parts


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import addon_utils
    addon_utils.enable('io_curve_svg')
    bpy.ops.import_curve.svg(filepath=str(source / 'logo-dicsys-ai.svg'))
    curves = [o for o in bpy.context.scene.objects if o.type == 'CURVE']
    box = np.array([o.matrix_world @ Vector(c) for o in curves for c in o.bound_box])
    lo, hi = box.min(0), box.max(0)
    k = ANCHO / (hi[0] - lo[0])
    mid = (lo + hi) / 2
    print('logo', len(curves), 'trazos', hi - lo)
    colors = {}
    # Los degradés del «.ai» se resuelven con su color dominante.
    violet = (.42, .26, .78)
    text = (source / 'logo-dicsys-ai.svg').read_text(encoding='utf8')
    styles = dict(re.findall(r'\.(st\d+)\{fill:#([0-9A-F]{6})', text))
    order = [styles.get(name) for name in re.findall(r'<path class="(st\d+)"', text)]
    assert len(order) == len(curves), (len(order), len(curves))
    out = []
    for n, ob in enumerate(curves):
        ob.data.dimensions = '2D'
        ob.data.fill_mode = 'BOTH'
        ob.data.resolution_u = 5
        tone = tuple(linear(int(order[n], 16))) if order[n] else tuple(linear(srgb(violet)))
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
        bmesh.ops.transform(bm, matrix=ob.matrix_world, verts=bm.verts)
        for v in bm.verts:
            x, y = (v.co.x - mid[0]) * k, (v.co.y - mid[1]) * k
            v.co = (x, 0, y)
        wide = np.array([v.co[:] for v in bm.verts])
        size = wide.max(0) - wide.min(0)
        # El isotipo va un poco más atrás que las letras.
        depth = .55 if wide[:, 0].mean() > -6 else .42
        made = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
        for v in (g for g in made['geom'] if isinstance(g, bmesh.types.BMVert)):
            v.co.y -= depth
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        area = size[0] * size[2]
        out += [(p, tone, 'letra') for p in shatter(bm, int(np.clip(area / 1.3, 3, 11)), 50 + n)]
    # Panel luminoso de respaldo, con los cantos inclinados.
    w, h = ANCHO / 2 + 1.5, (hi[1] - lo[1]) * k / 2 + 1.1
    bm = bmesh.new()
    front = [bm.verts.new((x, .02, z)) for x, z in ((-w, -h), (w - 1.1, -h), (w, h), (-w + 1.1, h))]
    back = [bm.verts.new((v.co.x, .42, v.co.z)) for v in front]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((front[j], front[i], back[i], back[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    out += [(p, (.9, .93, .97), 'panel') for p in shatter(bm, 54, 7)]
    for i, (bm, tone, kind) in enumerate(out):
        pts = np.array([v.co[:] for v in bm.verts])
        center = (pts.max(0) + pts.min(0)) / 2
        for v in bm.verts:
            v.co -= Vector(center)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f'{kind}{i}')
        bm.to_mesh(me)
        bm.free()
        key = tuple(round(c, 3) for c in tone) + (kind,)
        if key not in colors:
            m = bpy.data.materials.new(kind + '-' + str(len(colors)))
            m.use_nodes = True
            shader = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
            shader.inputs['Base Color'].default_value = (*tone, 1)
            colors[key] = m
        me.materials.append(colors[key])
        ob = bpy.data.objects.new(f'{kind}{i}', me)
        ob.location = center
        bpy.context.collection.objects.link(ob)
    for ob in curves:
        bpy.data.objects.remove(ob)
    path = root / 'assets/cine/logo.glb'
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_yup=True, export_animations=False, export_texcoords=False)
    print(len(out), 'fragmentos', {k: tuple(round(c, 2) for c in k[:3]) for k in colors}, round(path.stat().st_size / 1024), 'KB')


main()
