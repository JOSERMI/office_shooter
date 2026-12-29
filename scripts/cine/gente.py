"""Elenco de la intro: el jefe, tres acompañantes y el desarrollador.

Uso: python scripts/cine/gente.py [nombre ...]
Requiere Blender 5.3 como módulo (bpy), en el entorno o en .tmp/blender.
"""
import sys
from cuerpo import *

out = root / 'assets/cine'
out.mkdir(parents=True, exist_ok=True)
base = None

gestures = {
    'boca': {'mouth-open': .85},
    'grito': {'mouth-open': .95, 'mouth-retraction': .3, 'nose-compression': .5},
    'sonrisa': {'mouth-corner-puller': .85},
    'enojo': {'eyebrows-left-down': 1, 'eyebrows-right-down': 1, 'nose-compression': .6},
    'susto': {'eyebrows-left-up': 1, 'eyebrows-right-up': 1, 'eyebrows-left-inner-up': .7,
              'eyebrows-right-inner-up': .7, 'eye-left-opened-up': 1, 'eye-right-opened-up': 1},
    'parpadeo': {'eye-left-closure': 1, 'eye-right-closure': 1},
}


def tights(body, test):
    """Selección sobre la malla de medias, que envuelve sin pliegues."""
    def pick(i):
        return base.group[i] == 'helper-tights' and test(body.v[base.faces[i]].mean(0), i)
    return pick


def region(body):
    """Alturas de referencia para cortar prendas a la medida de cada cuerpo."""
    j = lambda n: body.bones[n][1]
    return dict(neck=j('neck_01')[1], chest=j('spine_03')[1], waist=j('spine_02')[1], hip=j('thigh_l')[1],
                knee=j('calf_l')[1], ankle=j('foot_l')[1], shoulder=j('upperarm_l'), elbow=j('lowerarm_l'),
                wrist=j('hand_l'), k=body.scale)


def along(body, p, a, b):
    """Avance de un punto sobre un hueso del lado que le corresponde."""
    side = '_l' if p[0] > 0 else '_r'
    h, t = body.bones[a + side][1], body.bones[b + side][1]
    d = t - h
    return float((p - h) @ d / (d @ d))


def straight_back(body, q):
    """La tela pasa recta por detrás: no copia el pliegue del cuerpo."""
    r = region(body)
    if q[1] < r['waist'] and q[2] < body.bones['pelvis'][1][2]:
        if not hasattr(body, 'rear'):
            v = body.v[:13380]
            body.rear = [(y, v[(np.abs(v[:, 1] - y) < .015) & (np.abs(v[:, 0]) < .16 * r['k'])][:, 2].min())
                         for y in np.linspace(r['hip'] - .16, r['waist'], 14)]
        ys, zs = zip(*body.rear)
        low = np.minimum.accumulate(np.array(zs)[::-1])[::-1]
        edge = np.interp(q[1], ys, low) - .022 + .05 * (abs(q[0]) / (.16 * r['k'])) ** 3
        q[2] = min(q[2], edge)
    return q


def is_arm(body, p):
    r = region(body)
    x = abs(p[0])
    s, e = r['shoulder'], r['elbow']
    return x > s[0] + .012 * r['k'] and p[1] > r['hip'] - .12 and x > np.interp(p[1], [r['waist'], s[1]], [s[0] + .055, s[0] - .01])


