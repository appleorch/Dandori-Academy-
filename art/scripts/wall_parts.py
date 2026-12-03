"""Unit parts for the kit's walls (src/game/rendering/kit.ts), written into garden-props.glb.

Each replaces one of the kit's unit shapes, at the same size and centred the same way, so the
wall builders place, scale and tint it exactly as before. They carry *shading only* (near white,
like the pot): the game tints every piece by its own colour (a brick's red, a hedge's green).

    brick   the unit box (1 x 1 x 1, centred): bevelled, pitted, chipped at the corners
    plank   the unit box as painted wood (fence posts, rails, pickets): grain, worn edges
    clump   the unit ico (radius 0.5): a lumpy clump of leaves, dark in its hollows
    bark    the unit capsule (radius 0.5, 1 long between its round ends, along Y): ridged bark
    book    the unit box as a book on end: rounded spine edges, raised bands across both spines
    slate   the unit box as a roof slate: chipped edges, layered stone
    gear    the unit cylinder (radius 0.5, 1 tall, along Y) as a whole gear: 12 teeth reaching
            0.57 out (as the kit's separate teeth do), a rim, five spokes and a hub

    masonry the unit box as a block of the ruins' old stone: five courses of rough, uneven blocks
            set in sunken mortar, a little out of true; one per ruin segment (about 1.6 long,
            2.6 tall), so the blocks come out about half a unit each way
    moss    the unit box as a cushion of moss for a ruin's top: lumpy, its edges hanging over
    rubble  the unit box as a fallen stone: a rough, chipped chunk

Bricks are the most numerous piece in the game (a brick wall is hundreds), so they stay near a
hundred triangles; the rest stay under about 400.
"""

import math

import bmesh
from mathutils import Vector

from common import fbm, join, lathe, mesh_object, paint, subdivide


def shade(v):
    return (v, v, v)


def _box(bevel, segments, cuts=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).z) > 0.5], cuts=cuts)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    return bm


def brick():
    bm = _box(0.07, 1)
    obj = mesh_object("brick", bm)
    for v in obj.data.vertices:  # a little out of true, as old bricks are
        v.co += v.normal * 0.025 * fbm(v.co, 3.1)

    def col(p, n):
        corner = max(0.0, (abs(p.x) + abs(p.y) + abs(p.z)) - 1.3) * 2.5  # worn, darker corners
        c = 0.86 + 0.14 * fbm(p, 7) - 0.18 * min(1.0, corner)
        c += 0.06 * max(0.0, n.z)  # a paler top
        return shade(max(0.55, min(1.0, c)))

    paint(obj, col)
    return obj


def plank():
    bm = _box(0.06, 1, cuts=5)  # cut along its length so the grain has vertices to sit on
    obj = mesh_object("plank", bm)

    def col(p, n):
        grain = 0.5 + 0.5 * math.sin(p.x * 40 + fbm(p * Vector((1, 1, 0.2)), 4) * 6)
        c = 0.9 + 0.06 * grain
        edge = max(abs(p.x), abs(p.y)) > 0.44 or p.z > 0.44
        if edge:  # paint worn off the edges and the top, wood showing through
            c -= 0.16 * max(0.0, fbm(p, 9) + 0.2)
        c -= 0.12 * max(0.0, -0.3 - p.z)  # a little damp near the ground
        return shade(max(0.6, min(1.0, c)))

    paint(obj, col)
    return obj


def clump():
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.5)
    obj = mesh_object("clump", bm)
    lumps = []
    for v in obj.data.vertices:  # leafy lobes: bulges and hollows
        d = v.co.normalized()
        bump = abs(fbm(d * 2.6, 1.0, 2)) * 0.2 + abs(fbm(d * 7.0, 1.0, 1)) * 0.07  # rounded lobes
        v.co = d * (0.42 + bump)
        lumps.append(bump)

    def col(p, n):
        r = p.length
        c = 0.5 + 0.5 * min(1.0, max(0.0, (r - 0.42) / 0.2))  # dark in the hollows between lobes
        c += 0.08 * max(0.0, n.z)
        c += 0.1 * fbm(p, 16)  # leafy speckle
        return shade(max(0.5, min(1.0, c)))

    paint(obj, col)
    return obj


