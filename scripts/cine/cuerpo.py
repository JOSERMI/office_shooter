"""Cuerpos de la intro. Malla, formas y esqueleto CC0 de MakeHuman / MPFB.

Todo se calcula en metros con Y hacia arriba y el frente en +Z, como en glTF.
Se convierte al eje de Blender recién al crear cada objeto.
"""
import json
import pathlib
import sys

root = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / '.tmp/blender'))
import bpy
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

source = root / 'assets/original/cine'
rng = np.random.default_rng(711)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bell(x):
    return np.exp(-np.asarray(x, float) ** 2)


def to_blender(p):
    p = np.asarray(p, float)
    return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)


def srgb(hex_or_rgb):
    if isinstance(hex_or_rgb, int):
        c = np.array([hex_or_rgb >> 16 & 255, hex_or_rgb >> 8 & 255, hex_or_rgb & 255]) / 255
    else:
        c = np.asarray(hex_or_rgb, float)
    return c


def linear(c):
    c = srgb(c)
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


class Base:
    """base.obj con los grupos auxiliares: medias, pollera, dientes y ojos."""

    def __init__(self):
        verts, uvs, self.faces, self.face_uv, self.group = [], [], [], [], []
        name = ''
        for line in open(source / 'base.obj'):
            if line.startswith('v '):
                verts.append([float(x) for x in line.split()[1:4]])
            elif line.startswith('vt '):
                uvs.append([float(x) for x in line.split()[1:3]])
            elif line.startswith('g '):
                name = line[2:].strip()
            elif line.startswith('f '):
                pairs = [c.split('/') for c in line.split()[1:]]
                self.faces.append([int(p[0]) - 1 for p in pairs])
                self.face_uv.append([int(p[1]) - 1 for p in pairs])
                self.group.append(name)
        self.verts = np.array(verts) / 10
        self.uv = np.array(uvs)
        self.group = np.array(self.group)
        self.joints = {}
        for face, g in zip(self.faces, self.group):
            if g.startswith('joint-'):
                self.joints.setdefault(g, set()).update(face)
        self.rig = json.loads((source / 'rig.game_engine.json').read_text())
        self.rig = self.rig.get('bones', self.rig)
        self.weights = json.loads((source / 'weights.game_engine.json').read_text())['weights']
        self.shapes = {}

    def shape(self, name):
        if name not in self.shapes:
            ids, delta = [], []
            for line in open(source / 'formas' / (name + '.target')):
                part = line.split()
                if len(part) == 4 and part[0].isdigit():
                    ids.append(int(part[0]))
                    delta.append([float(x) for x in part[1:]])
            self.shapes[name] = np.array(ids, int), np.array(delta).reshape(-1, 3) / 10
        return self.shapes[name]

    def mix(self, recipe):
        out = np.zeros_like(self.verts)
        for name, k in recipe.items():
            ids, delta = self.shape(name)
            out[ids] += delta * k
        return out


def body_y(body, face):
    return body.v[face][:, 1].mean()