def shoes(body, color, sole, heel=0., name='zapatos'):
    r = region(body)
    limit = r['ankle'] + (.0 if heel else .035) * r['k']
    toe, back = body.bones['ball_l'][1][2], body.bones['foot_l'][1][2]

    def pump(p, i):
        # Escote del zapato: puntera cubierta, empeine a la vista, talón alto.
        if not heel:
            return p[1] < limit + .03
        rise = np.interp(p[2], [back - .03, back + .015, back + .05, toe - .012, toe + .012, toe + .04], [.075, .06, .034, .030, .06, .2])
        return p[1] < rise * r['k']
    pick = tights(body, pump)

    def push(p, n):
        q = p + n * (.008 if heel else .012)
        # La puntera queda lisa y la suela plana.
        q[1] = max(q[1], .012)
        return q
    planes = [((0, limit, 0), (0, 1, 0))]
    if heel:
        planes = []
    bm = body.cut(pick, push, planes, hem=.003, relax=6)
    tree = body.surface(bm)
    body.finish(bm, name, [body.material('Calzado', color, .24 if heel else .6)])
    feet = [np.array([v.co.x, v.co.z, -v.co.y]) for v in body.objects[-1].data.vertices]
    for side, sign in (('_l', 1), ('_r', -1)):
        pts = np.array([p for p in feet if p[0] * sign > 0])
        lo, hi = pts[:, 2].min(), pts[:, 2].max()
        rim = []
        for t in np.linspace(0, 1, 15):
            z = lo + (hi - lo) * t
            near = pts[np.abs(pts[:, 2] - z) < .016]
            near = near[near[:, 1] < .05]
            rim.append((z, near[:, 0].min(), near[:, 0].max()))
        depth = .010 if heel else .026
        loop = [(b + .002, z) for z, a, b in rim] + [(a - .002, z) for z, a, b in reversed(rim)]
        n = len(loop)
        lift = 0 if heel else .006
        p = np.array([[x, .014 + lift, z] for x, z in loop] + [[x, .014 + lift - depth, z] for x, z in loop])
        f = [[i, (i + 1) % n, (i + 1) % n + n, i + n] for i in range(n)] + [list(range(n))[::-1], list(range(n, 2 * n))]
        ankle, ball_ = body.bones['foot' + side][1], body.bones['ball' + side][1]

        def split(q, side=side, z=ball_[2]):
            t = float(smooth(z - .015, z + .015, q[2]))
            return {'ball' + side: t, 'foot' + side: 1 - t}
        body.add('suela' + side, p, f, body.material('Suela', sole, .5), split)
        if heel:
            # Con el pie en punta, el taco queda vertical.
            a = np.radians(heel)
            down = np.array([0, -np.cos(a), np.sin(a) * -1])
            top = np.array([ankle[0], .012, lo + .024])
            post = [top + down * t for t in np.linspace(-.004, .084 * r['k'], 7)]
            p, f = tube(post, [.021, .017, .012, .0085, .0068, .006, .0062], 10)
            body.add('taco' + side, p, f, body.material('Suela', sole, .5), 'foot' + side)
    return tree


def necklace(body, color, drop, radius=.0026, beads=0):
    r = region(body)
    pts = []
    for a in np.linspace(0, 2 * np.pi, 56, endpoint=False):
        front = (1 + np.cos(a)) / 2
        y = r['neck'] + .012 - (drop + .02) * front ** 2.2
        ray = np.array([np.sin(a), 0, np.cos(a)])
        hit, n, _, _ = body.bvh.ray_cast(Vector((*(ray * .4 + [0, y, -.0]),)), Vector(-ray))
        pts.append(np.array(hit) + np.array(n) * radius * 1.3 if hit is not None else ray * .07 + [0, y, 0])
    parts = [tube(pts, radius, 7, True)]
    if beads:
        parts.append(ball(pts[0] + np.array([0, -beads * 1.1, .002]), [beads * .8, beads * 1.2, beads * .45]))
    body.add('collar', *join(*parts), body.material('Joya', color, .2, 1))


def earrings(body, color, size=.008, drop=.022, hoop=False):
    for s in (1, -1):
        ids = [i for i in range(13380) if body.v[i, 0] * s > .06 * body.scale and abs(body.v[i, 1] - body.eye[1] + .028) < .02]
        ear = body.v[ids]
        lobe = ear[np.argmax(ear[:, 0] * s)] + np.array([s * .001, -.012, .004])
        if hoop:
            ring = [lobe + [0, -hoop + hoop * np.cos(a), hoop * np.sin(a)] for a in np.linspace(0, 2 * np.pi, 26, endpoint=False)]
            parts = [tube(ring, .0018, 7, True)]
        else:
            parts = [tube([lobe, lobe - [0, drop, 0]], .0011, 6), ball(lobe - np.array([0, drop + size, 0]), [size * .8, size * 1.3, size * .8])]
        body.add('aro' + str(s), *join(*parts), body.material('Joya', color, .2, 1), 'head')