def bark():
    # A capsule (as THREE.CapsuleGeometry(0.5, 1)): round ends, ridges running along it.
    profile = [(0.0, -1.0)]
    for i in range(1, 5):
        a = (i / 5) * math.pi / 2
        profile.append((0.5 * math.sin(a), -0.5 - 0.5 * math.cos(a)))
    for i in range(7):
        profile.append((0.5, -0.5 + i / 6))
    for i in range(1, 5):
        a = (1 - i / 5) * math.pi / 2
        profile.append((0.5 * math.sin(a), 0.5 + 0.5 * math.cos(a)))
    profile.append((0.0, 1.0))
    obj = mesh_object("bark", lathe(profile, 14))
    for v in obj.data.vertices:
        r = math.hypot(v.co.x, v.co.y)
        if r < 1e-4:
            continue
        a = math.atan2(v.co.y, v.co.x)
        ridge = 0.5 + 0.5 * math.sin(a * 7 + v.co.z * 1.4 + fbm(v.co, 2) * 2)
        k = 1 + 0.07 * ridge + 0.04 * fbm(v.co * Vector((1, 1, 0.3)), 5)
        v.co.x *= k
        v.co.y *= k

    def col(p, n):
        a = math.atan2(p.y, p.x)
        ridge = 0.5 + 0.5 * math.sin(a * 7 + p.z * 1.4 + fbm(p, 2) * 2)
        c = 0.66 + 0.3 * ridge + 0.06 * fbm(p, 9)
        return shade(max(0.5, min(1.0, c)))

    paint(obj, col)
    return obj


def book():
    bm = _box(0.05, 1, cuts=9)
    obj = mesh_object("book", bm)
    bands = (-0.36, -0.3, 0.3, 0.36, 0.42)

    def band(z):
        return max((max(0.0, 1 - abs(z - b) / 0.025) for b in bands), default=0.0)

    for v in obj.data.vertices:  # raised bands across the spine (the faces along the wall)
        if abs(v.co.y) > 0.45:
            v.co.y *= 1 + 0.04 * band(v.co.z)

    def col(p, n):
        c = 0.84 + 0.1 * fbm(p, 6)
        c += 0.16 * band(p.z) if abs(p.y) > 0.45 else 0.0
        worn = max(0.0, max(abs(p.x) / 0.5, abs(p.z) / 0.5) - 0.9) * 6  # rubbed corners
        return shade(max(0.6, min(1.0, c + 0.1 * min(1.0, worn))))

    paint(obj, col)
    return obj


def slate():
    bm = _box(0.03, 1, cuts=4)
    obj = mesh_object("slate", bm)
    for v in obj.data.vertices:  # chipped: the edges bitten unevenly
        edge = max(abs(v.co.x) / 0.5, abs(v.co.z) / 0.5)
        if edge > 0.85:
            v.co.x -= 0.08 * max(0.0, fbm(v.co, 5)) * (1 if v.co.x > 0 else -1) * (abs(v.co.x) > 0.4)
            v.co.z -= 0.05 * max(0.0, fbm(v.co + Vector((0, 0, 7)), 5)) * (1 if v.co.z > 0 else -1)

    def col(p, n):
        layers = 0.5 + 0.5 * math.sin(p.z * 30 + fbm(p, 3) * 3)
        c = 0.78 + 0.12 * layers + 0.1 * fbm(p, 9)
        return shade(max(0.6, min(1.0, c)))

    paint(obj, col)
    return obj


def gear():
    # Built in Blender's frame with the gear's axis along Z (the unit cylinder's Y).
    teeth = 12
    bm = bmesh.new()
    outer, inner = [], []
    steps = teeth * 8
    for i in range(steps):
        a = i / steps * math.tau
        phase = (i % 8) / 8
        tooth = 1.0 if 0.125 <= phase < 0.5 else (0.0 if phase >= 0.625 else 0.5)
        r = 0.47 + 0.1 * (tooth if tooth != 0.5 else (0.6 if phase < 0.125 else 0.4))
        outer.append((r * math.cos(a), r * math.sin(a)))
        inner.append((0.36 * math.cos(a), 0.36 * math.sin(a)))
    h = 0.5
    rings = []
    for pts, z in ((outer, -h), (outer, h), (inner, h), (inner, -h)):
        rings.append([bm.verts.new((x, y, z)) for x, y in pts])
    for k in range(4):
        lo, hi = rings[k], rings[(k + 1) % 4]
        for i in range(steps):
            j = (i + 1) % steps
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    parts = [mesh_object("gear", bm, smooth=False)]
    hub = lathe([(0, -0.55), (0.13, -0.55), (0.13, 0.55), (0, 0.55)], 20)
    parts.append(mesh_object("hub", hub))
    for i in range(5):  # spokes, a little thinner than the rim
        a = i / 5 * math.tau
        sb = bmesh.new()
        bmesh.ops.create_cube(sb, size=1)
        for v in sb.verts:
            v.co = Vector((v.co.x * 0.26 + 0.245, v.co.y * 0.07, v.co.z * 0.7))
        bmesh.ops.rotate(sb, verts=sb.verts, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(a, 3, "Z"))
        parts.append(mesh_object("spoke", sb, smooth=False))
    from common import join

    obj = join(parts, "gear")
    # The kit's cylinder stands along Y; the gear's axis is Blender Z, which exports as Y. Done.

    def col(p, n):
        r = math.hypot(p.x, p.y)
        c = 0.72 + 0.12 * fbm(p, 8)
        if abs(n.z) > 0.7:
            c += 0.12  # the flat faces catch the light
            c -= 0.15 * max(0.0, 1 - abs(r - 0.36) / 0.03)  # a groove inside the rim
        if r > 0.5:
            c += 0.12  # worn bright tooth tips
        return shade(max(0.55, min(1.0, c)))

    paint(obj, col)
    return obj


