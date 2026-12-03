"""The Relics of Harmony (src/game/rendering/models/RelicModel.tsx), written into relic-parts.glb.

Each relic is built at r = 1 in the frame the game draws it in (the built-in model's group turns
are baked in), split into parts by how the game colours them:

    relic-<shape>-body    shading only: tinted by the relic's material (brass, porcelain, ...)
    relic-<shape>-trim    shading only: tinted by the material's trim colour
    relic-<shape>-detail  its own colours (a dial, a compass rose, a dancer, a rock)
    relic-<shape>-glass   see-through: the lantern's glass, the crystal's shards
    relic-<shape>-core    the small glowing Sunshard every relic holds

Shapes are written in game coordinates (Y up) with three.js's conventions (cylinders along Y,
tori round Z, Euler turns in XYZ order), then turned into Blender's frame on export, so the
numbers here can be checked against the built-in model line by line.

    python art/scripts/relics.py
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (bpy first: it makes bmesh importable)
import bmesh  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402

from common import fbm, mesh_object, paint, reset  # noqa: E402
import game_parts  # noqa: E402

SHAPES = [
    "watch",
    "acorn",
    "teacup",
    "gear",
    "bell",
    "key",
    "musicbox",
    "orrery",
    "lantern",
    "crystal",
    "compass",
    "thimble",
    "ball",
    "coin",
    "heart",
    "lens",
    "spectacles",
    "tag",
    "pin",
    "scroll",
    "sextant",
    "pendulum",
    "dial",
    "globe",
    "pebble",
    "shears",
    "trowel",
    "whistle",
    "quill",
    "inkwell",
    "teapot",
    "tin",
    "boat",
    "spring",
    "candle",
    "fork",
    "hand",
    "ring",
    "crown",
    "spool",
    "book",
    "star",
    "horn",
    "hammer",
    "weight",
    "wheel",
    "vane",
]

# ---------------------------------------------------------------------------------------------
# Primitives in game coordinates, as three.js builds them.


def _ring_faces(bm, rings, closed_loop=True):
    for lo, hi in zip(rings, rings[1:]):
        n = len(lo)
        for i in range(n if closed_loop else n - 1):
            j = (i + 1) % n
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))


def lathe_y(profile, segments=32):
    """(radius, y) points spun round Y. Ends on the axis are closed with fans."""
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, y, 0))])
        else:
            rings.append(
                [
                    bm.verts.new((r * math.sin(i / segments * math.tau), y, r * math.cos(i / segments * math.tau)))
                    for i in range(segments)
                ]
            )
    for lo, hi in zip(rings, rings[1:]):
        if len(lo) == 1 and len(hi) == 1:
            continue
        if len(lo) == 1:
            for i in range(segments):
                bm.faces.new((lo[0], hi[(i + 1) % segments], hi[i]))
        elif len(hi) == 1:
            for i in range(segments):
                bm.faces.new((lo[i], lo[(i + 1) % segments], hi[0]))
        else:
            for i in range(segments):
                j = (i + 1) % segments
                bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def cylinder(rt, rb, h, seg=32, bevel=0.0):
    """Along Y, centred; a little rounding on its rims when `bevel` is given."""
    b = min(bevel, h / 3, rt, rb) if bevel else 0
    if b:
        prof = [(0, -h / 2), (rb - b, -h / 2), (rb - b * 0.3, -h / 2 + b * 0.3), (rb, -h / 2 + b)]
        prof += [(rt, h / 2 - b), (rt - b * 0.3, h / 2 - b * 0.3), (rt - b, h / 2), (0, h / 2)]
    else:
        prof = [(0, -h / 2), (rb, -h / 2), (rt, h / 2), (0, h / 2)]
    return lathe_y(prof, seg)


def cone(r, h, seg=16):
    return lathe_y([(0, -h / 2), (r, -h / 2), (0, h / 2)], seg)


def box(w, h, d, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * w, v.co.y * h, v.co.z * d))
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, w / 3, h / 3, d / 3), segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    return bm


def sphere(r, seg=24, rings=16, theta0=0.0, theta1=math.pi, scale=(1, 1, 1)):
    """A sphere (or a band of one, theta from +Y as three.js measures it), closed at the axis."""
    prof = []
    for k in range(rings + 1):
        t = theta0 + (theta1 - theta0) * k / rings
        prof.append((r * math.sin(t), r * math.cos(t)))
    prof.reverse()  # bottom to top
    if prof[0][0] > 1e-6:
        prof.insert(0, (0, prof[0][1]))
    if prof[-1][0] > 1e-6:
        prof.append((0, prof[-1][1]))
    bm = lathe_y(prof, seg)
    for v in bm.verts:
        v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2]))
    return bm


def torus(R, r, rs=10, ts=32, arc=math.tau):
    """In the XY plane round Z, as three.js's TorusGeometry."""
    bm = bmesh.new()
    full = arc >= math.tau - 1e-6
    count = ts if full else ts + 1
    rings = []
    for i in range(count):
        u = i / ts * arc
        ring = []
        for j in range(rs):
            v = j / rs * math.tau
            x = (R + r * math.cos(v)) * math.cos(u)
            y = (R + r * math.cos(v)) * math.sin(u)
            z = r * math.sin(v)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for a in range(count if full else count - 1):
        lo, hi = rings[a], rings[(a + 1) % count]
        for j in range(rs):
            k = (j + 1) % rs
            bm.faces.new((lo[j], hi[j], hi[k], lo[k]))
    if not full:
        for ring in (rings[0], rings[-1]):
            bm.faces.new(ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def octahedron(r):
    bm = bmesh.new()
    pts = [(r, 0, 0), (-r, 0, 0), (0, r, 0), (0, -r, 0), (0, 0, r), (0, 0, -r)]
    vs = [bm.verts.new(p) for p in pts]
    for a in (0, 1):
        for b in (2, 3):
            for c in (4, 5):
                bm.faces.new((vs[a], vs[b], vs[c]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def rock(r, seed):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    for v in bm.verts:
        v.co *= 1 + 0.25 * fbm(v.co * 2.0 + Vector((seed, 0, 0)), 1.0, 2)
    return bm


# ---------------------------------------------------------------------------------------------
# Placing, as three.js does: position, then XYZ Euler turn, then scale; groups nest.


def mat(pos=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    s = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
    # three.js 'XYZ' is the matrix Rx * Ry * Rz: Z applied first, which Blender calls 'ZYX'.
    return Matrix.Translation(pos) @ Euler(rot, "ZYX").to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1))


class Relic:
    """Collects pieces by part, each placed under the current group transform."""

    def __init__(self, shape, prefix=None):
        self.shape = shape
        self.prefix = prefix or f"relic-{shape}"
        self.parts = {}

    def add(self, role, bm, m, shade=None):
        bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
        self.parts.setdefault(role, []).append((bm, shade))

    def objects(self):
        out = []
        to_blender = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        for role, pieces in self.parts.items():
            merged = bmesh.new()
            painted = []
            for bm, shade in pieces:
                bmesh.ops.transform(bm, matrix=to_blender, verts=bm.verts)
                # Smooth curves, crisp corners: edges bent more than 40 degrees stay sharp, so a
                # box or a gear tooth keeps flat faces while a cup's wall stays round.
                for face in bm.faces:
                    face.smooth = True
                for edge in bm.edges:
                    if len(edge.link_faces) == 2 and edge.calc_face_angle(0) > math.radians(40):
                        edge.smooth = False
                name = f"{self.prefix}-{role}-{len(painted)}"
                obj = mesh_object(name, bm, smooth=None)
                paint(obj, shade or SHADE.get(role, plain))
                painted.append(obj)
            merged.free()
            from common import join

            obj = join(painted, f"{self.prefix}-{role}") if len(painted) > 1 else painted[0]
            obj.name = obj.data.name = f"{self.prefix}-{role}"
            out.append(obj)
        return out


# ---------------------------------------------------------------------------------------------
# Shading: near white, darker in hollows and underneath, paler on top (Blender Z is up here).


def metal_shade(p, n):
    c = 0.86 + 0.12 * n.z + 0.05 * fbm(p, 9)
    return (min(1.0, c),) * 3


def plain(p, n):
    c = 0.9 + 0.08 * n.z + 0.03 * fbm(p, 7)
    return (min(1.0, c),) * 3


def flat(rgb):
    def f(p, n):
        k = 0.9 + 0.1 * max(0.0, n.z)
        return tuple(min(1.0, c * k) for c in rgb)

    return f


def srgb(hexs):
    from common import hex_rgb

    return hex_rgb(hexs)


SHADE = {"body": metal_shade, "trim": metal_shade, "glass": plain, "core": lambda p, n: (1, 1, 1)}

DIAL = srgb("#f8f0dc")
INK = srgb("#2a2018")
CREAM = srgb("#f0e6cc")
RED = srgb("#b8281e")
DARK = srgb("#2a2a30")
STEM = srgb("#5a3a1c")
PINK = srgb("#f8e8e8")
PLATE = srgb("#d8c08a")
STONE = srgb("#6a6070")

# ---------------------------------------------------------------------------------------------
# The relics, each following its built-in model in RelicModel.tsx.


def watch():
    R = Relic("watch")
    g = mat(rot=(-math.pi / 2 + 0.5, 0, 0))
    # A case with a rounded back and a knurled edge.
    case = lathe_y([(0, -0.15), (0.8, -0.15), (0.96, -0.11), (1.0, -0.04), (1.0, 0.1), (0.95, 0.15), (0, 0.15)], 48)
    for v in case.verts:
        r = math.hypot(v.co.x, v.co.z)
        if r > 0.97 and abs(v.co.y) < 0.09:
            a = math.atan2(v.co.x, v.co.z)
            k = 1 + 0.015 * math.cos(a * 48)
            v.co.x *= k
            v.co.z *= k
    R.add("body", case, g)
    R.add("trim", torus(0.92, 0.08, 10, 48), g @ mat((0, 0.16, 0), (math.pi / 2, 0, 0)))
    R.add("detail", cylinder(0.84, 0.84, 0.012, 48), g @ mat((0, 0.155, 0)), flat(DIAL))
    for i in range(12):
        a = i / 12 * math.tau
        long = i % 3 == 0
        R.add("detail", box(0.05 if long else 0.035, 0.012, 0.16 if long else 0.1), g @ mat((math.sin(a) * 0.7, 0.168, math.cos(a) * 0.7), (0, a, 0)), flat(INK))
    R.add("detail", box(0.045, 0.012, 0.55), g @ mat((0.15, 0.175, -0.1), (0, 0.9, 0)), flat(INK))
    R.add("detail", box(0.035, 0.012, 0.36), g @ mat((-0.1, 0.178, 0.08), (0, -0.7, 0)), flat(INK))
    crown = cylinder(0.12, 0.12, 0.25, 16, bevel=0.03)
    R.add("trim", crown, g @ mat((0, 0, 1.12), (math.pi / 2, 0, 0)))
    R.add("trim", cylinder(0.16, 0.16, 0.08, 20, bevel=0.02), g @ mat((0, 0, 1.22), (math.pi / 2, 0, 0)))
    R.add("body", torus(0.2, 0.05, 8, 24), g @ mat((0, 0, 1.43), (math.pi / 2, 0, 0)))
    R.add("core", octahedron(0.16), g @ mat((0, 0.22, 0)))
    return R


def acorn():
    R = Relic("acorn")
    nut = sphere(0.75, 32, 20, scale=(1, 1.2, 1))
    for v in nut.verts:  # a pointed tip and faint lengthwise ridges
        if v.co.y < -0.6:
            v.co.y -= (abs(v.co.y) - 0.6) * 0.6
    R.add("body", nut, mat((0, -0.1, 0)))
    cap = sphere(0.82, 32, 12, 0, math.pi / 2)
    R.add("trim", cap, mat((0, 0.5, 0)))
    # Scales in rings over the cap.
    for ring, (count, theta) in enumerate(((14, 1.25), (12, 0.95), (9, 0.62), (5, 0.32))):
        for i in range(count):
            a = (i + ring * 0.5) / count * math.tau
            r = 0.82 * math.sin(theta)
            y = 0.5 + 0.82 * math.cos(theta)
            sc = sphere(0.15 - ring * 0.02, 6, 4, scale=(1, 0.45, 1.3))
            R.add("trim", sc, mat((math.sin(a) * r, y, math.cos(a) * r), (0, a, 0)) @ mat(rot=(-(theta), 0, 0)))
    stem = cylinder(0.06, 0.1, 0.4, 10, bevel=0.02)
    for v in stem.verts:
        v.co.x += 0.05 * (v.co.y + 0.2) ** 2
    R.add("detail", stem, mat((0, 1.25, 0), (0, 0, 0.3)), flat(STEM))
    R.add("core", octahedron(0.2), mat((0, -0.3, 0.62)))
    return R


def teacup():
    R = Relic("teacup")
    g = mat((0, -0.45, 0))
    saucer = lathe_y([(0, 0.02), (0.9, 0.02), (1.0, 0.05), (1.15, 0.1), (1.12, 0.12), (0.95, 0.08), (0.5, 0.08), (0, 0.08)], 48)
    R.add("body", saucer, g)
    cup = lathe_y([(0, 0), (0.45, 0), (0.55, 0.1), (0.82, 0.55), (0.92, 0.95), (0.89, 0.98), (0.86, 0.95), (0.76, 0.58), (0.0, 0.12)], 48)
    R.add("body", cup, g @ mat((0, 0.1, 0)))
    R.add("trim", torus(0.88, 0.035, 6, 48), g @ mat((0, 0.95, 0), (math.pi / 2, 0, 0)))
    R.add("trim", torus(0.6, 0.025, 6, 40), g @ mat((0, 0.32, 0), (math.pi / 2, 0, 0)))
    R.add("body", torus(0.25, 0.07, 10, 20, math.pi * 1.4), g @ mat((0.95, 0.55, 0), (0, 0, -0.7 * math.pi + math.pi * 0.2)))
    R.add("core", octahedron(0.22), g @ mat((0, 0.42, 0)))
    return R


def gear_profile(teeth, root, tip, inner, thick):
    """A solid gear, extruded along Y: trapezoid teeth round a rim, a hole in the middle."""
    bm = bmesh.new()
    outer = []
    steps = teeth * 4
    for i in range(steps):
        a = i / steps * math.tau
        phase = i % 4
        r = tip if phase in (1, 2) else root
        a += (0.18 if phase == 1 else -0.18 if phase == 2 else 0) * (math.tau / teeth) / 4
        outer.append((r * math.cos(a), r * math.sin(a)))
    hole = [(inner * math.cos(i / steps * math.tau), inner * math.sin(i / steps * math.tau)) for i in range(steps)]
    rings = []
    for y in (-thick / 2, thick / 2):
        rings.append([bm.verts.new((x, y, z)) for x, z in outer])
        rings.append([bm.verts.new((x, y, z)) for x, z in hole])
    o0, h0, o1, h1 = rings
    n = steps
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((o0[i], o0[j], o1[j], o1[i]))  # outer wall
        bm.faces.new((h0[j], h0[i], h1[i], h1[j]))  # hole wall
        bm.faces.new((o0[j], o0[i], h0[i], h0[j]))  # bottom
        bm.faces.new((o1[i], o1[j], h1[j], h1[i]))  # top
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def gear():
    R = Relic("gear")
    g = mat(rot=(math.pi / 2 - 0.4, 0, 0))
    # The built-in gear is a torus in XY with teeth round it, facing Z: an extruded gear along
    # Y, turned to face Z, takes its place.
    face_z = mat(rot=(math.pi / 2, 0, 0))
    R.add("body", gear_profile(12, 0.9, 1.12, 0.52, 0.34), g @ face_z)
    for i in range(3):
        R.add("trim", box(1.12, 0.12, 0.14, bevel=0.02), g @ mat(rot=(0, 0, i * math.pi / 3)))
    R.add("trim", cylinder(0.22, 0.22, 0.34, 20, bevel=0.04), g @ mat(rot=(math.pi / 2, 0, 0)))
    R.add("trim", cylinder(0.1, 0.1, 0.4, 12), g @ mat(rot=(math.pi / 2, 0, 0)))
    R.add("core", octahedron(0.18), g @ mat((0, 0, 0.2)))
    return R


def bell():
    R = Relic("bell")
    g = mat((0, -0.55, 0), (0, 0, 0.15))
    # One closed wall: down the inside from the crown, round the lip, up the outside.
    inside = [(0, 1.1), (0.46, 0.96), (0.56, 0.68), (0.66, 0.3), (0.85, 0.02)]
    outside = [(0.95, 0), (0.98, 0.04), (0.9, 0.1), (0.72, 0.3), (0.62, 0.68), (0.52, 1.0), (0.3, 1.12), (0, 1.18)]
    R.add("body", lathe_y(inside + outside, 40), g)
    R.add("trim", torus(0.92, 0.06, 8, 40), g @ mat((0, 0.08, 0), (math.pi / 2, 0, 0)))
    R.add("trim", torus(0.56, 0.035, 6, 32), g @ mat((0, 0.82, 0), (math.pi / 2, 0, 0)))
    R.add("trim", torus(0.18, 0.06, 8, 20), g @ mat((0, 1.32, 0)))
    R.add("trim", cylinder(0.03, 0.03, 1.04, 6), g @ mat((0, 0.6, 0)))
    R.add("trim", sphere(0.09, 10, 8), g @ mat((0, 0.08, 0)))
    R.add("core", octahedron(0.2), g @ mat((0, 0.12, 0)))
    return R


def key():
    R = Relic("key")
    g = mat(rot=(math.pi / 2 - 0.3, 0, 0.5))
    R.add("body", torus(0.38, 0.1, 10, 32), g @ mat((0, 0.75, 0)))
    R.add("trim", torus(0.2, 0.04, 6, 4), g @ mat((0, 0.75, 0)))
    for i in range(4):  # little petals of filigree
        a = i * math.pi / 2
        R.add("trim", sphere(0.06, 8, 6), g @ mat((math.cos(a) * 0.28, 0.75 + math.sin(a) * 0.28, 0)))
    R.add("body", cylinder(0.09, 0.09, 1.5, 12, bevel=0.02), g @ mat((0, -0.2, 0)))
    R.add("body", cylinder(0.13, 0.13, 0.1, 14, bevel=0.03), g @ mat((0, 0.3, 0)))
    for i in range(2):
        R.add("trim", box(0.3, 0.12, 0.08, bevel=0.015), g @ mat((0.18, -(0.65 + i * 0.22), 0)))
    R.add("trim", box(0.12, 0.08, 0.08, bevel=0.01), g @ mat((0.3, -0.76, 0)))
    R.add("core", octahedron(0.17), g @ mat((0, 0.75, 0)))
    return R


def musicbox():
    R = Relic("musicbox")
    g = mat((0, -0.2, 0))
    R.add("body", box(1.5, 0.8, 1.0, bevel=0.05), g)
    R.add("trim", box(1.54, 0.08, 1.04, bevel=0.02), g @ mat((0, -0.36, 0)))
    R.add("trim", box(1.54, 0.05, 1.04, bevel=0.015), g @ mat((0, 0.36, 0)))
    for sx in (-1, 1):  # brass corners
        for sz in (-1, 1):
            R.add("trim", box(0.1, 0.84, 0.1, bevel=0.02), g @ mat((sx * 0.74, 0, sz * 0.49)))
    lid = g @ mat((0, 0.4, -0.5), (-1.1, 0, 0))
    R.add("body", box(1.52, 0.1, 1.0, bevel=0.03), lid @ mat((0, 0, 0.5)))
    R.add("detail", box(1.2, 0.02, 0.7), lid @ mat((0, 0.06, 0.5)), flat(PLATE))
    R.add("trim", cylinder(0.04, 0.04, 0.25, 6), g @ mat((0.8, 0, 0), (0, 0, math.pi / 2)))
    R.add("trim", box(0.05, 0.3, 0.05), g @ mat((0.92, 0.1, 0)))
    R.add("trim", sphere(0.05, 8, 6), g @ mat((0.92, 0.26, 0)))
    # The dancer: a skirt, a body and a head on her spindle.
    R.add("detail", cone(0.14, 0.3, 14), g @ mat((0, 0.55, 0)), flat(PINK))
    R.add("detail", cylinder(0.02, 0.02, 0.12, 6), g @ mat((0, 0.42, 0)), flat(PLATE))
    R.add("detail", cylinder(0.035, 0.05, 0.14, 8), g @ mat((0, 0.75, 0)), flat(PINK))
    R.add("detail", sphere(0.05, 10, 6), g @ mat((0, 0.88, 0)), flat(PINK))
    R.add("core", octahedron(0.1), g @ mat((0, 0.72, 0.06)))
    return R


def orrery():
    R = Relic("orrery")
    R.add("trim", cylinder(0.45, 0.6, 0.18, 32, bevel=0.03), mat((0, -0.62, 0)))
    R.add("trim", cylinder(0.05, 0.05, 0.6, 8), mat((0, -0.3, 0)))
    rings = [mat(rot=(0.5 + i * 0.5, i * 1.1, 0.2 * i)) for i in range(3)]
    for i, ring in enumerate(rings):
        R.add("body", torus(0.55 + i * 0.18, 0.035, 6, 48), ring)
    for i, u in ((2, 0.8), (1, 3.5)):  # a planet on each of the outer two rings
        R0 = 0.55 + i * 0.18
        R.add("trim", sphere(0.1, 12, 8), rings[i] @ mat((R0 * math.cos(u), R0 * math.sin(u), 0)))
    R.add("core", octahedron(0.26), mat())
    return R


def lantern():
    R = Relic("lantern")
    g = mat((0, -0.2, 0))
    R.add("trim", cylinder(0.5, 0.55, 0.15, 6, bevel=0.02), g @ mat((0, -0.5, 0)))
    R.add("trim", cone(0.55, 0.4, 6), g @ mat((0, 0.62, 0)))
    R.add("trim", cylinder(0.56, 0.56, 0.05, 6), g @ mat((0, 0.44, 0)))
    for i in range(6):
        a = i / 6 * math.tau
        R.add("trim", cylinder(0.04, 0.04, 1.0, 6), g @ mat((math.sin(a) * 0.45, 0.05, math.cos(a) * 0.45)))
    R.add("glass", cylinder(0.42, 0.42, 0.95, 6), g @ mat((0, 0.05, 0)))
    R.add("trim", torus(0.15, 0.04, 6, 16), g @ mat((0, 0.95, 0)))
    R.add("trim", sphere(0.06, 8, 6), g @ mat((0, 0.84, 0)))
    R.add("core", octahedron(0.26), g @ mat((0, 0.05, 0)))
    return R


def crystal():
    R = Relic("crystal")
    g = mat((0, -0.4, 0))
    base = rock(0.6, 3.0)
    R.add("detail", base, g @ mat((0, -0.05, 0), scale=(1, 0.35, 1)), flat(STONE))
    for i, (x, z, tilt, height) in enumerate(((0, 0, 0, 1.3), (0.35, 0.3, 0.3, 0.8), (-0.3, -0.2, -0.4, 0.9), (0.1, 0.4, -0.5, 0.6))):
        # A hexagonal prism with a pointed tip, as a real crystal grows, in the cone's place.
        h = height
        shard = lathe_y([(0, -h / 2), (0.2, -h / 2), (0.22, h * 0.15), (0, h / 2)], 6)
        R.add("glass", shard, g @ mat((x, h * 0.5, z), (tilt, i, -tilt)))
    R.add("core", octahedron(0.18), g @ mat((0, 0.3, 0)))
    return R


def compass():
    R = Relic("compass")
    g = mat(rot=(-0.5, 0, 0))
    R.add("body", cylinder(0.9, 0.95, 0.25, 48, bevel=0.05), g)
    R.add("detail", cylinder(0.78, 0.78, 0.012, 48), g @ mat((0, 0.13, 0)), flat(CREAM))
    for i in range(16):  # tick marks round the card
        a = i / 16 * math.tau
        R.add("detail", box(0.025, 0.01, 0.08 if i % 4 else 0.13), g @ mat((math.sin(a) * 0.68, 0.138, math.cos(a) * 0.68), (0, a, 0)), flat(INK))
    for i in range(4):
        R.add("detail", cone(0.1, 1.2, 4), g @ mat((0, 0.14, 0), (-math.pi / 2, 0, i * math.pi / 2)), flat(RED if i == 0 else DARK))
    R.add("trim", torus(0.82, 0.06, 8, 48), g @ mat((0, 0.14, 0), (math.pi / 2, 0, 0)))
    R.add("trim", cylinder(0.12, 0.12, 0.15, 14, bevel=0.03), g @ mat((0, 0, 0.98), (math.pi / 2, 0, 0)))
    R.add("trim", torus(0.12, 0.035, 6, 16), g @ mat((0, 0, 1.17), (math.pi / 2, 0, 0)))
    R.add("core", octahedron(0.14), g @ mat((0, 0.24, 0)))
    return R


def thimble():
    R = Relic("thimble")
    g = mat((0, -0.55, 0))
    # Body and domed top in one, with rows of dimples pressed into it (shading, and a dent).
    # Rings every 0.04 and 48 around, so each dimple of the 16-round grid lands on a vertex.
    prof = [(0, 0), (0.68, 0)]
    for k in range(1, 26):
        prof.append((0.68 - 0.13 * k / 25, k / 25))
    for k in range(1, 7):
        t = k / 6 * math.pi / 2
        prof.append((0.55 * math.cos(t), 1.0 + 0.25 * math.sin(t)))
    prof.append((0, 1.25))
    body = lathe_y(prof, 48)

    def dimple(p):
        # p in the thimble's own frame, its base at y = 0
        if not 0.14 < p.y < 0.98:
            return 0.0
        row = (p.y - 0.16) / 0.12
        col = math.atan2(p.x, p.z) / math.tau * 16
        d = math.hypot(row - round(row), col - round(col))
        return 1.0 if d < 0.2 else 0.0

    for v in body.verts:
        k = dimple(v.co)
        if k:
            v.co -= Vector((v.co.x, 0, v.co.z)).normalized() * 0.03 * k

    def dimpled(p, n):
        # Back from Blender's frame to the thimble's own (it sits 0.55 down).
        k = dimple(Vector((p.x, p.z + 0.55, -p.y)))
        c = 0.95 + 0.05 * n.z - 0.45 * k
        return (max(0.0, min(1.0, c)),) * 3

    R.add("body", body, g, dimpled)
    R.add("trim", torus(0.68, 0.06, 8, 40), g @ mat((0, 0.05, 0), (math.pi / 2, 0, 0)))
    R.add("core", octahedron(0.2), g @ mat((0, 1.25, 0)))
    return R


# ---------------------------------------------------------------------------------------------
# The rest of the cabinet: a shape for each kind of thing the relics are, so a whistle looks
# like a whistle and a coin like a coin. These have no built-in twin; on low graphics the game
# draws the nearest of the twelve above instead (BASE_SHAPE in relicShapes.ts).

WOOD = srgb("#7a5232")
GREEN = srgb("#4f8a46")
WHITE = srgb("#f8f8f4")


def prism(outline, thick):
    """A flat shape extruded along Y, its caps fanned from the middle (star-shaped outlines)."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, -thick / 2, z)) for x, z in outline]
    hi = [bm.verts.new((x, thick / 2, z)) for x, z in outline]
    c0 = bm.verts.new((0, -thick / 2, 0))
    c1 = bm.verts.new((0, thick / 2, 0))
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        bm.faces.new((c0, lo[j], lo[i]))
        bm.faces.new((c1, hi[i], hi[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


FACE = mat(rot=(math.pi / 2 - 0.35, 0, 0))  # a flat thing stood up, leaning back a little


def ball():
    R = Relic("ball")
    R.add("body", sphere(0.85, 24, 14), mat())
    R.add("trim", torus(0.86, 0.06, 6, 28), mat(rot=(0, 0, 0.4)))
    R.add("trim", torus(0.86, 0.04, 6, 28), mat(rot=(math.pi / 2, 0.5, 0)))
    R.add("core", octahedron(0.16), mat((0, 0.2, 0.8)))
    return R


def coin():
    R = Relic("coin")
    g = FACE
    R.add("body", cylinder(0.92, 0.92, 0.16, 32, bevel=0.03), g)
    for y in (-0.08, 0.08):
        R.add("trim", torus(0.88, 0.05, 6, 28), g @ mat((0, y, 0), (math.pi / 2, 0, 0)))
    pts = []
    for i in range(16):  # a stamped sunburst
        a = i / 16 * math.tau
        r = 0.6 if i % 2 == 0 else 0.3
        pts.append((math.sin(a) * r, math.cos(a) * r))
    R.add("trim", prism(pts, 0.04), g @ mat((0, 0.1, 0)))
    R.add("core", octahedron(0.14), g @ mat((0, 0.16, 0)))
    return R


def heart():
    R = Relic("heart")
    g = FACE @ mat(rot=(-math.pi / 2, 0, 0))  # its face to the front
    pts = []
    for i in range(48):
        t = i / 48 * math.tau
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x / 17, -y / 17 + 0.1))
    body = prism(pts, 0.4)
    for v in body.verts:  # puffed in the middle, thin at the rim
        r = math.hypot(v.co.x, v.co.z)
        v.co.y *= max(0.25, 1.2 - r)
    R.add("body", body, mat(rot=(-0.35, 0, 0)) @ mat(rot=(math.pi / 2, 0, 0)))
    R.add("trim", torus(0.14, 0.04, 6, 16), mat((0, 0.95, -0.25)))
    R.add("core", octahedron(0.18), mat((0, 0.1, 0.25)))
    del g
    return R


def lens():
    R = Relic("lens")
    g = mat(rot=(0, 0, 0.5))
    R.add("trim", torus(0.6, 0.08, 6, 28), g @ mat((0, 0.35, 0), (-0.35, 0, 0)))
    R.add("glass", cylinder(0.56, 0.56, 0.06, 28), g @ mat((0, 0.35, 0), (math.pi / 2 - 0.35, 0, 0)))
    R.add("trim", cylinder(0.08, 0.1, 0.2, 12), g @ mat((0, -0.33, 0)))
    R.add("detail", cylinder(0.1, 0.12, 0.75, 12, bevel=0.03), g @ mat((0, -0.75, 0)), flat(WOOD))
    R.add("core", octahedron(0.14), g @ mat((0, 0.35, 0.05)))
    return R


def spectacles():
    R = Relic("spectacles")
    g = mat(rot=(-0.35, 0, 0))
    for sx in (-1, 1):
        R.add("trim", torus(0.36, 0.05, 6, 28), g @ mat((sx * 0.48, 0, 0)))
        R.add("glass", cylinder(0.33, 0.33, 0.03, 32), g @ mat((sx * 0.48, 0, 0), (math.pi / 2, 0, 0)))
        R.add("body", box(0.06, 0.06, 0.9), g @ mat((sx * 0.84, 0.05, -0.45), (0, sx * 0.15, 0)))
    R.add("body", torus(0.14, 0.04, 6, 16, math.pi), g @ mat((0, 0.05, 0)))
    R.add("core", octahedron(0.12), g @ mat((0, 0.24, 0)))
    return R


def tag():
    R = Relic("tag")
    g = FACE
    outline = [(-0.55, -0.4), (0.4, -0.4), (0.65, -0.15), (0.65, 0.15), (0.4, 0.4), (-0.55, 0.4)]
    R.add("body", prism([(x, z) for x, z in outline], 0.06), g)
    R.add("trim", torus(0.09, 0.03, 6, 16), g @ mat((0.45, 0.03, 0), (math.pi / 2, 0, 0)))
    for i in range(3):
        R.add("detail", box(0.6 - i * 0.12, 0.01, 0.05), g @ mat((-0.15, 0.04, -0.2 + i * 0.18)), flat(INK))
    R.add("detail", torus(0.3, 0.015, 4, 24, math.pi * 1.4), g @ mat((0.8, 0, 0), (math.pi / 2, 0, -1.2)), flat(CREAM))
    R.add("core", octahedron(0.1), g @ mat((-0.35, 0.06, 0.15)))
    return R


def pin():
    R = Relic("pin")
    g = mat(rot=(0, 0, 0.35))
    R.add("trim", cylinder(0.035, 0.005, 1.5, 8), g @ mat((0, -0.35, 0)))
    R.add("body", sphere(0.32, 24, 16), g @ mat((0, 0.6, 0)))
    R.add("trim", torus(0.22, 0.03, 6, 24), g @ mat((0, 0.36, 0), (math.pi / 2, 0, 0)))
    R.add("core", octahedron(0.12), g @ mat((0, 0.62, 0.28)))
    return R


def scroll():
    R = Relic("scroll")
    g = mat(rot=(0, 0.4, math.pi / 2))
    R.add("detail", cylinder(0.32, 0.32, 1.5, 24), g, flat(CREAM))
    R.add("detail", box(0.02, 0.9, 1.3), g @ mat((0.0, 0, 0.6), (0, math.pi / 2, 0)) @ mat((0, 0, 0)), flat(CREAM))
    for y in (-0.82, 0.82):
        R.add("trim", cylinder(0.12, 0.12, 0.14, 12, bevel=0.03), g @ mat((0, y, 0)))
        R.add("trim", sphere(0.1, 10, 8), g @ mat((0, y * 1.12, 0)))
    R.add("detail", torus(0.34, 0.04, 6, 24), g @ mat((0, 0.2, 0), (math.pi / 2, 0, 0)), flat(RED))
    R.add("core", octahedron(0.12), g @ mat((0.36, 0.2, 0)))
    return R


def sextant():
    R = Relic("sextant")
    g = mat((0, 0.1, 0), (-0.35, 0, 0))
    R.add("body", torus(1.0, 0.06, 6, 24, math.pi / 3), g @ mat((0, 0.5, 0), (0, 0, -math.pi / 2 - math.pi / 6)))
    for a in (-math.pi / 6, math.pi / 6):
        R.add("trim", box(0.08, 1.0, 0.06), g @ mat((math.sin(a) * 0.5, 0, 0), (0, 0, a)) @ mat((0, 0, 0)))
    R.add("trim", box(0.06, 1.05, 0.06), g @ mat((0, 0.02, 0.04), (0, 0, 0.12)))
    R.add("trim", cylinder(0.08, 0.1, 0.7, 14), g @ mat((0, 0.45, 0.2), (0, 0, math.pi / 2)))
    R.add("detail", box(0.25, 0.3, 0.03), g @ mat((0, 0.45, 0.05)), flat(srgb("#cfe8ff")))
    R.add("core", octahedron(0.12), g @ mat((0, 0.48, 0.12)))
    return R


def pendulum():
    R = Relic("pendulum")
    g = mat(rot=(0, 0, 0.2))
    R.add("trim", cylinder(0.03, 0.03, 1.4, 8), g @ mat((0, 0.25, 0)))
    bob = lathe_y([(0, -0.12), (0.4, -0.06), (0.55, 0), (0.4, 0.06), (0, 0.12)], 28)
    R.add("body", bob, g @ mat((0, -0.55, 0), (math.pi / 2 - 0.35, 0, 0)))
    R.add("trim", torus(0.5, 0.03, 6, 28), g @ mat((0, -0.55, 0), (-0.35, 0, 0)))
    R.add("trim", torus(0.12, 0.03, 6, 16), g @ mat((0, 1.02, 0)))
    R.add("core", octahedron(0.14), g @ mat((0, -0.5, 0.15)))
    return R


def dial():
    R = Relic("dial")
    g = FACE
    R.add("body", cylinder(0.95, 1.0, 0.14, 32, bevel=0.03), g)
    R.add("detail", cylinder(0.82, 0.82, 0.012, 32), g @ mat((0, 0.075, 0)), flat(DIAL))
    for i in range(12):
        a = i / 12 * math.tau
        R.add("detail", box(0.07, 0.012, 0.16), g @ mat((math.sin(a) * 0.68, 0.085, math.cos(a) * 0.68), (0, a, 0)), flat(INK))
    R.add("detail", box(0.05, 0.012, 0.5), g @ mat((0.12, 0.095, 0.15), (0, 0.6, 0)), flat(INK))
    R.add("detail", box(0.04, 0.012, 0.65), g @ mat((-0.18, 0.098, 0.18), (0, -0.9, 0)), flat(INK))
    R.add("trim", torus(0.85, 0.05, 6, 28), g @ mat((0, 0.08, 0), (math.pi / 2, 0, 0)))
    R.add("trim", cylinder(0.07, 0.07, 0.06, 12), g @ mat((0, 0.1, 0)))
    R.add("core", octahedron(0.12), g @ mat((0, 0.16, 0)))
    return R


def globe():
    R = Relic("globe")
    R.add("body", lathe_y([(0, -0.95), (0.7, -0.95), (0.62, -0.7), (0.5, -0.55), (0, -0.55)], 28), mat())
    R.add("trim", torus(0.66, 0.05, 6, 28), mat((0, -0.75, 0), (math.pi / 2, 0, 0)))
    R.add("glass", sphere(0.7, 24, 14), mat((0, 0.1, 0)))
    R.add("detail", cylinder(0.5, 0.5, 0.06, 32), mat((0, -0.5, 0)), flat(WHITE))
    R.add("detail", cone(0.22, 0.6, 10), mat((0.12, -0.15, 0)), flat(GREEN))
    R.add("detail", cylinder(0.04, 0.04, 0.12, 6), mat((0.12, -0.5, 0)), flat(STEM))
    R.add("core", octahedron(0.12), mat((-0.2, -0.3, 0.15)))
    return R


def pebble():
    R = Relic("pebble")
    R.add("body", rock(0.85, 7.0), mat(scale=(1.1, 0.7, 0.9)))
    R.add("trim", torus(0.35, 0.05, 6, 24), mat((0.1, 0.45, 0.1), (math.pi / 2 - 0.2, 0, 0)))
    R.add("core", octahedron(0.2), mat((0.1, 0.55, 0.1)))
    return R


def shears():
    R = Relic("shears")
    g = FACE
    for side in (-1, 1):
        blade = prism([(-0.08, 0.0), (0.08, 0.0), (0.03, 1.2), (-0.02, 1.2)], 0.05)
        R.add("body", blade, g @ mat((0, side * 0.03, 0), (0, side * 0.25, 0)) @ mat((0, 0, -0.1)))
        R.add("trim", torus(0.2, 0.05, 6, 24), g @ mat((side * 0.25, 0, -0.55), (math.pi / 2, 0, 0)))
        R.add("trim", box(0.06, 0.05, 0.45), g @ mat((side * 0.12, 0, -0.25), (0, -side * 0.45, 0)))
    R.add("trim", cylinder(0.07, 0.07, 0.14, 12), g)
    R.add("core", octahedron(0.1), g @ mat((0, 0.1, 0)))
    return R


def trowel():
    R = Relic("trowel")
    g = mat(rot=(0.3, 0, 0.6))
    blade = sphere(0.5, 24, 12, 0, math.pi / 2, scale=(0.9, 0.25, 1.5))
    R.add("body", blade, g @ mat((0, 0.4, 0), (math.pi / 2, 0, 0)))
    R.add("trim", cylinder(0.05, 0.05, 0.4, 8), g @ mat((0, -0.15, 0)))
    R.add("trim", cylinder(0.12, 0.12, 0.08, 14), g @ mat((0, -0.37, 0)))
    R.add("detail", cylinder(0.11, 0.13, 0.6, 14, bevel=0.04), g @ mat((0, -0.72, 0)), flat(WOOD))
    R.add("core", octahedron(0.12), g @ mat((0, 0.5, 0.15)))
    return R


def whistle():
    R = Relic("whistle")
    g = mat(rot=(0, 0.5, 0.15))
    R.add("body", cylinder(0.34, 0.34, 1.0, 24, bevel=0.05), g @ mat(rot=(0, 0, math.pi / 2)))
    R.add("body", box(0.6, 0.22, 0.4, bevel=0.04), g @ mat((-0.7, -0.05, 0)))
    R.add("detail", box(0.2, 0.02, 0.18), g @ mat((-0.2, 0.34, 0)), flat(DARK))
    R.add("trim", torus(0.35, 0.04, 6, 24), g @ mat((0.5, 0, 0), (0, math.pi / 2, 0)))
    R.add("trim", torus(0.14, 0.03, 6, 16), g @ mat((0.25, 0.45, 0), (0, math.pi / 2, 0)))
    R.add("core", octahedron(0.12), g @ mat((0.52, 0, 0)))
    return R


def quill():
    R = Relic("quill")
    g = mat(rot=(0, 0, -0.5))
    vane = sphere(0.5, 20, 16, scale=(0.5, 2.2, 0.06))
    for v in vane.verts:  # the feather curls a little and narrows to its tip
        v.co.x += 0.08 * (v.co.y / 1.1) ** 2
    R.add("detail", vane, g @ mat((0.05, 0.3, 0)), flat(CREAM))
    R.add("trim", cylinder(0.025, 0.035, 2.2, 8), g @ mat((0, 0.1, 0)))
    R.add("body", cone(0.05, 0.3, 8), g @ mat((0, -1.1, 0), (math.pi, 0, 0)))
    R.add("core", octahedron(0.1), g @ mat((0, 0.2, 0.06)))
    return R


def inkwell():
    R = Relic("inkwell")
    g = mat((0, -0.3, 0))
    R.add("body", lathe_y([(0, -0.4), (0.7, -0.4), (0.75, -0.3), (0.7, 0.1), (0.35, 0.25), (0.3, 0.4), (0, 0.4)], 8), g)
    R.add("trim", cylinder(0.34, 0.34, 0.1, 20, bevel=0.02), g @ mat((0, 0.42, 0)))
    R.add("detail", cylinder(0.25, 0.25, 0.02, 20), g @ mat((0, 0.48, 0)), flat(DARK))
    R.add("detail", sphere(0.3, 12, 10, scale=(0.4, 2.4, 0.06)), g @ mat((0.25, 1.25, 0), (0, 0, -0.35)), flat(CREAM))
    R.add("trim", cylinder(0.02, 0.02, 1.0, 6), g @ mat((0.15, 1.0, 0), (0, 0, -0.35)))
    R.add("core", octahedron(0.12), g @ mat((0, 0.0, 0.72)))
    return R


def teapot():
    R = Relic("teapot")
    g = mat((0, -0.3, 0))
    R.add("body", sphere(0.65, 24, 14, scale=(1.1, 0.85, 1.1)), g)
    R.add("body", cylinder(0.08, 0.16, 0.7, 12), g @ mat((0.8, 0.2, 0), (0, 0, -0.8)))
    R.add("body", torus(0.3, 0.06, 6, 20, math.pi * 1.3), g @ mat((-0.72, 0.1, 0), (0, 0, math.pi * 0.35)))
    R.add("trim", lathe_y([(0, 0), (0.4, 0), (0.35, 0.1), (0.1, 0.15), (0, 0.15)], 24), g @ mat((0, 0.52, 0)))
    R.add("trim", sphere(0.09, 10, 8), g @ mat((0, 0.72, 0)))
    R.add("trim", torus(0.7, 0.04, 6, 28), g @ mat((0, 0.0, 0), (math.pi / 2, 0, 0)))
    R.add("core", octahedron(0.14), g @ mat((0, 0.1, 0.72)))
    return R


def tin():
    R = Relic("tin")
    g = mat((0, -0.2, 0), (0.25, 0, 0))
    R.add("body", cylinder(0.7, 0.7, 0.9, 28), g)
    for y in (-0.45, 0.45):
        R.add("trim", torus(0.7, 0.05, 6, 28), g @ mat((0, y, 0), (math.pi / 2, 0, 0)))
    R.add("detail", cylinder(0.71, 0.71, 0.4, 28), g, flat(CREAM))
    R.add("trim", cylinder(0.74, 0.74, 0.14, 28, bevel=0.03), g @ mat((0, 0.62, 0), (0.25, 0, 0.15)))
    R.add("core", octahedron(0.12), g @ mat((0, 0, 0.72)))
    return R


def boat():
    R = Relic("boat")
    g = mat((0, -0.35, 0), (0, 0.6, 0))
    hull = sphere(0.5, 24, 12, math.pi / 2, math.pi, scale=(0.7, 0.8, 1.8))
    R.add("body", hull, g)
    R.add("trim", box(0.65, 0.05, 1.7), g)
    R.add("trim", cylinder(0.03, 0.03, 1.3, 8), g @ mat((0, 0.65, 0)))
    sail = prism([(0, 0), (0, 0.7), (0.9, 0)], 0.02)
    R.add("detail", sail, g @ mat((0.02, 0.35, -0.05), (0, 0, math.pi / 2)) @ mat(rot=(0, math.pi / 2, 0)), flat(CREAM))
    R.add("detail", box(0.02, 0.15, 0.25), g @ mat((0, 1.25, -0.12)), flat(RED))
    R.add("core", octahedron(0.12), g @ mat((0, 0.1, 0.6)))
    return R


def spring():
    R = Relic("spring")
    g = mat(rot=(0.3, 0, 0.2))
    for i in range(7):
        R.add("trim" if i % 2 else "body", torus(0.5, 0.07, 6, 28), g @ mat((0, -0.6 + i * 0.2, 0), (math.pi / 2 + 0.12, 0, 0)))
    R.add("trim", cylinder(0.05, 0.05, 1.4, 8), g)
    R.add("core", octahedron(0.16), g)
    return R


def candle():
    R = Relic("candle")
    g = mat((0, -0.4, 0))
    R.add("body", lathe_y([(0, 0), (0.75, 0), (0.8, 0.08), (0.7, 0.12), (0.2, 0.12), (0.18, 0.3), (0, 0.3)], 32), g)
    R.add("trim", torus(0.18, 0.05, 6, 20), g @ mat((0.85, 0.12, 0), (0, math.pi / 2, 0)))
    R.add("detail", cylinder(0.15, 0.17, 0.8, 16), g @ mat((0, 0.7, 0)), flat(CREAM))
    R.add("detail", cylinder(0.015, 0.015, 0.1, 6), g @ mat((0, 1.14, 0)), flat(DARK))
    R.add("core", octahedron(0.14), g @ mat((0, 1.32, 0), scale=(1, 1.6, 1)))
    return R


def fork():
    R = Relic("fork")
    g = mat(rot=(0, 0, 0.3))
    for sx in (-1, 1):
        R.add("body", cylinder(0.07, 0.07, 0.9, 10, bevel=0.03), g @ mat((sx * 0.28, 0.45, 0)))
    R.add("body", torus(0.28, 0.07, 6, 20, math.pi), g @ mat((0, 0, 0), (0, 0, math.pi)))
    R.add("trim", cylinder(0.06, 0.06, 0.7, 10), g @ mat((0, -0.6, 0)))
    R.add("trim", sphere(0.1, 10, 8), g @ mat((0, -0.98, 0)))
    R.add("core", octahedron(0.12), g @ mat((0, -0.15, 0.08)))
    return R


def hand():
    R = Relic("hand")
    g = FACE @ mat(rot=(0, 0.6, 0))
    outline = [(0, 1.15), (0.14, 0.85), (0.05, 0.7), (0.06, -0.1), (0.12, -0.35), (0, -0.55), (-0.12, -0.35), (-0.06, -0.1), (-0.05, 0.7), (-0.14, 0.85)]
    R.add("body", prism([(x, -z) for x, z in outline], 0.05), g)
    R.add("trim", torus(0.12, 0.04, 6, 20), g @ mat((0, 0.04, 0), (math.pi / 2, 0, 0)))
    R.add("core", octahedron(0.1), g @ mat((0, 0.06, -0.85)))
    return R


def ring():
    R = Relic("ring")
    g = mat(rot=(-0.4, 0.3, 0))
    R.add("body", torus(0.65, 0.13, 6, 28), g)
    R.add("trim", torus(0.65, 0.04, 6, 28), g @ mat((0, 0, 0.1)))
    R.add("trim", cylinder(0.18, 0.12, 0.2, 12), g @ mat((0, 0.82, 0)))
    R.add("core", octahedron(0.16), g @ mat((0, 1.0, 0)))
    return R


def crown():
    R = Relic("crown")
    g = mat((0, -0.3, 0), (0.25, 0, 0))
    R.add("body", cylinder(0.75, 0.7, 0.4, 28), g)
    for i in range(8):
        a = i / 8 * math.tau
        R.add("trim", cone(0.17, 0.5, 6), g @ mat((math.sin(a) * 0.68, 0.45, math.cos(a) * 0.68)))
        R.add("trim", sphere(0.06, 8, 6), g @ mat((math.sin(a) * 0.68, 0.72, math.cos(a) * 0.68)))
        R.add("detail", sphere(0.07, 8, 6), g @ mat((math.sin(a + 0.4) * 0.74, 0, math.cos(a + 0.4) * 0.74)), flat(RED if i % 2 else GREEN))
    R.add("trim", torus(0.73, 0.04, 6, 28), g @ mat((0, -0.2, 0), (math.pi / 2, 0, 0)))
    R.add("core", octahedron(0.18), g @ mat((0, 0.1, 0)))
    return R


def spool():
    R = Relic("spool")
    g = mat(rot=(0.3, 0, 0.25))
    R.add("body", cylinder(0.25, 0.25, 1.2, 20), g)
    for y in (-0.6, 0.6):
        R.add("trim", cylinder(0.65, 0.65, 0.12, 32, bevel=0.03), g @ mat((0, y, 0)))
    R.add("detail", cylinder(0.5, 0.5, 1.0, 32), g, flat(RED))
    for i in range(6):
        R.add("detail", torus(0.505, 0.012, 4, 28), g @ mat((0, -0.45 + i * 0.18, 0), (math.pi / 2, 0, 0.05)), flat(srgb("#8a1a14")))
    R.add("core", octahedron(0.12), g @ mat((0, 0.7, 0)))
    return R


def book():
    R = Relic("book")
    g = mat(rot=(0.5, 0.5, 0))
    R.add("body", box(1.3, 0.08, 1.0, bevel=0.02), g @ mat((0, 0.2, 0)))
    R.add("body", box(1.3, 0.08, 1.0, bevel=0.02), g @ mat((0, -0.2, 0)))
    R.add("body", box(0.1, 0.48, 1.0, bevel=0.03), g @ mat((-0.66, 0, 0)))
    R.add("detail", box(1.2, 0.32, 0.94), g @ mat((0.02, 0, 0)), flat(CREAM))
    R.add("trim", box(0.25, 0.5, 0.18, bevel=0.02), g @ mat((0.66, 0, 0)))
    for sx, sz in ((1, 1), (1, -1)):
        R.add("trim", box(0.2, 0.5, 0.2, bevel=0.02), g @ mat((sx * 0.58, 0, sz * 0.42)))
    R.add("core", octahedron(0.12), g @ mat((0.0, 0.26, 0)))
    return R


def star():
    R = Relic("star")
    pts = []
    for i in range(10):
        a = i / 10 * math.tau
        r = 1.0 if i % 2 == 0 else 0.42
        pts.append((math.sin(a) * r, math.cos(a) * r))
    body = prism(pts, 0.4)
    for v in body.verts:
        v.co.y *= max(0.2, 1 - math.hypot(v.co.x, v.co.z) * 0.8)
    R.add("body", body, FACE @ mat(rot=(0, 0, 0)) @ mat(rot=(0, 0, 0)))
    R.add("core", octahedron(0.2), FACE @ mat((0, 0.2, 0)))
    return R


def horn():
    R = Relic("horn")
    g = mat((0.2, 0, 0), (0.3, 0, 0))
    n = 9
    for i in range(n):
        t = i / (n - 1)
        a = -0.4 + t * 2.4
        r0 = 0.05 + t * 0.2
        R.add("body", cylinder(r0 + 0.03, r0, 0.32, 16), g @ mat((math.cos(a) * 0.6 - 0.3, math.sin(a) * 0.6, 0), (0, 0, a)))
    R.add("trim", lathe_y([(0.25, 0), (0.32, 0.1), (0.42, 0.18), (0.38, 0.2), (0.24, 0.12)], 24), g @ mat((-0.75, 0.25, 0), (0, 0, 2.1)))
    for t in (0.3, 0.7):
        a = -0.4 + t * 2.4
        R.add("trim", torus(0.12 + t * 0.2, 0.03, 6, 20), g @ mat((math.cos(a) * 0.6 - 0.3, math.sin(a) * 0.6, 0), (0, 0, a)) @ mat(rot=(math.pi / 2, 0, 0)))
    R.add("core", octahedron(0.12), g @ mat((0.2, -0.25, 0.1)))
    return R


def hammer():
    R = Relic("hammer")
    g = mat(rot=(0, 0.3, 0.5))
    R.add("body", cylinder(0.22, 0.22, 0.8, 20, bevel=0.04), g @ mat((0, 0.6, 0), (0, 0, math.pi / 2)))
    R.add("trim", torus(0.22, 0.03, 6, 20), g @ mat((0.3, 0.6, 0), (0, math.pi / 2, 0)))
    R.add("trim", torus(0.22, 0.03, 6, 20), g @ mat((-0.3, 0.6, 0), (0, math.pi / 2, 0)))
    R.add("detail", cylinder(0.06, 0.08, 1.3, 10, bevel=0.03), g @ mat((0, -0.1, 0)), flat(WOOD))
    R.add("core", octahedron(0.12), g @ mat((0, 0.6, 0.22)))
    return R


def weight():
    R = Relic("weight")
    g = mat((0, -0.35, 0))
    R.add("body", lathe_y([(0, 0), (0.6, 0), (0.65, 0.08), (0.6, 0.5), (0.4, 0.75), (0.15, 0.85), (0, 0.85)], 28), g)
    R.add("trim", torus(0.62, 0.04, 6, 28), g @ mat((0, 0.1, 0), (math.pi / 2, 0, 0)))
    R.add("trim", torus(0.18, 0.05, 6, 20), g @ mat((0, 1.0, 0)))
    R.add("core", octahedron(0.14), g @ mat((0, 0.4, 0.62)))
    return R


def wheel():
    R = Relic("wheel")
    g = FACE
    R.add("body", torus(0.85, 0.1, 6, 28), g @ mat(rot=(math.pi / 2, 0, 0)))
    for i in range(8):
        a = i / 8 * math.tau
        R.add("trim", cylinder(0.04, 0.04, 0.8, 8), g @ mat((math.sin(a) * 0.42, 0, math.cos(a) * 0.42), (math.pi / 2, 0, -a)) @ mat(rot=(0, 0, 0)))
    R.add("trim", cylinder(0.18, 0.18, 0.25, 20, bevel=0.04), g)
    R.add("core", octahedron(0.12), g @ mat((0, 0.16, 0)))
    return R


def vane():
    R = Relic("vane")
    R.add("trim", cylinder(0.04, 0.04, 1.6, 8), mat((0, -0.1, 0)))
    R.add("trim", cylinder(0.3, 0.35, 0.1, 20), mat((0, -0.9, 0)))
    for i in range(4):
        R.add("trim", box(0.04, 0.04, 0.9), mat((0, -0.3, 0), (0, i * math.pi / 2, 0)))
        R.add("detail", box(0.1, 0.1, 0.02), mat((math.sin(i * math.pi / 2) * 0.48, -0.3, math.cos(i * math.pi / 2) * 0.48), (0, i * math.pi / 2, 0)), flat(INK))
    bird = prism([(-0.5, 0), (-0.1, 0.1), (0.15, 0.45), (0.3, 0.3), (0.45, 0.35), (0.3, 0.05), (0.25, -0.2), (-0.2, -0.15)], 0.05)
    R.add("body", bird, mat((0, 0.75, 0), (0, 0.5, 0)) @ mat(rot=(math.pi / 2, 0, 0)))
    R.add("trim", box(0.9, 0.04, 0.04), mat((0, 0.45, 0), (0, 0.5, 0)))
    R.add("core", octahedron(0.1), mat((0, 0.45, 0)))
    return R


BUILDERS = {
    "watch": watch,
    "acorn": acorn,
    "teacup": teacup,
    "gear": gear,
    "bell": bell,
    "key": key,
    "musicbox": musicbox,
    "orrery": orrery,
    "lantern": lantern,
    "crystal": crystal,
    "compass": compass,
    "thimble": thimble,
    "ball": ball,
    "coin": coin,
    "heart": heart,
    "lens": lens,
    "spectacles": spectacles,
    "tag": tag,
    "pin": pin,
    "scroll": scroll,
    "sextant": sextant,
    "pendulum": pendulum,
    "dial": dial,
    "globe": globe,
    "pebble": pebble,
    "shears": shears,
    "trowel": trowel,
    "whistle": whistle,
    "quill": quill,
    "inkwell": inkwell,
    "teapot": teapot,
    "tin": tin,
    "boat": boat,
    "spring": spring,
    "candle": candle,
    "fork": fork,
    "hand": hand,
    "ring": ring,
    "crown": crown,
    "spool": spool,
    "book": book,
    "star": star,
    "horn": horn,
    "hammer": hammer,
    "weight": weight,
    "wheel": wheel,
    "vane": vane,
}


def all_parts():
    objects = []
    for shape in SHAPES:
        objects += BUILDERS[shape]().objects()
    return objects


def main():
    reset()
    game_parts.SHARED = game_parts.material("Vertex", rough=0.6, vcol=True)
    parts = all_parts()
    for o in parts:
        print(o.name, game_parts.triangles(o))
    game_parts.export_selected(parts, os.path.join(game_parts.OUT, "relic-parts.glb"))


if __name__ == "__main__":
    main()