class Body:
    def __init__(self, base, name, recipe, height=None):
        self.base, self.name = base, name
        v = base.verts + base.mix(recipe)
        feet = v[:13380, 1].min()
        v[:, 1] -= feet
        self.scale = 1 if height is None else height / v[:13380, 1].max()
        self.v = v * self.scale
        self.objects = []
        self.materials = {}
        self.bones = self.skeleton()
        self.eyes = []
        for side in 'lr':
            ids = sorted({i for f, g in zip(base.faces, base.group) if g == f'helper-{side}-eye' for i in f})
            pts = self.v[ids]
            center = (pts.max(0) + pts.min(0)) / 2
            self.eyes.append((center, (pts.max(0) - pts.min(0)).max() / 2))
            self.bones['eye_' + side] = 'head', center, center + np.array([0, 0, .03])
        self.eye = (self.eyes[0][0] + self.eyes[1][0]) / 2
        head = self.v[:13380]
        self.top = head[:, 1].max()
        self.make_mesh()

    def joint(self, name):
        return self.v[sorted(self.base.joints[name])].mean(0)

    def skeleton(self):
        out = {}
        for name, bone in self.base.rig.items():
            ends = []
            for end in ('head', 'tail'):
                spec = bone[end]
                if spec['strategy'] == 'CUBE':
                    ends.append(self.joint(spec['cube_name']))
                elif spec['strategy'] == 'MEAN':
                    ends.append(self.v[spec['vertex_indices']].mean(0))
                elif spec['strategy'] == 'VERTEX':
                    ends.append(self.v[spec['vertex_index']])
                else:
                    raise ValueError(spec['strategy'])
            out[name] = (bone['parent'], ends[0], ends[1])
        return out

    def make_mesh(self):
        """La malla completa con pesos y UV. Cada prenda sale de una copia."""
        me = bpy.data.meshes.new(self.name + '-base')
        me.from_pydata(to_blender(self.v).tolist(), [], self.base.faces)
        layer = me.uv_layers.new(name='UV')
        coords = np.array([self.base.uv[i] for f in self.base.face_uv for i in f])
        layer.data.foreach_set('uv', coords.ravel().astype(np.float32))
        index = me.attributes.new('origen', 'INT', 'POINT')
        index.data.foreach_set('value', np.arange(len(self.v), dtype=np.int32))
        ob = bpy.data.objects.new(self.name + '-base', me)
        self.groups = [g for g in self.bones]
        for g in self.groups:
            vg = ob.vertex_groups.new(name=g)
            for i, w in self.base.weights.get(g, []):
                if w > .004:
                    vg.add([int(i)], w, 'REPLACE')
        me.update()
        self.mesh, self.source = me, ob
        body = [f for f, g in zip(self.base.faces, self.base.group) if g == 'body']
        self.bvh = BVHTree.FromPolygons([Vector(p) for p in self.v[:13380]], body)

    def material(self, name, color=0xffffff, rough=.7, metal=0, image=None, double=False, vertex=False):
        if name in self.materials:
            return self.materials[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nodes, links = m.node_tree.nodes, m.node_tree.links
        shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        shader.inputs['Base Color'].default_value = (*linear(color), 1)
        shader.inputs['Roughness'].default_value = rough
        shader.inputs['Metallic'].default_value = metal
        if image:
            tex = nodes.new('ShaderNodeTexImage')
            tex.image = image
            links.new(tex.outputs['Color'], shader.inputs['Base Color'])
        elif vertex:
            tint = nodes.new('ShaderNodeVertexColor')
            tint.layer_name = 'Color'
            links.new(tint.outputs['Color'], shader.inputs['Base Color'])
        m.use_backface_culling = not double
        self.materials[name] = m
        return m

    def finish(self, bm, name, materials, shading=True):
        me = bpy.data.meshes.new(self.name + '-' + name)
        bm.to_mesh(me)
        bm.free()
        for m in materials:
            me.materials.append(m)
        me.polygons.foreach_set('use_smooth', [shading] * len(me.polygons))
        ob = bpy.data.objects.new(self.name + '-' + name, me)
        for g in self.groups:
            ob.vertex_groups.new(name=g)
        self.objects.append(ob)
        return ob

    def cut(self, pick, offset=0., planes=(), hem=.004, relax=0):
        """Copia caras de la base, las separa del cuerpo y recorta los bordes."""
        bm = bmesh.new()
        bm.from_mesh(self.mesh)
        bm.faces.ensure_lookup_table()
        chosen = [pick(i) for i in range(len(bm.faces))]
        bmesh.ops.delete(bm, geom=[f for f, k in zip(bm.faces, chosen) if not k], context='FACES')
        for _ in range(relax):
            bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.normal_update()
        moves = []
        for vert in bm.verts:
            p = np.array([vert.co.x, vert.co.z, -vert.co.y])
            n = np.array([vert.normal.x, vert.normal.z, -vert.normal.y])
            if callable(offset):
                moves.append(offset(p, n))
            else:
                moves.append(p + n * offset)
        for vert, p in zip(bm.verts, moves):
            vert.co = to_blender(p)
        for point, normal in planes:
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=to_blender(point),
                                   plane_no=to_blender(normal), clear_outer=True)
        if hem:
            self.thicken(bm, hem)
        bm.normal_update()
        return bm

    @staticmethod
    def thicken(bm, depth):
        """Dobla los bordes hacia adentro para que la tela tenga espesor."""
        bm.normal_update()
        normals = {v: v.normal.copy() for v in bm.verts}
        border = [e for e in bm.edges if e.is_boundary]
        for step in (.35, 1):
            made = bmesh.ops.extrude_edge_only(bm, edges=border)
            fresh = [g for g in made['geom'] if isinstance(g, bmesh.types.BMVert)]
            for v in fresh:
                old = next((e.other_vert(v) for e in v.link_edges if e.other_vert(v) in normals), None)
                if old is not None:
                    normals[v] = normals[old]
                    v.co -= normals[old] * depth * step
            border = [g for g in made['geom'] if isinstance(g, bmesh.types.BMEdge) and g.is_boundary]

    def surface(self, bm):
        """Malla de apoyo para proyectar solapas, corbatas y bolsillos."""
        bm.verts.index_update()
        pts = [Vector((v.co.x, v.co.z, -v.co.y)) for v in bm.verts]
        return BVHTree.FromPolygons(pts, [[v.index for v in f.verts] for f in bm.faces])

    def weights_at(self, p, allowed=None):
        """Pesos del punto más cercano del cuerpo, para piezas agregadas."""
        if not hasattr(self, 'lookup'):
            table = [{} for _ in range(len(self.v))]
            for g, rows in self.base.weights.items():
                if g in self.bones:
                    for i, w in rows:
                        if w > .004:
                            table[int(i)][g] = w
            self.lookup = table
            self.tree = self.v[:13380]
        d = ((self.tree - np.asarray(p)) ** 2).sum(1)
        out = {}
        for i in np.argsort(d)[:4]:
            for g, w in self.lookup[i].items():
                if allowed is None or g in allowed:
                    out[g] = out.get(g, 0) + w / (1e-4 + d[i] ** .5)
        total = sum(out.values()) or 1
        return {g: w / total for g, w in out.items()}

    def add(self, name, pts, faces, material, weights=None, colors=None, smooth_shading=True, uvs=None):
        """Pieza modelada a mano. weights: hueso fijo, función o None (cercano)."""
        me = bpy.data.meshes.new(self.name + '-' + name)
        me.from_pydata(to_blender(pts).tolist(), [], [list(map(int, f)) for f in faces])
        me.materials.append(material)
        me.polygons.foreach_set('use_smooth', [smooth_shading] * len(me.polygons))
        if colors is not None:
            layer = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
            data = np.ones((len(pts), 4), np.float32)
            data[:, :3] = colors
            layer.data.foreach_set('color', data.ravel())
        if uvs is not None:
            layer = me.uv_layers.new(name='UV')
            layer.data.foreach_set('uv', np.array([uvs[i] for f in faces for i in f], np.float32).ravel())
        ob = bpy.data.objects.new(self.name + '-' + name, me)
        table = {}
        for g in self.groups:
            table[g] = ob.vertex_groups.new(name=g)
        for i, p in enumerate(np.asarray(pts)):
            w = {weights: 1} if isinstance(weights, str) else weights(p) if weights else self.weights_at(p)
            for g, k in w.items():
                if k > .003:
                    table[g].add([i], float(k), 'REPLACE')
        self.objects.append(ob)
        return ob

    def cover(self, clothes, reach=.05):
        """Caras del cuerpo que quedan ocultas bajo la ropa, con un margen."""
        hidden = np.zeros(13380, bool)
        normal = np.zeros((13380, 3))
        body = [f for f, g in zip(self.base.faces, self.base.group) if g == 'body']
        for f in body:
            a, b, c = self.v[f[0]], self.v[f[1]], self.v[f[2]]
            n = np.cross(b - a, c - a)
            for i in f:
                normal[i] += n
        normal = unit(normal)
        for tree in clothes:
            for i in range(13380):
                if not hidden[i]:
                    hit = tree.ray_cast(Vector(self.v[i] - normal[i] * .004), Vector(normal[i]), reach)
                    hidden[i] = hit[0] is not None
        # Un anillo de margen evita ver huecos cuando se flexiona una articulación.
        for _ in range(2):
            edge = hidden.copy()
            for f in body:
                if not all(hidden[i] for i in f):
                    for i in f:
                        edge[i] = False
            hidden = edge
        return hidden

    def skin(self, texture, tone, hidden, gestures, lashes=True, mouth=True, teeth=0xe9e2d4):
        """Piel, pestañas, dientes y lengua en una sola malla con gestos."""
        base = self.base
        keep = {'body'}
        if mouth:
            keep |= {'helper-lower-teeth', 'helper-upper-teeth', 'helper-tongue'}
        if lashes:
            keep |= {'helper-l-eyelashes-1', 'helper-r-eyelashes-1'}
        bm = bmesh.new()
        bm.from_mesh(self.mesh)
        bm.faces.ensure_lookup_table()
        uv = bm.loops.layers.uv.active
        drop = []
        for i, f in enumerate(bm.faces):
            g = base.group[i]
            if g not in keep or (g == 'body' and all(hidden[v] for v in base.faces[i])):
                drop.append(f)
                continue
            if 'lash' in g:
                # Sólo la pestaña de arriba: la de abajo ensucia la mirada.
                side = 0 if '-l-' in g else 1
                if body_y(self, base.faces[i]) < self.eyes[side][0][1]:
                    drop.append(f)
                    continue
            uvs = base.uv[base.face_uv[i]]
            face = uvs[:, 0].min() > .635 and .13 < uvs[:, 1].min() and uvs[:, 1].max() < .84
            f.material_index = 0 if face and g == 'body' else 1
            if 'lash' in g:
                f.material_index = 2
            elif 'teeth' in g:
                f.material_index = 3
            elif 'tongue' in g:
                f.material_index = 4
            elif uvs[:, 0].min() > .74 and uvs[:, 1].max() < .142:
                f.material_index = 5
            if f.material_index == 0:
                for loop in f.loops:
                    u = loop[uv].uv
                    loop[uv].uv = ((u.x - .635) / .365, (u.y - .13) / .71)
        bmesh.ops.delete(bm, geom=drop, context='FACES')
        order = [v[bm.verts.layers.int['origen']] for v in bm.verts]
        mats = [self.material('Rostro', image=texture, rough=.52), self.material('Piel', tone, .55),
                self.material('Pestañas', 0x120c0b, .8, double=True), self.material('Dientes', teeth, .35),
                self.material('Lengua', 0xa84a48, .5), self.material('Boca', 0x3a0f10, .6)]
        ob = self.finish(bm, 'cuerpo', mats)
        ob.shape_key_add(name='Basis')
        for name, recipe in gestures.items():
            delta = base.mix(recipe)[order] * self.scale
            key = ob.shape_key_add(name=name)
            data = to_blender(self.v[order] + delta).astype(np.float32)
            key.data.foreach_set('co', data.ravel())
            key.value = 0
        return ob

    def eyeballs(self, iris):
        """Esferas con iris y pupila por anillos: nítidas sin textura."""
        ring = np.radians([0, 7, 11.5, 12.5, 18, 23.5, 25, 27.5, 40, 60, 85, 115, 150, 180])
        white, dark, edge = linear(0xf1ece6), linear(0x050506), linear(iris) * .22
        tone = [dark, dark, dark, linear(iris) * .55, linear(iris) * 1.25, linear(iris), edge, white, white,
                white, white * .93, white * .8, white * .7, white * .7]
        n = 28
        for side, (center, radius) in zip('lr', self.eyes):
            pts, faces, colors = [], [], []
            for j, a in enumerate(ring):
                for i in range(n):
                    t = i * 2 * np.pi / n
                    bulge = radius * (1.0 + .045 * bell(a / .42))
                    pts.append(center + bulge * np.array([np.sin(a) * np.cos(t), np.sin(a) * np.sin(t), np.cos(a)]))
                    streak = 1 + .22 * np.sin(i * 5.3 + j) * (3 <= j <= 5)
                    colors.append(np.clip(tone[j] * streak, 0, 1))
                    if j:
                        k = j * n + i
                        faces.append([k - n, k, j * n + (i + 1) % n, (j - 1) * n + (i + 1) % n])
            self.add('ojo_' + side, pts, faces, self.material('Ojos', rough=.08, vertex=True), 'eye_' + side, colors)

    def armature(self):
        data = bpy.data.armatures.new(self.name)
        rig = bpy.data.objects.new(self.name, data)
        bpy.context.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode='EDIT')
        for name, (_, head, tail) in self.bones.items():
            b = data.edit_bones.new(name)
            b.head, b.tail = to_blender(head), to_blender(tail)
        for name, (parent, _, _) in self.bones.items():
            if parent:
                data.edit_bones[name].parent = data.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        for ob in self.objects:
            bpy.context.collection.objects.link(ob)
            ob.parent = rig
            mod = ob.modifiers.new('Esqueleto', 'ARMATURE')
            mod.object = rig
        return rig

    def export(self, path):
        for ob in self.objects:
            # Cuatro huesos por vértice, que es lo que lee el motor.
            for v in ob.data.vertices:
                rows = sorted(((g.weight, g.group) for g in v.groups), reverse=True)
                for w, g in rows[4:]:
                    ob.vertex_groups[g].remove([v.index])
                total = sum(w for w, _ in rows[:4])
                for w, g in rows[:4]:
                    ob.vertex_groups[g].add([v.index], w / total, 'REPLACE')
            if 'origen' in ob.data.attributes:
                ob.data.attributes.remove(ob.data.attributes['origen'])
        self.armature()
        bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_yup=True, export_apply=False,
                                  export_animations=False, export_skins=True, export_morph=True,
                                  export_morph_normal=False, export_try_sparse_sk=True,
                                  export_image_format='WEBP', export_image_quality=88,
                                  export_vertex_color='MATERIAL', export_extras=False)