def dress(body, color, neckline, sleeve=0, length=1.02, rough=.8, belt=None):
    """Vestido de cóctel: corpiño ajustado, cintura y pollera por la rodilla."""
    r = region(body)
    k = r['k']
    sx = r['shoulder'][0]
    cap = r['shoulder'][1] + .06

    def torso(p, i):
        if p[1] < y0 - .07 or p[1] > r['neck'] + .05:
            return False
        if is_arm(body, p):
            return along(body, p, 'upperarm', 'lowerarm') < sleeve
        return True
    front, rear = neckline(r)
    y0 = max(body.v[i][1] for f, g in zip(base.faces, base.group) if g == 'helper-skirt' for i in f) - .012
    planes = [((0, rear, -.1), unit([0, .2, rear - front])), ((0, y0 - .03, 0), (0, -1, 0))]
    top = body.cut(tights(body, torso), .0055 * k, planes, hem=.004, relax=1)
    trees = [body.surface(top)]
    cloth = body.material('Vestido', color, rough)
    body.finish(top, 'corpiño', [cloth])
    y1 = r['knee'] + (r['hip'] - r['knee']) * (1 - length)

    def flare(p, n):
        t = np.clip((y0 - p[1]) / (y0 - y1), 0, 1.4)
        a = np.arctan2(p[0], p[2])
        fold = .006 * t * np.sin(a * 9) + .004 * t * np.sin(a * 17 + 1)
        q = p + n * (.013 + fold)
        axis = np.array([0, p[1], body.bones['pelvis'][1][2]])
        return axis + (q - axis) * (1 - .1 * t)
    skirt = body.cut(lambda i: base.group[i] == 'helper-skirt', flare, [((0, y1, 0), (0, -1, 0))], hem=.006)
    trees.append(body.surface(skirt))
    body.finish(skirt, 'pollera', [cloth])
    waist = []
    for a in np.linspace(0, 2 * np.pi, 48, endpoint=False):
        ray = np.array([np.sin(a), 0, np.cos(a)])
        o = np.array([0, y0 + .012, body.bones['spine_02'][1][2]])
        hits = [t.ray_cast(Vector(o + ray * .5), Vector(-ray))[0] for t in trees]
        far = max((np.linalg.norm(np.array(h) - o) for h in hits if h is not None), default=0)
        waist.append((ray, o, far))
    # Contorno parejo: rellena rayos perdidos y sigue la envolvente.
    size = np.array([w[2] for w in waist])
    size = np.interp(np.arange(48), np.flatnonzero(size > .05), size[size > .05], period=48)
    size = np.maximum(size, np.mean([np.roll(size, s) for s in range(-3, 4)], 0))
    waist = [(ray, o, d) for (ray, o, _), d in zip(waist, np.mean([np.roll(size, s) for s in (-1, 0, 1)], 0))]
    pts = [o + ray * (d + lift) + [0, h, 0] for h, lift in ((-.022, .001), (-.021, .006), (.021, .006), (.022, .001)) for ray, o, d in waist]
    n = len(waist)
    f = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(3) for i in range(n)]
    body.add('cinto', pts, f, body.material('Cinto', belt or color, .3))
    return trees


def leather_nails(body, color):
    """Uñas: cápsulas apoyadas en la última falange."""
    parts = []
    for side in '_l', '_r':
        for finger in ('thumb', 'index', 'middle', 'ring', 'pinky'):
            _, a, b = body.bones[finger + '_03' + side]
            d = unit(b - a)
            hand = body.bones['hand' + side]
            back = unit(np.cross(d, np.cross(body.bones['middle_01' + side][1] - hand[1], d)))
            out_ = np.array([1 if side == '_l' else -1, .25, 0.]) if finger != 'thumb' else np.array([0, .4, 1])
            up = unit(out_ - d * (out_ @ d))
            tip = a + (b - a) * .62
            hit, n, _, _ = body.bvh.ray_cast(Vector(tip + up * .03), Vector(-up))
            if hit is None:
                continue
            c = np.array(hit) + d * .003
            s = np.cross(d, up)
            p, f = ball(np.zeros(3), [1, 1, 1], 10, 6)
            size = .0052 if finger != 'pinky' else .0043
            q = c + p[:, :1] * s * size + p[:, 1:2] * d * size * 2.1 + p[:, 2:] * up * .0014
            body.add('uña', q, f, body.material('Uñas', color, .2), finger + '_03' + side)


def woman(name, recipe, height, tone, face, iris, clothes, hair, shoe, jewel, nails):
    body = Body(base, name, {'female-young-averagemuscle-averageweight-idealproportions': .75,
                             'universal-female-young-averagemuscle-minweight': .35, **recipe}, height)
    trees = clothes(body)
    trees.append(shoes(body, shoe, 0x15100e, heel=36))
    hidden = body.cover(trees)
    body.skin(paint(body, tone, **face), tone, hidden, gestures)
    body.eyeballs(iris)
    hair(body)
    jewel(body)
    leather_nails(body, nails)
    body.export(out / (name + '.glb'))


def comb(body, part=.02, back=.9, fall=1.):
    """Campo de peinado: sale de la raya, va hacia atrás y cae."""
    top = body.top
    def field(p, d, t):
        side = np.sign(p[0] - part) or 1
        high = smooth(body.eye[1] + .02, top, p[1])
        rear = smooth(body.eye[2] - .07, body.eye[2] - .15, p[2])
        flow = np.array([side * (.9 * high + .1) * (1 - .85 * rear), -.25 - .9 * (1 - high) * fall, -back * high])
        return d * .55 + unit(flow) * .45 + np.array([0, -.28 * t * fall, 0])
    return field