def _stone_block(name, cx, cy, cz, sx, sy, sz, seed):
    """A rough block of stone centred at (cx, cy, cz): bevelled, lumpy, chipped at the corners."""
    bm = _box(0.12, 1)
    obj = mesh_object(name, bm)
    for v in obj.data.vertices:
        co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
        co += v.normal * 0.035 * fbm(co + Vector((seed, seed * 0.7, 0)), 5.5)
        v.co = co + Vector((cx, cy, cz))
    return obj


def masonry():
    """Courses of rough stone set in sunken mortar, filling the unit box (Z up in Blender)."""
    import random

    rng = random.Random(11)
    parts = []
    core = mesh_object("masonry-core", _box(0.02, 1))
    for v in core.data.vertices:
        v.co *= 0.93
    paint(core, lambda p, n: shade(0.42 + 0.05 * fbm(p, 9)))
    parts.append(core)
    courses = 5
    gap = 0.035
    h = 1 / courses
    for c in range(courses):
        z0 = -0.5 + c * h
        count = 2 if c % 2 == 0 else 3
        # Uneven joints, staggered course to course.
        cuts = sorted(rng.uniform(-0.25, 0.25) + (i + 1) / count - 0.5 for i in range(count - 1))
        edges = [-0.5, *cuts, 0.5]
        for i in range(count):
            x0, x1 = edges[i], edges[i + 1]
            out = rng.uniform(-0.012, 0.02)  # some stand proud, some sit back
            tilt = rng.uniform(0.0, 0.03)
            block = _stone_block(
                f"masonry-{c}-{i}",
                (x0 + x1) / 2,
                0,
                z0 + h / 2 - tilt / 2,
                (x1 - x0) - gap,
                1 + 2 * out,
                h - gap - tilt,
                c * 3.1 + i,
            )
            tone = rng.uniform(0.78, 1.0)

            def col(p, n, tone=tone):
                c_ = tone + 0.1 * fbm(p, 6)
                c_ += 0.07 * max(0.0, n.z)  # tops catch the sky
                c_ -= 0.16 * max(0.0, -0.25 - p.z)  # damp and dark low down
                return shade(max(0.5, min(1.0, c_)))

            paint(block, col)
            parts.append(block)
    return join(parts, "masonry")


def moss():
    """A cushion of moss over the unit box, drooping at its edges."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=10, y_segments=10, size=0.5)
    obj = mesh_object("moss", bm)
    me = obj.data
    import bmesh as _bm

    b = _bm.new()
    b.from_mesh(me)
    _bm.ops.solidify(b, geom=b.faces[:], thickness=1.0)
    b.to_mesh(me)
    b.free()
    for v in me.vertices:
        x, y = v.co.x, v.co.y
        edge = max(abs(x), abs(y)) * 2  # 0 centre, 1 rim
        top = v.co.z > -0.5
        lump = 0.5 + 0.5 * fbm(Vector((x, y, 0)), 5)
        if top:  # a domed cushion of round lumps, thinning towards its edge
            v.co.z = 0.5 - 0.7 * edge**2.5 + 0.45 * (lump - 0.5)
        else:
            v.co.z = -0.5 - 0.6 * max(0.0, edge - 0.75) * lump  # drapes over the wall's edge
        r = 1.04 + 0.05 * fbm(Vector((x, y, 1)), 4)
        v.co.x *= r
        v.co.y *= r

    def col(p, n):
        c = 0.78 + 0.22 * max(0.0, n.z) + 0.12 * fbm(p, 14)
        return shade(max(0.55, min(1.0, c)))

    paint(obj, col)
    return obj


def rubble():
    """A fallen chunk of the wall's stone."""
    obj = _stone_block("rubble", 0, 0, 0, 1, 1, 1, 4.2)
    for v in obj.data.vertices:
        v.co += v.normal * 0.06 * fbm(v.co, 3.0)

    def col(p, n):
        c = 0.84 + 0.12 * fbm(p, 6) + 0.08 * max(0.0, n.z)
        return shade(max(0.55, min(1.0, c)))

    paint(obj, col)
    return obj


def all_parts():
    return [brick(), plank(), clump(), bark(), book(), slate(), gear(), masonry(), moss(), rubble()]