# ---------------------------------------------------------------- rostro

def face_map(body, size=1024):
    """Posición 3D de cada píxel del rostro, para pintar midiendo en metros."""
    base = body.base
    pos = np.full((size, size, 3), np.nan)
    for i, f in enumerate(base.faces):
        if base.group[i] != 'body':
            continue
        uv = base.uv[base.face_uv[i]]
        if not (uv[:, 0].min() > .635 and uv[:, 1].min() > .13 and uv[:, 1].max() < .84):
            continue
        st = np.stack([(uv[:, 0] - .635) / .365, (uv[:, 1] - .13) / .71], 1) * size
        for tri in ((0, 1, 2), (0, 2, 3)):
            if max(tri) >= len(f):
                continue
            a, b, c = st[list(tri)]
            pa, pb, pc = body.v[[f[k] for k in tri]]
            lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1
            hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1
            x, y = np.meshgrid(np.arange(max(0, lo[0]), min(size, hi[0] + 1)), np.arange(max(0, lo[1]), min(size, hi[1] + 1)))
            det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(det) < 1e-9:
                continue
            u = ((b[1] - c[1]) * (x + .5 - c[0]) + (c[0] - b[0]) * (y + .5 - c[1])) / det
            v = ((c[1] - a[1]) * (x + .5 - c[0]) + (a[0] - c[0]) * (y + .5 - c[1])) / det
            w = 1 - u - v
            m = (u > -.08) & (v > -.08) & (w > -.08)
            pos[y[m], x[m]] = u[m, None] * pa + v[m, None] * pb + w[m, None] * pc
    return pos