def valentina(body):
    h = Hair(body, 0x4a2314, seed=5, tips=0x8a4a26)
    h.cap()
    field = comb(body, .022, .75)
    for p, n in h.roots(290, .5):
        side = np.sign(p[0] - .022) or 1
        front = p[2] > body.eye[2] - .06
        long = .44 + .1 * h.r.random() + .17 * smooth(body.eye[1], body.top, p[1])
        h.lock(p, n * .5 + np.array([side * .7, .12, -.35 + .3 * front]), long, field, .0125, .0045,
               .005 + .014 * h.r.random(), 15, (.009, 1.9, h.r.random() * 1.6 + side), shade=.8 + .45 * h.r.random(), hold=.006)
    h.build()


def camila(body):
    """Rulos con volumen: cada mechón es un resorte corto."""
    h = Hair(body, 0x1c110d, hairline=.002, seed=9, tips=0x3a2016)
    h.cap(.008)
    c = body.eye + np.array([0, .035, -.08]) * body.scale
    def field(p, d, t):
        out_ = unit(p - c)
        return d * .7 + out_ * .32 + np.array([0, -.34 * t, 0])
    for p, n in h.roots(380):
        size = .085 + .045 * h.r.random()
        h.lock(p, n + h.r.normal(0, .35, 3), size, field, .0085, .006, .012, 13,
               (.011, 9 + 3 * h.r.random(), h.r.random() * 6), shade=.7 + .7 * h.r.random(), taper=.55,
               clearance=lambda t: .004 + .06 * t)
    h.build('pelo', .55, fall=False)


def renata(body):
    """Carré lacio con flequillo."""
    h = Hair(body, 0x15131a, hairline=.0, seed=14, tips=0x2a2438)
    h.cap()
    e = body.eye
    def field(p, d, t):
        r = unit(np.array([p[0], 0, p[2] - e[2] + .085]))
        high = smooth(e[1] + .05, body.top, p[1])
        return d * .5 + unit(r * (.95 * high) + np.array([0, -.2 - (1 - high), 0])) * .5
    for p, n in h.roots(300):
        a = abs(np.arctan2(p[0], p[2] - e[2] + .085))
        goal = e[1] + .017 + .006 * h.r.random() if a < .72 else e[1] - .118 + .008 * h.r.random()
        size = max(.03, p[1] - goal + .09 * smooth(e[1] + .04, body.top, p[1]))
        h.lock(p, n * .4 + unit([p[0], .02, p[2] - e[2] + .085]) * .8, size, field, .011, .0036,
               .005 + .010 * h.r.random(), 13, (.0012, 2, h.r.random() * 6), shade=.8 + .6 * h.r.random(), taper=.35, hold=.004, floor=goal)
    h.build('pelo', .27, fall=False)


def cast_women():
    def red(r):
        y = r['shoulder'][1]
        return y + .004 * r['k'], y + .03 * r['k']

    def vneck(r):
        return r['shoulder'][1] - .028 * r['k'], r['shoulder'][1] + .04 * r['k']

    def straight(r):
        return r['shoulder'][1] - .05 * r['k'], r['shoulder'][1] - .06 * r['k']

    yield 'valentina', lambda: woman(
        'valentina', {'caucasian-female-young': 1, 'nose-scale-horiz-decr': .35, 'nose-point-up': .3, 'l-cheek-bones-incr': .5, 'r-cheek-bones-incr': .5},
        1.70, 0xe2b093, dict(lips=0xb3202c, shadow=0x6b3f35, brow=0x3a1f14, blush=.35, brow_shape=(.95, 1.15, 0), scalp=(0x4a2314, 0)), 0x4f7a4a,
        lambda b: dress(b, 0xb5122a, vneck, sleeve=.42, belt=0x5d0716), valentina, 0xb5122a,
        lambda b: (necklace(b, 0xf0c46a, .045, beads=.008), earrings(b, 0xf0c46a)), 0xb5122a)
    yield 'camila', lambda: woman(
        'camila', {'african-female-young': 1, 'l-cheek-bones-incr': .4, 'r-cheek-bones-incr': .4, 'nose-scale-horiz-decr': .2},
        1.73, 0x8a5638, dict(lips=0x8f2d3b, shadow=0xb07a2c, brow=0x130b08, blush=.2, brow_shape=(1.05, 1.1, 0), scalp=(0x1c110d, .002)), 0x3a2112,
        lambda b: dress(b, 0x0c7a62, straight, sleeve=-1, belt=0xd9ab4a, rough=.7), camila, 0xd9ab4a,
        lambda b: (necklace(b, 0xf0c46a, .012, .0045), earrings(b, 0xf0c46a, hoop=.024)), 0xd9ab4a)
    yield 'renata', lambda: woman(
        'renata', {'asian-female-young': 1, 'nose-point-up': .2, 'chin-bones-decr': .3},
        1.67, 0xecc4a6, dict(lips=0xc23b56, shadow=0x5b4a7a, brow=0x17121a, blush=.3, brow_shape=(.95, .7, 0), scalp=(0x15131a, 0)), 0x2a1a12,
        lambda b: dress(b, 0x25305e, red, sleeve=.95, belt=0xc9ced8, rough=.75), renata, 0x1a2142,
        lambda b: (necklace(b, 0xdfe5ee, .02, .0022, .006), earrings(b, 0xdfe5ee, .006, .03)), 0xc23b56)


def trousers(body, color, rough, straight=.0, low=0., name='pantalon', cuff=.03, crease=0.):
    """Pantalón con caída: el tubo se separa del tobillo y rompe sobre el zapato."""
    r = region(body)
    top = r['waist'] - .01 - low

    def fall(p, n):
        side = '_l' if p[0] > 0 else '_r'
        if p[1] > r['hip'] - .1:
            return p + n * .010
        a, b = body.bones['thigh' + side][1], body.bones['calf' + side][1]
        c = body.bones['foot' + side][1]
        t = (a[1] - p[1]) / (a[1] - b[1])
        axis = a + (b - a) * t if t < 1 else b + (c - b) * min(1.2, (b[1] - p[1]) / (b[1] - c[1]))
        d = p - axis
        d[1] = 0
        rad = np.linalg.norm(d)
        want = max(rad + .012, np.interp(p[1], [r['ankle'], r['knee'], r['hip'] - .1], [.074 + straight, .078 + straight, .088]) * r['k'])
        wrinkle = .0035 * np.sin(p[1] * 95 + 2 * np.arctan2(d[0], d[2])) * smooth(r['knee'], r['ankle'], p[1])
        wrinkle += .0025 * np.sin(p[1] * 120 + d[0] * 60) * bell((p[1] - r['knee']) / .08)
        q = axis + unit(d) * (rad + (want - rad) * smooth(r['hip'] - .1, r['hip'] - .24, p[1]) + wrinkle)
        if crease and d[2] > 0:
            q[2] += crease * bell(d[0] / .013)
        q[1] = p[1]
        return q
    pick = tights(body, lambda p, i: p[1] < top + .04 and not is_arm(body, p))
    bm = body.cut(pick, fall, [((0, top, 0), (0, 1, 0)), ((0, cuff, 0), (0, -1, 0))], hem=.006, relax=1)
    tree = body.surface(bm)
    body.finish(bm, name, [body.material('Pantalón', color, rough)])
    return tree


def top_piece(body, color, rough, offset, sleeve, low, high, planes=(), name='camisa', mat='Camisa', hem=.004, relax=1, loose=0.):
    """Remera, camisa, saco o buzo según la separación y el largo de manga."""
    r = region(body)

    def pick(p, i):
        if is_arm(body, p):
            t = along(body, p, 'upperarm', 'lowerarm')
            u = along(body, p, 'lowerarm', 'hand')
            return t < sleeve if sleeve < 1 else u < sleeve - 1
        return low - .05 < p[1] < high + .03

    def push(p, n):
        gap = offset
        if is_arm(body, p):
            u = along(body, p, 'lowerarm', 'hand')
            t = along(body, p, 'upperarm', 'lowerarm')
            gap += .006 * smooth(.2, 1, u) + loose * .5
            gap += .0028 * np.sin(t * 34 + p[2] * 40) * bell((t - 1) / .28) * (offset > .008)
            return p + n * gap
        waist = smooth(r['chest'], r['hip'], p[1])
        gap += loose * waist
        gap += .0022 * np.sin(p[1] * 70 + p[0] * 26) * waist * (offset > .008)
        return p + n * gap
    cuts = [((0, high, 0), (0, 1, 0)), ((0, low, 0), (0, -1, 0)), *planes]
    bm = body.cut(tights(body, pick), push, cuts, hem=hem, relax=relax)
    tree = body.surface(bm)
    body.finish(bm, name, [body.material(mat, color, rough)])
    return tree