def mask(name, size=1024):
    img = bpy.data.images.load(str(source / name))
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(h, w, 4)[..., 0]
    u = ((np.arange(size) + .5) / size * .365 + .635) * w
    v = ((np.arange(size) + .5) / size * .71 + .13) * h
    x0, y0 = np.floor(u - .5).astype(int).clip(0, w - 2), np.floor(v - .5).astype(int).clip(0, h - 2)
    fx, fy = (u - .5 - x0).clip(0, 1), (v - .5 - y0).clip(0, 1)[:, None]
    row = lambda y: a[y][:, x0] * (1 - fx) + a[y][:, x0 + 1] * fx
    return row(y0) * (1 - fy) + row(y0 + 1) * fy


def noise(shape, cells, seed):
    r = np.random.default_rng(seed)
    g = r.random((cells + 1, cells + 1))
    y, x = np.linspace(0, cells - 1e-6, shape[0]), np.linspace(0, cells - 1e-6, shape[1])
    yi, xi = y.astype(int), x.astype(int)
    fy, fx = (y - yi)[:, None], x - xi
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    a, b = g[yi][:, xi], g[yi][:, xi + 1]
    c, d = g[yi + 1][:, xi], g[yi + 1][:, xi + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def paint(body, tone, lips, shadow, brow, brow_shape=(1, 1, 0), blush=.25, beard=0, beard_color=0x2a1d18,
          liner=.8, age=0, scalp=None, size=1024):
    """Textura del rostro, pintada por distancia a ojos, cejas y boca."""
    pos = face_map(body, size)
    empty = np.isnan(pos[..., 0])
    p = np.where(empty[..., None], body.eye, pos)
    skin = srgb(tone)
    n = noise((size, size), 9, 3) * .5 + noise((size, size), 40, 4) * .3 + noise((size, size), 200, 5) * .2
    img = skin * (1 + .1 * (n - .5))[..., None]
    lip = mask('mpfb_lips.jpg', size)
    lid = mask('mpfb_eyelids.jpg', size)
    ex = abs(body.eyes[0][0][0])
    x, y = np.abs(p[..., 0]), p[..., 1] - body.eye[1]
    front = smooth(0, .03, p[..., 2] - (body.eye[2] - .045))
    k = body.scale

    def mixin(img, color, amount):
        a = np.clip(amount, 0, 1)[..., None]
        return img * (1 - a) + srgb(color) * a

    warm = np.clip(skin * np.array([1.08, .78, .74]), 0, 1)
    img = mixin(img, warm, front * blush * bell((x - ex * 1.22) / (.02 * k)) * bell((y + .031 * k) / (.017 * k)))
    img = mixin(img, warm, front * .3 * bell(x / (.012 * k)) * bell((y + .037 * k) / (.012 * k)))
    img = mixin(img, skin * .62, front * .3 * bell((x - ex * .62) / (.008 * k)) * bell((y - .004 * k) / (.016 * k)))
    if age:
        img = mixin(img, skin * .55, front * age * bell((x - ex) / (.017 * k)) * bell((y + .017 * k) / (.004 * k)))
        for h in (.045, .054, .063):
            img = mixin(img, skin * .6, front * age * .7 * bell((y - h * k - .003 * np.cos(x * 90)) / .0012) * smooth(.045, .02, x))
        fold = np.abs(x - (.017 * k + .55 * np.maximum(0, -(y + .04 * k))))
        img = mixin(img, skin * .5, front * age * bell(fold / .0022) * smooth(-.036 * k, -.045 * k, y) * smooth(-.082 * k, -.072 * k, y))
    # Sombra de ojos y delineado, siguiendo el párpado de la malla.
    dx, dy = (x - ex) / (.019 * k), (y - .004 * k) / (.011 * k)
    if shadow is not None:
        img = mixin(img, shadow, front * .62 * bell(np.sqrt(dx ** 2 + ((y - .009 * k) / (.0085 * k)) ** 2) ** 1.5))
    img = mixin(img, 0x0d0808, front * liner * np.clip(lid * 1.5 - .45, 0, 1) * smooth(-.004 * k, .002 * k, y))
    img = mixin(img, skin * .55, front * .35 * lid)
    # Labios.
    img = mixin(img, lips, np.clip(lip * 1.35, 0, 1) * .88)
    seam = body.joint('joint-mouth') if 'joint-mouth' in body.base.joints else None
    if seam is not None:
        img = mixin(img, srgb(lips) * .3, np.clip(lip * 2, 0, 1) * .5 * bell((p[..., 1] - seam[1]) / .0016))
    # Cejas, pelo por pelo.
    thick, lift, tilt = brow_shape
    s = np.clip((x - (ex - .0185 * k)) / (.040 * k), 0, 1)
    arch = (.0205 + .0062 * np.sin(np.pi * s ** 1.25) * lift - .0045 * s ** 3 + tilt * (s - .5) * .01) * k
    width = (.0043 * (1 - s) ** .55 + .0008) * thick * k
    inside = smooth(0, .05, (x - (ex - .0195 * k)) / (.04 * k)) * smooth(1, .93, (x - (ex - .0185 * k)) / (.040 * k))
    hairs = .86 + .14 * np.sin((x * 2600 + y * 1500) + 9 * noise((size, size), 90, 8))
    img = mixin(img, brow, front * inside * hairs * smooth(1.18, .72, np.abs(y - arch) / width) * .93)
    if beard:
        jaw = smooth(-.026 * k, -.05 * k, y) * smooth(-.004, .012, p[..., 2] - (body.eye[2] - .085 * k))
        chops = smooth(ex * 1.45, ex * 1.8, x) * smooth(.0, -.03 * k, y)
        area = np.maximum(jaw * np.maximum(smooth(.026 * k, .04 * k, x), smooth(-.066 * k, -.074 * k, y)), chops)
        lipline = bell((y + .053 * k) / (.0052 * k)) * smooth(.034 * k, .026 * k, x)
        area = np.maximum(area, lipline) * (1 - np.clip(lip * 2, 0, 1))
        area *= smooth(-.135 * k, -.11 * k, y)
        # Puntos medidos en metros: el mapa UV estira distinto cada zona.
        q = p / (.0011 * k)
        dots = .5 + .5 * np.sin(q[..., 0] + 1.7 * np.sin(q[..., 1] * .9)) * np.sin(q[..., 1] * 1.1 + q[..., 2] + 1.3 * np.sin(q[..., 0] * .7))
        img = mixin(img, beard_color, front * area * beard * (.55 + .4 * dots))
    if scalp:
        color, hairline = scalp
        level = hair_level(body, p, hairline)
        img = mixin(img, srgb(color) * .8, smooth(-.003, .007, level + .004 * (noise((size, size), 120, 12) - .5)))
    img[empty] = skin
    out = np.ones((size, size, 4), np.float32)
    out[..., :3] = np.clip(img, 0, 1)
    tex = bpy.data.images.new(body.name + '-rostro', size, size)
    tex.pixels.foreach_set(out.ravel())
    tex.pack()
    return tex


# ---------------------------------------------------------------- pelo

def hair_level(body, p, hairline):
    """Altura sobre la línea del pelo: positiva donde hay cuero cabelludo."""
    p, k = np.asarray(p), body.scale
    a = np.abs(np.degrees(np.arctan2(p[..., 0], p[..., 2] - body.eye[2] + .085 * k)))
    level = np.interp(a, [0, 28, 52, 74, 86, 104, 130, 180],
                      [.066 + hairline, .062 + hairline * 1.25, .045 + hairline * .7, .008, -.012, .004, -.045, -.072])
    y = p[..., 1] - body.eye[1]
    # La oreja y su contorno quedan libres.
    ear = (a > 74) & (a < 122) & (y < .012 * k) & (np.abs(p[..., 0]) > .073 * k)
    return np.where(ear, -1, y - level * k)


class Hair:
    """Mechones que nacen del cuero cabelludo y resbalan sobre el cuerpo."""

    def __init__(self, body, color, hairline=0., seed=3, tips=None):
        self.b, self.color, self.tips = body, linear(color), linear(tips if tips is not None else color)
        self.r = np.random.default_rng(seed)
        self.pts, self.faces, self.tint = [], [], []
        self.k = body.scale
        self.hairline = hairline
        base = body.base
        self.scalp = []
        for f, g in zip(base.faces, base.group):
            if g == 'body':
                c = body.v[f].mean(0)
                if c[1] > body.eye[1] - .1 * self.k and self.above(c) > 0:
                    self.scalp.append(f)
        areas = []
        for f in self.scalp:
            q = body.v[f]
            areas.append(np.linalg.norm(np.cross(q[2] - q[0], q[-1] - q[1])))
        self.areas = np.array(areas) / sum(areas)

    def above(self, p):
        return float(hair_level(self.b, p, self.hairline))

    def cap(self, lift=.004):
        """Base bajo los mechones, para que no se vea la piel entre ellos."""
        # El borde dentado queda atrás de la línea pintada en la piel.
        self.inner = [f for f in self.scalp if all(self.above(self.b.v[i]) > .004 for i in f)]
        ids = sorted({i for f in self.inner for i in f})
        index = {v: i for i, v in enumerate(ids)}
        start = len(self.pts)
        normal = {i: np.zeros(3) for i in ids}
        for f in self.inner:
            q = self.b.v[f]
            n = unit(np.cross(q[1] - q[0], q[2] - q[0]))
            for i in f:
                normal[i] = normal[i] + n
        for i in ids:
            edge = smooth(-.004, .012, self.above(self.b.v[i]))
            self.pts.append(self.b.v[i] + unit(normal[i]) * (lift * edge - .0015 * (1 - edge)))
            self.tint.append(self.color * .55)
        self.faces += [[start + index[i] for i in f] for f in self.inner]

    def roots(self, n, edge=.3):
        """Raíces por superficie, con una parte reservada para el nacimiento."""
        out, areas = [], self.areas.copy()
        rim = np.array([self.above(self.b.v[f].mean(0)) < .016 and self.b.v[f].mean(0)[2] > self.b.eye[2] - .1 for f in self.scalp])
        if rim.any():
            areas = areas * (1 - edge) + edge * areas * rim / (areas * rim).sum()
        for i in self.r.choice(len(self.scalp), n, p=areas / areas.sum()):
            q = self.b.v[self.scalp[i]]
            w = self.r.dirichlet(np.ones(len(q)))
            normal = unit(np.cross(q[1] - q[0], q[2] - q[0]))
            out.append((w @ q, normal))
        return out

    def lock(self, start, direction, length, field, width=.011, thick=.004, margin=.006, steps=12, wave=(0, 0, 0),
             twist=0., shade=1., taper=.8, clearance=None, hold=None, floor=None):
        p, d = np.array(start, float), unit(direction)
        step = length / steps
        path, frames = [p.copy()], []
        for i in range(steps):
            t = (i + 1) / steps
            d = unit(field(p, d, t))
            q = p + d * step
            hit, n, _, dist = self.b.bvh.find_nearest(Vector(q))
            if hit is not None and dist < .1:
                hit, n = np.array(hit), np.array(n)
                gap = (q - hit) @ n
                need = margin * smooth(0, .22, t) + .002 if clearance is None else clearance(t)
                if gap < need:
                    q = q + n * (need - gap)
                elif hold is not None and gap > need + hold:
                    q = q - n * (gap - need - hold) * .7
            d = unit(q - p)
            p = q
            path.append(p.copy())
        path = np.array(path)
        if floor is not None and path[-1][1] < floor:
            last = max(2, int(np.argmax(path[:, 1] < floor)))
            at = np.linspace(0, last, steps + 1)
            path = np.stack([np.interp(at, np.arange(steps + 1), path[:, i]) for i in range(3)], 1)
        amp, freq, phase = wave
        start_id = len(self.pts)
        ring = 5
        for i, q in enumerate(path):
            t = i / steps
            tangent = unit(path[min(i + 1, steps)] - path[max(i - 1, 0)])
            hit, n, _, _ = self.b.bvh.find_nearest(Vector(q))
            n = unit(np.array(q) - np.array(hit)) if hit is not None and np.linalg.norm(np.array(q) - np.array(hit)) > 1e-5 else np.array(n)
            side = unit(np.cross(tangent, n))
            n = np.cross(side, tangent)
            a = twist * t
            side, n = side * np.cos(a) + n * np.sin(a), n * np.cos(a) - side * np.sin(a)
            q = q + side * amp * np.sin(freq * t * length / .1 + phase) * smooth(.08, .5, t) \
                + n * amp * .6 * np.cos(freq * t * length / .1 + phase) * smooth(.1, .6, t)
            size = (smooth(-.12, .16, t) * (1 - taper * t ** 2.2)) if i < steps else .06
            for j in range(ring):
                b = j * 2 * np.pi / ring
                self.pts.append(q + side * width * size * np.cos(b) + n * thick * size * np.sin(b))
                light = .72 + .38 * max(0, np.sin(b)) + .12 * np.sin(j * 2.3 + start_id)
                self.tint.append((self.color * (1 - t) + self.tips * t) * light * shade)
            if i:
                o = start_id + i * ring
                for j in range(ring):
                    k = (j + 1) % ring
                    self.faces.append([o - ring + j, o - ring + k, o + k, o + j])
        self.faces.append([start_id + steps * ring + j for j in range(ring)])

    def build(self, name='pelo', rough=.42, fall=True):
        neck = self.b.bones['head'][1][1]

        def weights(p):
            if not fall:
                return {'head': 1}
            t = float(smooth(neck + .03, neck - .13, p[1]))
            return {'head': 1 - t, 'spine_03': t}

        return self.b.add(name, self.pts, self.faces, self.b.material('Pelo', rough=rough, vertex=True), weights,
                          np.clip(self.tint, 0, 1))


# ---------------------------------------------------------------- piezas

def tube(points, radius, sides=8, closed=False):
    pts, faces = [], []
    points = np.asarray(points, float)
    n = len(points)
    up = np.array([.31, .9, .27])
    for i, p in enumerate(points):
        a = points[(i + 1) % n if closed else min(i + 1, n - 1)]
        b = points[(i - 1) % n if closed else max(i - 1, 0)]
        t = unit(a - b)
        s = unit(np.cross(t, up))
        u = np.cross(s, t)
        r = radius[i] if hasattr(radius, '__len__') else radius
        for j in range(sides):
            q = j * 2 * np.pi / sides
            pts.append(p + (s * np.cos(q) + u * np.sin(q)) * r)
    rows = n if closed else n - 1
    for i in range(rows):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            c, d = ((i + 1) % n) * sides + (j + 1) % sides, ((i + 1) % n) * sides + j
            faces.append([a, d, c, b])
    if not closed:
        faces.append(list(range(sides)))
        faces.append([(n - 1) * sides + j for j in reversed(range(sides))])
    return np.array(pts), faces


def ball(center, radius, n=14, m=9):
    r = np.broadcast_to(radius, 3)
    pts, faces = [], []
    for j in range(m + 1):
        a = np.pi * j / m
        for i in range(n):
            t = i * 2 * np.pi / n
            pts.append(center + r * np.array([np.sin(a) * np.cos(t), np.cos(a), np.sin(a) * np.sin(t)]))
            if j:
                k = j * n + i
                faces.append([k - n, (j - 1) * n + (i + 1) % n, j * n + (i + 1) % n, k])
    return np.array(pts), faces


def block(center, size, bevel=.12):
    """Caja con aristas matadas: ocho gajos de una superelipse barata."""
    c, h = np.asarray(center, float), np.asarray(size, float) / 2
    b = np.minimum(h * .9, bevel * h.min() * 2)
    pts, index, faces = [], {}, []
    for axis in range(3):
        for s in (np.array([x, y, z]) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)):
            q = h - b
            q[axis] = h[axis]
            index[axis, tuple(s)] = len(pts)
            pts.append(c + s * q)
    ids = lambda axis, s: index[axis, tuple(s)]
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        for sign in (-1, 1):
            quad = []
            for a, d in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                s = [0, 0, 0]
                s[axis], s[u], s[v] = sign, a, d
                quad.append(ids(axis, s))
            faces.append(quad if sign > 0 else quad[::-1])
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        for a in (-1, 1):
            for d in (-1, 1):
                lo, hi = [0, 0, 0], [0, 0, 0]
                lo[axis], hi[axis] = -1, 1
                lo[u] = hi[u] = a
                lo[v] = hi[v] = d
                quad = [ids(u, lo), ids(u, hi), ids(v, hi), ids(v, lo)]
                faces.append(quad if a * d > 0 else quad[::-1])
    for s in ([x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)):
        tri = [ids(0, s), ids(1, s), ids(2, s)]
        faces.append(tri if s[0] * s[1] * s[2] > 0 else tri[::-1])
    return np.array(pts), faces