def el_jefe():
    body = Body(base, 'jefe', {
        'caucasian-male-young': .55, 'caucasian-male-old': .45, 'universal-male-young-averagemuscle-maxweight': .55,
        'male-young-averagemuscle-averageweight-idealproportions': .3, 'stomach-pregnant-incr': .55,
        'chin-width-incr': .7, 'chin-prominent-incr': .4, 'nose-scale-horiz-incr': .35, 'nose-volume-incr': .6,
        'l-cheek-volume-incr': .6, 'r-cheek-volume-incr': .6}, 1.80)
    r = region(body)
    k = r['k']
    suit, shirt, tie = 0x4a1424, 0xc8c5bf, 0xe0a126
    legs = trousers(body, suit, .72, .012, crease=.006)
    collar_y = r['neck'] + .028
    inner = top_piece(body, shirt, .6, .007, 1.98, r['hip'], collar_y, name='camisa')
    # Saco abierto en V: dos planos inclinados quitan el triángulo del pecho.
    button = r['waist'] + .035
    jacket = body.cut(tights(body, lambda p, i: (r['hip'] - .16 < p[1] < collar_y + .02) and not (
        p[2] > r['shoulder'][2] and p[1] > button and abs(p[0]) < (p[1] - button) * .34 + .004) if not is_arm(body, p)
        else along(body, p, 'lowerarm', 'hand') < .9), lambda p, n: p + n * .02 if is_arm(body, p) else straight_back(body, p + n * (.02 + .014 * smooth(r['waist'], r['hip'], p[1]))),
        [((0, collar_y - .012, 0), (0, 1, .5)), ((0, r['hip'] - .1, 0), (0, -1, 0))], hem=.007, relax=2)
    outer = body.surface(jacket)
    body.finish(jacket, 'saco', [body.material('Saco', suit, .7)])
    satin = body.material('Solapa', 0x2a0a14, .35)
    for s in (1, -1):
        rows = np.linspace(0, 1, 13)
        inside = [(s * ((collar_y - .035 - button) * (1 - t) * .34 + .006), collar_y - .035 + (button - collar_y + .035) * t) for t in rows]
        wide = [(x + s * (.018 + .062 * np.sin(np.pi * min(1, (1 - t) * 1.05) ** .75)), y - .004) for (x, y), t in zip(inside, rows)]
        body.add('solapa' + str(s), *patch(outer, (inside, wide), .004, .005, 6), satin)
        # Cuello de la camisa: dos puntas dobladas sobre la corbata.
        y = r['neck'] + .018
        a = [(s * .006, y - .006), (s * .012, y - .03), (s * .03, y - .058)]
        b = [(s * .05, y + .004), (s * .056, y - .018), (s * .05, y - .05)]
        body.add('cuello' + str(s), *patch(inner, (a, b), .008, .004, 5), body.material('Camisa', shirt, .6))
    y = r['neck'] - .012
    body.add('nudo', *patch(inner, ([(-.021, y), (-.013, y - .036)], [(.021, y), (.013, y - .036)]), .010, .012, 6), body.material('Corbata', tie, .33))
    n = 16
    t = np.linspace(0, 1, n)
    h = y - .034 - t * (y - .034 - button + .03)
    w = .012 + .022 * t
    body.add('corbata', *patch(inner, (list(zip(-w, h)), list(zip(w, h))), .007, .006, 6), body.material('Corbata', tie, .33))
    y = r['chest'] + .06
    square = [(.098, y + .034), (.096, y)], [(.132, y + .042), (.136, y + .006)]
    body.add('pañuelo', *patch(outer, square, .004, .005, 5), body.material('Corbata', tie, .33))
    for j in (0, 1):
        c = outer.ray_cast(Vector((.012, button - .01 - j * .075, 1)), Vector((0, 0, -1)))[0]
        if c is not None:
            body.add('boton', *ball(np.array(c), [.010, .010, .005], 14, 7), body.material('Joya', 0xe5b95a, .22, 1))
    feet = shoes(body, 0x1b0d0b, 0x0b0808)
    tone = 0xd39a78
    hidden = body.cover([legs, inner, outer, feet])
    body.skin(paint(body, tone, lips=0xa3604f, shadow=None, brow=0x2b2523, brow_shape=(1.75, .5, -1.2), blush=.5,
                    beard=.4, beard_color=0x4b3f3c, liner=.25, age=.75, scalp=(0x3a3534, .024)), tone, hidden, gestures, lashes=False)
    body.eyeballs(0x4a3220)
    h = Hair(body, 0x3a3534, hairline=.024, seed=21, tips=0x8d8883)
    h.cap(.003)
    e = body.eye
    def slick(p, d, t):
        low = smooth(e[1] + .06, e[1] - .02, p[1])
        return d * .5 + np.array([np.sign(p[0]) * .1, -.12 - .7 * low, -1 + .4 * low]) * .5
    for p, m in h.roots(210):
        h.lock(p, m * .22 + np.array([0, .1, -.9]), .085 + .05 * h.r.random(), slick, .0085, .0026, .004 + .004 * h.r.random(), 9,
               (.0008, 3, h.r.random() * 6), shade=.7 + .7 * h.r.random(), taper=.5, hold=.002)
    # Bigote: mechones que nacen en el labio y abren hacia los costados.
    for s in (1, -1):
        for j in range(26):
            u = h.r.random()
            hit = body.bvh.ray_cast(Vector((s * (.003 + .027 * u), e[1] - (.0525 + .008 * h.r.random() + .004 * u) * k, 1)), Vector((0, 0, -1)))[0]
            h.lock(np.array(hit) - [0, 0, .001], [s * .8, -.35, .5], .021 + .012 * u,
                   lambda p, d, t, s=s: d + np.array([s * .25, -.22, -.1]), .0032, .0024, .003, 6, shade=.55 + .4 * h.r.random(), taper=.75)
    h.build('pelo', .38, fall=False)
    # Anteojos ahumados.
    glasses(body, 0xd9a441, 0x1a0d08, .030, .024, 1)
    watch = body.bones['hand_l'][1]
    fore = unit(watch - body.bones['lowerarm_l'][1])
    ring = [watch - fore * .022 + .036 * k * (np.cos(a) * unit(np.cross(fore, [0, 0, 1])) + np.sin(a) * unit(np.cross(fore, np.cross(fore, [0, 0, 1])))) for a in np.linspace(0, 2 * np.pi, 24, endpoint=False)]
    body.add('reloj', *tube(ring, .0075, 8, True), body.material('Joya', 0xe5b95a, .22, 1), 'hand_l')
    body.export(out / 'jefe.glb')


def glasses(body, frame, lens, w, h, metal=0, square=.6):
    (l, _), (r_, _) = body.eyes
    k = body.scale
    w, h = w * k, h * k
    nose = body.bvh.ray_cast(Vector((0, body.eye[1] - .004 * k, 1)), Vector((0, 0, -1)))[0]
    z = max(nose[2] + .003, l[2] + .029 * k)
    mat = body.material('Marco', frame, .3, metal)
    parts, glass = [], []
    for c, s in ((l, 1), (r_, -1)):
        ring = []
        for a in np.linspace(0, 2 * np.pi, 30, endpoint=False):
            ca, sa = np.cos(a), np.sin(a)
            x = np.sign(ca) * abs(ca) ** square * w
            y = np.sign(sa) * abs(sa) ** square * h
            q = np.array([c[0] + s * .002 + x, c[1] - .003 * k + y, 0])
            q[2] = z - .16 * max(0, abs(q[0]) - .012) - 1.6 * max(0, abs(q[0]) - .045) ** 1.5
            ring.append(q)
        parts.append(tube(ring, .0021, 7, True))
        m = np.mean(ring, 0)
        n = len(ring)
        glass.append((np.array(ring + [m + [0, 0, .002]]), [[i, (i + 1) % n, n] for i in range(n)]))
        side = max(ring, key=lambda q: q[0] * s)
        ear = np.array([s * .074 * k, c[1] + .001, body.eye[2] - .083 * k])
        parts.append(tube([side, side + [s * .004, .001, -.012], (side + ear) / 2 + [s * .004, .002, 0], ear, ear + [-s * .002, -.018, -.012]], .0019, 7))
    parts.append(tube([[-.011 * k, l[1], z + .001], [-.004 * k, l[1] + .003, z + .004], [.004 * k, l[1] + .003, z + .004], [.011 * k, l[1], z + .001]], .0019, 7))
    body.add('marco', *join(*parts), mat, 'head')
    body.add('lentes', *join(*glass), body.material('Lentes', lens, .06, 0, double=True), 'head')