def join(*parts):
    pts, faces, n = [], [], 0
    for p, f in parts:
        pts.append(np.asarray(p))
        faces += [[i + n for i in face] for face in f]
        n += len(p)
    return np.concatenate(pts), faces


def patch(tree, outline, lift=.004, thick=.004, grid=7, front=True):
    """Pieza de tela apoyada sobre otra: solapas, corbata, bolsillos.

    outline: dos bordes (izquierdo y derecho) de puntos (x, y) en vista frontal.
    """
    left, right = (np.asarray(o, float) for o in outline)
    rows, cols = len(left), grid
    top, low = [], []
    for a, b in zip(left, right):
        for i in range(cols):
            x, y = a + (b - a) * i / (cols - 1)
            z = 1 if front else -1
            hit, n, _, _ = tree.ray_cast(Vector((x, y, z)), Vector((0, 0, -z)))
            p = np.array(hit) if hit is not None else np.array([x, y, top[-1][2] if top else 0])
            n = np.array(n) if hit is not None else np.array([0, 0, z])
            if n[2] * z < 0:
                n = -n
            edge = min(i, cols - 1 - i) > 0
            top.append(p + n * (lift + thick * (.55 + .45 * edge)))
            low.append(p + n * lift * .1)
    pts = np.array(top + low)
    n, faces = rows * cols, []
    for j in range(rows - 1):
        for i in range(cols - 1):
            a = j * cols + i
            faces.append([a, a + 1, a + cols + 1, a + cols])
    rim = [i for i in range(cols)] + [j * cols + cols - 1 for j in range(1, rows)] + \
          [(rows - 1) * cols + i for i in range(cols - 2, -1, -1)] + [j * cols for j in range(rows - 2, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        faces.append([a, a + n, b + n, b])
    # Orienta el frente hacia afuera sin depender del orden de los bordes.
    q = pts[faces[0]]
    if np.cross(q[1] - q[0], q[2] - q[0])[2] * (1 if front else -1) < 0:
        faces = [f[::-1] for f in faces]
    return pts, faces