def el_dev():
    body = Body(base, 'dev', {
        'caucasian-male-young': 1, 'universal-male-young-averagemuscle-minweight': .55,
        'male-young-averagemuscle-averageweight-idealproportions': .3, 'nose-scale-horiz-decr': .1, 'nose-volume-incr': .25,
        'chin-bones-decr': .2}, 1.76)
    r = region(body)
    jeans = trousers(body, 0x2c4468, .85, -.002, low=.02)
    tee = top_piece(body, 0x20242c, .85, .007, .5, r['hip'] - .01, r['neck'] - .004, [((0, r['neck'] - .002, 0), (0, 1, .55))], name='remera', mat='Remera')
    hood_top = r['neck'] + .02
    hoodie = body.cut(tights(body, lambda p, i: (r['hip'] - .1 < p[1] < hood_top + .02) and not (
        p[2] > r['shoulder'][2] - .01 and abs(p[0]) < .034 + .05 * smooth(r['chest'], r['neck'], p[1])) if not is_arm(body, p)
        else along(body, p, 'lowerarm', 'hand') < .93),
        lambda p, n: straight_back(body, p + n * (.019 + .003 * np.sin(p[1] * 60 + p[0] * 30))) if not is_arm(body, p) else
        p + n * (.017 + .004 * np.sin(along(body, p, 'upperarm', 'hand') * 42)),
        [((0, hood_top - .008, 0), (0, 1, .6)), ((0, r['hip'] - .055, 0), (0, -1, 0))], hem=.008, relax=2)
    outer = body.surface(hoodie)
    blue = 0x0c6fc0
    body.finish(hoodie, 'buzo', [body.material('Buzo', blue, .9)])
    # Capucha caída: un rollo que rodea la nuca y baja hasta el pecho.
    pts, sizes = [], []
    for a in np.linspace(-2.5, 2.5, 34):
        back = np.cos(a / 2) ** 2
        y = r['neck'] - .012 - .075 * smooth(1.5, 2.5, abs(a)) + .014 * back
        pts.append([np.sin(a) * (.092 + .01 * back), y, -np.cos(a) * .088 - .022 * back + body.bones['neck_01'][1][2] + .008])
        sizes.append(.013 + .019 * back)
    p, f = tube(pts, sizes, 12)
    body.add('capucha', p, f, body.material('Buzo', blue, .9), 'spine_03')
    drop = [[0, r['neck'] - .02, -.125], [0, r['neck'] - .07, -.15], [0, r['neck'] - .13, -.152], [0, r['neck'] - .17, -.135]]
    q, g = tube(np.array(drop) + [0, 0, body.bones['neck_01'][1][2] + .02], [.05, .055, .045, .012], 14)
    q[:, 0] *= 1.75
    body.add('capucha-caida', q, g, body.material('Buzo', blue, .9), 'spine_03')
    # Credencial con cinta naranja.
    y = r['chest'] + .02
    ribbon = body.material('Cinta', 0xf6a500, .6)
    for s in (1, -1):
        t = np.linspace(0, 1, 14)
        x = s * (.062 * (1 - t) + .004)
        h = r['neck'] - .012 - t * (r['neck'] - .012 - y)
        body.add('cinta' + str(s), *patch(tee, (list(zip(x - .005, h)), list(zip(x + .005, h))), .004, .002, 3), ribbon)
    card = [(-.029, y + .002), (-.029, y - .078)], [(.029, y + .002), (.029, y - .078)]
    body.add('credencial', *patch(tee, card, .010, .004, 4), body.material('Credencial', 0xf4f4f0, .35))
    photo = [(-.012, y - .012), (-.012, y - .042)], [(.012, y - .012), (.012, y - .042)]
    body.add('foto', *patch(tee, photo, .0145, .002, 4), body.material('Foto', 0x0075be, .4))
    feet = shoes(body, 0xc4c8ce, 0xf6a500, name='zapatillas')
    tone = 0xdba889
    hidden = body.cover([jeans, tee, outer, feet])
    body.skin(paint(body, tone, lips=0xb26b5e, shadow=None, brow=0x2a1a12, brow_shape=(1.45, .8, .3), blush=.35,
                    beard=.72, beard_color=0x3a261c, liner=.2, scalp=(0x2e1c13, -.002)), tone, hidden, gestures, lashes=False)
    body.eyeballs(0x5a3a22)
    h = Hair(body, 0x2e1c13, hairline=-.002, seed=31, tips=0x55331f)
    h.cap(.006)
    e = body.eye
    def messy(p, d, t):
        high = smooth(e[1] + .03, body.top, p[1])
        return d * .7 + np.array([.35 * high + np.sign(p[0]) * .12, -.25 - .55 * (1 - high) - .5 * t, .28 * high]) * .4
    for p, m in h.roots(300):
        high = smooth(e[1] + .0, body.top, p[1])
        h.lock(p, m * .8 + h.r.normal(0, .35, 3) + np.array([.3 * high, .15, .3 * high]), .035 + .05 * high * (.6 + .6 * h.r.random()), messy,
               .0085, .0042, .005 + .014 * h.r.random() * high, 8, (.003, 3, h.r.random() * 6), shade=.7 + .7 * h.r.random(), taper=.85)
    h.build('pelo', .55, fall=False)
    glasses(body, 0x14161b, 0xbfd6e6, .0265, .021, 0, .72)
    body.export(out / 'dev.glb')


if __name__ == '__main__':
    wanted = sys.argv[1:]
    cast = {'jefe': el_jefe, 'dev': el_dev, **dict(cast_women())}
    for name in wanted or cast:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        base = Base()
        cast[name]()
        print(name, round((out / (name + '.glb')).stat().st_size / 1024), 'KB', flush=True)
